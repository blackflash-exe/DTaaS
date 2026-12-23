import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import axios from "axios";
import { RuleChainService } from "./rule-chain.service.js";
import { RuleChainAgentService } from "./rule-chain-agent.service.js";
import { ThingsBoardConfig } from "../thingsboard/tb-config.js";
describe("RuleChainService", () => {
    const RC_1 = "11111111-1111-4111-8111-111111111111";
    const RC_2 = "22222222-2222-4222-8222-222222222222";
    let service;
    let metadataStore;
    let ruleChainsList;
    const mockComponents = [
        {
            name: "message type switch",
            clazz: "org.thingsboard.rule.engine.filter.TbMsgTypeSwitchNode",
            type: "FILTER",
            configurationVersion: 0,
            configurationDescriptor: {
                nodeDefinition: {
                    description: "Route incoming messages by message type",
                    relationTypes: ["Post telemetry", "Post attributes", "Other", "Failure"],
                    customRelations: false,
                    defaultConfiguration: {}
                }
            }
        },
        {
            name: "script",
            clazz: "org.thingsboard.rule.engine.filter.TbJsFilterNode",
            type: "FILTER",
            configurationVersion: 0,
            configurationDescriptor: {
                nodeDefinition: {
                    description: "Filter incoming messages using JS or TBEL",
                    relationTypes: ["True", "False", "Failure"],
                    customRelations: false,
                    defaultConfiguration: { scriptLang: "TBEL", jsScript: "return true;", tbelScript: "return true;" }
                }
            }
        },
        {
            name: "save timeseries",
            clazz: "org.thingsboard.rule.engine.telemetry.TbMsgTimeseriesNode",
            type: "ACTION",
            configurationVersion: 0,
            configurationDescriptor: {
                nodeDefinition: {
                    description: "Save timeseries telemetry",
                    relationTypes: ["Success", "Failure"],
                    customRelations: false,
                    defaultConfiguration: { defaultTTL: 0 }
                }
            }
        },
        {
            name: "create alarm",
            clazz: "org.thingsboard.rule.engine.action.TbCreateAlarmNode",
            type: "ACTION",
            configurationVersion: 0,
            configurationDescriptor: {
                nodeDefinition: {
                    description: "Create or update alarm",
                    relationTypes: ["Created", "Updated", "False", "Failure"],
                    customRelations: false,
                    defaultConfiguration: { alarmType: "General Alarm", severity: "CRITICAL" }
                }
            }
        }
    ];
    beforeEach(() => {
        vi.spyOn(ThingsBoardConfig, "hasConfig").mockReturnValue(true);
        vi.spyOn(ThingsBoardConfig, "getUrl").mockReturnValue("https://mock-tb.local");
        vi.spyOn(ThingsBoardConfig, "getAuthHeaderValue").mockReturnValue("ApiKey test-key");
        metadataStore = {
            [RC_1]: {
                ruleChainId: { entityType: "RULE_CHAIN", id: RC_1 },
                firstNodeIndex: null,
                nodes: [],
                connections: null,
                ruleChainConnections: null
            },
            [RC_2]: {
                ruleChainId: { entityType: "RULE_CHAIN", id: RC_2 },
                firstNodeIndex: null,
                nodes: [],
                connections: null,
                ruleChainConnections: null
            }
        };
        ruleChainsList = [
            { id: { entityType: "RULE_CHAIN", id: RC_1 }, name: "Main Chain", createdTime: 2000 },
            { id: { entityType: "RULE_CHAIN", id: RC_2 }, name: "Alert Subchain", createdTime: 1000 }
        ];
        vi.spyOn(axios, "get").mockImplementation(async (url) => {
            if (url.includes("/api/components")) {
                return { data: mockComponents };
            }
            if (url.includes("/api/ruleChains")) {
                return { data: { data: ruleChainsList, totalElements: ruleChainsList.length } };
            }
            const metaMatch = url.match(/\/api\/ruleChain\/([^/]+)\/metadata/);
            if (metaMatch) {
                const rcId = metaMatch[1];
                return { data: structuredClone(metadataStore[rcId]) };
            }
            throw new Error(`Unexpected GET ${url}`);
        });
        vi.spyOn(axios, "post").mockImplementation(async (url, body) => {
            if (url.endsWith("/api/ruleChain")) {
                const existing = ruleChainsList.find(rc => rc.name.toLowerCase() === body.name.toLowerCase());
                if (existing)
                    return { data: existing };
                const newId = "33333333-3333-4333-8333-333333333333";
                const created = { id: { entityType: "RULE_CHAIN", id: newId }, name: body.name, root: false, debugMode: Boolean(body.debugMode), createdTime: Date.now() };
                ruleChainsList.push(created);
                metadataStore[newId] = { ruleChainId: { entityType: "RULE_CHAIN", id: newId }, firstNodeIndex: null, nodes: [], connections: null, ruleChainConnections: null };
                return { data: created };
            }
            if (url.endsWith("/root")) {
                const match = url.match(/\/api\/ruleChain\/([^/]+)\/root/);
                const rcId = match?.[1];
                const rc = ruleChainsList.find(r => r.id.id === rcId);
                if (rc)
                    rc.root = true;
                return { data: rc };
            }
            if (url.endsWith("/api/ruleChain/metadata")) {
                const rcId = body.ruleChainId.id;
                const saved = structuredClone(body);
                saved.nodes = (saved.nodes ?? []).map((n, i) => ({
                    ...n,
                    id: n.id ?? { entityType: "RULE_NODE", id: `node-${rcId.slice(0, 4)}-${i}` }
                }));
                metadataStore[rcId] = saved;
                return { data: structuredClone(saved) };
            }
            throw new Error(`Unexpected POST ${url}`);
        });
        service = new RuleChainService();
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });
    it("connects Input -> node, normalizes relations, and rejects invalid relation for filter node", async () => {
        await service.addNodeToRuleChain(RC_1, "Switch", "TbMsgTypeSwitchNode");
        await service.addNodeToRuleChain(RC_1, "Temp Filter", "TbFilterMsgNode", { jsScript: "return msg.temp > 50;" }, "FILTER");
        await service.addNodeToRuleChain(RC_1, "High Temp Alarm", "TbCreateAlarmNode");
        // Verify scriptLang auto-switched to JS when jsScript is passed
        expect(metadataStore[RC_1].nodes[1].configuration.scriptLang).toBe("JS");
        // Connect Input -> Switch (sets firstNodeIndex = 0)
        const inputConn = await service.connectNodesInRuleChain(RC_1, "Input", "Switch");
        expect(inputConn.kind).toBe("input");
        expect(metadataStore[RC_1].firstNodeIndex).toBe(0);
        // Connect Switch -> Temp Filter with lowercase 'post telemetry' (normalized to 'Post telemetry')
        const switchConn = await service.connectNodesInRuleChain(RC_1, "Switch", "Temp Filter", "post telemetry");
        expect(switchConn.relationType).toBe("Post telemetry");
        // Reject invalid relation 'Success' from a filter node
        await expect(service.connectNodesInRuleChain(RC_1, "Temp Filter", "High Temp Alarm", "Success")).rejects.toThrow(/Invalid relation "Success".*True, False, Failure/);
        // Connect Temp Filter -> High Temp Alarm with lowercase 'true' (normalized to 'True')
        const alarmConn = await service.connectNodesInRuleChain(RC_1, "Temp Filter", "High Temp Alarm", "true");
        expect(alarmConn.relationType).toBe("True");
        expect(metadataStore[RC_1].connections).toHaveLength(2);
    });
    it("supports connecting a node to another Rule Chain via ruleChainConnections", async () => {
        await service.addNodeToRuleChain(RC_1, "Save Data", "TbMsgTimeseriesNode");
        const res = await service.connectNodesInRuleChain(RC_1, "Save Data", "Alert Subchain", "Success");
        expect(res.kind).toBe("ruleChain");
        expect(res.targetRuleChainId).toBe(RC_2);
        expect(metadataStore[RC_1].ruleChainConnections).toHaveLength(1);
        expect(metadataStore[RC_1].ruleChainConnections[0]).toMatchObject({
            fromIndex: 0,
            targetRuleChainId: { entityType: "RULE_CHAIN", id: RC_2 },
            type: "Success"
        });
    });
    it("serializes concurrent addNodeToRuleChain and connectNodesInRuleChain calls without losing updates", async () => {
        await Promise.all([
            service.addNodeToRuleChain(RC_1, "Node A", "TbMsgTimeseriesNode"),
            service.addNodeToRuleChain(RC_1, "Node B", "TbMsgTimeseriesNode"),
            service.addNodeToRuleChain(RC_1, "Node C", "TbMsgTimeseriesNode")
        ]);
        expect(metadataStore[RC_1].nodes).toHaveLength(3);
        await Promise.all([
            service.connectNodesInRuleChain(RC_1, "Node A", "Node B", "Success"),
            service.connectNodesInRuleChain(RC_1, "Node B", "Node C", "Success")
        ]);
        expect(metadataStore[RC_1].connections).toHaveLength(2);
    });
    it("supports batch connections, updating nodes, disconnecting, and re-indexing on deleteRuleNode", async () => {
        await service.addNodeToRuleChain(RC_1, "N0", "TbMsgTimeseriesNode");
        await service.addNodeToRuleChain(RC_1, "N1", "TbMsgTimeseriesNode");
        await service.addNodeToRuleChain(RC_1, "N2", "TbMsgTimeseriesNode");
        await service.connectNodesBatch(RC_1, [
            { fromNode: "Input", toNode: "N1" },
            { fromNode: "N1", toNode: "N2", relation: "Success" },
            { fromNode: "N2", toNode: "Alert Subchain", relation: "Failure" }
        ]);
        expect(metadataStore[RC_1].firstNodeIndex).toBe(1);
        expect(metadataStore[RC_1].connections).toEqual([
            { fromIndex: 1, toIndex: 2, type: "Success" }
        ]);
        expect(metadataStore[RC_1].ruleChainConnections).toHaveLength(1);
        // Delete N0 (index 0) -> N1 becomes index 0, N2 becomes index 1!
        await service.deleteRuleNode(RC_1, "N0");
        expect(metadataStore[RC_1].nodes).toHaveLength(2);
        expect(metadataStore[RC_1].firstNodeIndex).toBe(0);
        expect(metadataStore[RC_1].connections).toEqual([
            { fromIndex: 0, toIndex: 1, type: "Success" }
        ]);
        expect(metadataStore[RC_1].ruleChainConnections[0].fromIndex).toBe(1);
        // Update N1
        await service.updateRuleNode(RC_1, "N1", { newName: "N1 Renamed", debugMode: true });
        expect(metadataStore[RC_1].nodes[0].name).toBe("N1 Renamed");
        expect(metadataStore[RC_1].nodes[0].debugMode).toBe(true);
        // Disconnect N1 Renamed -> N2
        const disc = await service.disconnectNodesInRuleChain(RC_1, "N1 Renamed", "N2");
        expect(disc.removedCount).toBe(1);
        expect(metadataStore[RC_1].connections).toHaveLength(0);
    });
    it("returns full configFields/details in getRuleNodeDetails and builds complete rule chain atomically with buildRuleChain", async () => {
        const details = await service.getRuleNodeDetails("TbCreateAlarmNode");
        expect(details.clazz).toBe("org.thingsboard.rule.engine.action.TbCreateAlarmNode");
        expect(details.relationTypes).toEqual(["Created", "Updated", "False", "Failure"]);
        expect(details.configFields).toHaveProperty("alarmType");
        const built = await service.buildRuleChain({
            name: "Smart Telemetry Pipeline",
            setAsRoot: true,
            firstNode: "Msg Switch",
            nodes: [
                { name: "Msg Switch", component: "TbMsgTypeSwitchNode" },
                { name: "Save Telemetry", component: "TbMsgTimeseriesNode" },
                { name: "High Temp Check", component: "TbJsFilterNode", componentType: "FILTER", configuration: { script: "return msg.temperature > 75;" } },
                { name: "Raise Alarm", component: "TbCreateAlarmNode", configuration: { alarmType: "Overheat", severity: "CRITICAL" } }
            ],
            connections: [
                { fromNode: "Msg Switch", toNode: "Save Telemetry", relation: "Post telemetry" },
                { fromNode: "Msg Switch", toNode: "High Temp Check", relation: "Post telemetry" },
                { fromNode: "High Temp Check", toNode: "Raise Alarm", relation: "True" },
                { fromNode: "Raise Alarm", toNode: "Alert Subchain", relation: "Created" }
            ]
        });
        expect(built.isRoot).toBe(true);
        expect(built.firstNodeName).toBe("Msg Switch");
        expect(built.nodes).toHaveLength(4);
        // Verify script shorthand mapped to jsScript + scriptLang: "JS"
        expect(built.nodes[2].configuration.scriptLang).toBe("JS");
        expect(built.nodes[2].configuration.jsScript).toBe("return msg.temperature > 75;");
        // Verify topological layout placed nodes in distinct columns/rows without overlapping
        expect(built.nodes[0].layoutX).toBe(220);
        expect(built.nodes[1].layoutX).toBe(520);
        expect(built.nodes[2].layoutX).toBe(520);
        expect(built.nodes[1].layoutY).not.toBe(built.nodes[2].layoutY);
        expect(built.nodes[3].layoutX).toBe(820);
        // Verify sub-rule-chain connection saved
        expect(built.metadata.ruleChainConnections).toHaveLength(1);
    });
    it("designs a rule chain blueprint from natural language using the live component catalog", async () => {
        vi.spyOn(ThingsBoardConfig, "getGeminiApiKey").mockReturnValue("mock-gemini-key");
        const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
            ok: true,
            json: async () => ({
                candidates: [{
                        content: {
                            parts: [{
                                    text: JSON.stringify({
                                        name: "Overheat Guard",
                                        debugMode: false,
                                        firstNode: "Temp Filter",
                                        nodes: [
                                            {
                                                name: "Temp Filter",
                                                component: "org.thingsboard.rule.engine.filter.TbJsFilterNode",
                                                componentType: "FILTER",
                                                configuration: { scriptLang: "JS", jsScript: "return msg.temperature > 80;" }
                                            },
                                            {
                                                name: "Create Overheat Alarm",
                                                component: "org.thingsboard.rule.engine.action.TbCreateAlarmNode",
                                                componentType: "ACTION",
                                                configuration: { alarmType: "Overheat", severity: "CRITICAL" }
                                            }
                                        ],
                                        connections: [
                                            { fromNode: "Temp Filter", toNode: "Create Overheat Alarm", relation: "True" }
                                        ]
                                    })
                                }]
                        }
                    }]
            })
        });
        const agent = new RuleChainAgentService(service);
        const blueprint = await agent.designRuleChain("Create CRITICAL Overheat alarm if temperature > 80");
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(blueprint.name).toBe("Overheat Guard");
        expect(blueprint.nodes).toHaveLength(2);
        const deployed = await service.buildRuleChain(blueprint);
        expect(deployed.nodes).toHaveLength(2);
        expect(deployed.connections).toHaveLength(2);
        expect(deployed.connections[0]).toMatchObject({ kind: "input", toNode: "Temp Filter" });
        expect(deployed.connections[1]).toMatchObject({ kind: "node", fromNode: "Temp Filter", toNode: "Create Overheat Alarm", relationType: "True" });
    });
});
//# sourceMappingURL=rule-chain.spec.js.map