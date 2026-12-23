import crypto from "crypto";

import { ThingsBoardService } from "../../modules/thingsboard/thingsboard.service.js";
import { DashboardService } from "../../modules/dashboard/dashboard.service.js";
import { RuleChainService } from "../../modules/rule-chain/rule-chain.service.js";

import { TwinSpecification } from "../planner/planner.schema.js";

import {
    TwinGraph,
    TwinGraphNode
} from "../twin-graph.js";

interface WidgetLink {
    widgetId: string;
    dashboardId: string;
    deviceId: string;
}

export class EngineerService {

    private readonly tb: ThingsBoardService;
    private readonly dashboard: DashboardService;
    private readonly ruleChain: RuleChainService;

    constructor(
        tb?: ThingsBoardService,
        dashboard?: DashboardService,
        ruleChain?: RuleChainService
    ) {
        this.tb = tb ?? new ThingsBoardService();
        this.dashboard = dashboard ?? new DashboardService();
        this.ruleChain = ruleChain ?? new RuleChainService();
    }

    async build(
        spec: TwinSpecification
    ): Promise<TwinGraph> {

        this.validateSpecification(spec);

        const graph: TwinGraph = {
            twinName: spec.twinName,
            twinType: spec.twinType,
            nodes: [],
            edges: []
        };

        await this.createDevices(spec, graph);
        await this.createCustomers(spec, graph);
        await this.createRuleChains(spec, graph);
        await this.createDashboards(spec, graph);
        const widgetLinks = await this.createWidgets(spec, graph);
        await this.createUsers(spec, graph);
        await this.createAlarms(spec, graph);
        await this.createEmulators(spec, graph);

        this.generateEdges(graph, widgetLinks);

        return graph;
    }

    private validateSpecification(spec: TwinSpecification) {
        if (!spec.twinName?.trim())
            throw new Error("Twin name is required.");

        if (!spec.twinType?.trim())
            throw new Error("Twin type is required.");

        for (const device of spec.devices) {
            if (!device.type)
                throw new Error("Device type missing.");

            if (device.count <= 0)
                throw new Error(`Invalid count for ${device.type}`);
        }

        const dashboardNames = new Set<string>();
        for (const dashboard of spec.dashboards) {
            if (dashboardNames.has(dashboard.name)) {
                throw new Error(`Duplicate dashboard: ${dashboard.name}`);
            }
            dashboardNames.add(dashboard.name);
        }
    }

    private async createDevices(spec: TwinSpecification, graph: TwinGraph) {
        for (const device of spec.devices) {
            const prefix = device.namePrefix ?? device.type;

            for (let i = 1; i <= device.count; i++) {
                const name = `${prefix} ${i}`;
                const created = await this.tb.createDevice(
                    name,
                    device.type,
                    device.label
                );

                const node: TwinGraphNode = {
                    id: created.id?.id ?? crypto.randomUUID(),
                    name,
                    type: "device",
                    metadata: created
                };

                graph.nodes.push(node);
            }
        }
    }

    private async createCustomers(spec: TwinSpecification, graph: TwinGraph) {
        if (!spec.customers?.length) return;

        for (const customer of spec.customers) {
            const created = await this.tb.createCustomer(
                customer.title,
                customer.email,
                customer.phone,
                customer.address,
                customer.city,
                customer.country
            );

            graph.nodes.push({
                id: created.id?.id ?? crypto.randomUUID(),
                name: customer.title,
                type: "customer",
                metadata: created
            });
        }
    }

    private async createRuleChains(spec: TwinSpecification, graph: TwinGraph) {
        for (const chain of spec.ruleChains) {
            const created = await this.ruleChain.createRuleChain(
                chain.name,
                false,
                chain.debugMode ?? false
            );

            const ruleChainId = created.id?.id ?? crypto.randomUUID();

            // Provision explicit nodes/connections from spec, or starter pipeline if empty
            try {
                if (chain.nodes && chain.nodes.length > 0) {
                    await this.ruleChain.buildRuleChain({
                        name: chain.name,
                        debugMode: chain.debugMode,
                        setAsRoot: chain.setAsRoot,
                        firstNode: chain.firstNode,
                        replaceExisting: true,
                        nodes: chain.nodes,
                        connections: chain.connections ?? []
                    });
                } else {
                    const metadata = await this.ruleChain.getRuleChainMetadata(ruleChainId);
                    if (!metadata.nodes || metadata.nodes.length === 0) {
                        const nodes: any[] = [
                            { name: "Message Type Switch", component: "TbMsgTypeSwitchNode" },
                            { name: "Save Timeseries", component: "TbMsgTimeseriesNode", configuration: { defaultTTL: 0 } }
                        ];
                        const connections: any[] = [
                            { fromNode: "Input", toNode: "Message Type Switch" },
                            { fromNode: "Message Type Switch", toNode: "Save Timeseries", relation: "Post telemetry" }
                        ];

                        for (const alarm of spec.alarms ?? []) {
                            const filterName = `${alarm.type} Filter`;
                            const alarmNodeName = `Create ${alarm.type}`;
                            nodes.push(
                                {
                                    name: filterName,
                                    component: "TbJsFilterNode",
                                    componentType: "FILTER",
                                    configuration: {
                                        scriptLang: "JS",
                                        jsScript: "return msg.temperature > 80 || msg.value > 80;"
                                    }
                                },
                                {
                                    name: alarmNodeName,
                                    component: "TbCreateAlarmNode",
                                    componentType: "ACTION",
                                    configuration: {
                                        alarmType: alarm.type,
                                        severity: alarm.severity,
                                        propagate: false
                                    }
                                }
                            );
                            connections.push(
                                { fromNode: "Message Type Switch", toNode: filterName, relation: "Post telemetry" },
                                { fromNode: filterName, toNode: alarmNodeName, relation: "True" }
                            );
                        }

                        await this.ruleChain.buildRuleChain({
                            name: chain.name,
                            debugMode: chain.debugMode ?? false,
                            setAsRoot: chain.setAsRoot ?? false,
                            firstNode: "Message Type Switch",
                            replaceExisting: true,
                            nodes,
                            connections
                        });
                    }
                }
            } catch (err: any) {
                console.warn(`Rule chain wiring skipped for "${chain.name}": ${err.message}`);
            }

            graph.nodes.push({
                id: ruleChainId,
                name: chain.name,
                type: "ruleChain",
                metadata: created
            });
        }
    }

    private async createDashboards(spec: TwinSpecification, graph: TwinGraph) {
        for (const dashboard of spec.dashboards) {
            const created = await this.dashboard.createDashboard(dashboard.name);

            graph.nodes.push({
                id: created.id?.id ?? crypto.randomUUID(),
                name: dashboard.name,
                type: "dashboard",
                metadata: created
            });
        }
    }

    private async createWidgets(spec: TwinSpecification, graph: TwinGraph): Promise<WidgetLink[]> {
        const dashboards = graph.nodes.filter(n => n.type === "dashboard");
        const devices = graph.nodes.filter(n => n.type === "device");
        const links: WidgetLink[] = [];

        if (dashboards.length === 0 || devices.length === 0) {
            return links;
        }

        for (const dashboard of dashboards) {
            for (const device of devices) {
                const widget = await this.dashboard.addSmartWidget(
                    dashboard.id,
                    device.id,
                    `${device.name} Widget`
                );

                graph.nodes.push({
                    id: widget.widgetId,
                    name: `${device.name} Widget`,
                    type: "widget",
                    metadata: widget
                });

                links.push({
                    widgetId: widget.widgetId,
                    dashboardId: dashboard.id,
                    deviceId: device.id
                });
            }
        }

        return links;
    }

    private async createUsers(spec: TwinSpecification, graph: TwinGraph) {
        if (!spec.users?.length) return;

        const firstCustomer = graph.nodes.find(n => n.type === "customer");

        for (const user of spec.users) {
            const userPayload: any = {
                authority: user.authority,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName
            };

            if (user.authority === "CUSTOMER_USER") {
                if (!firstCustomer) {
                    throw new Error(`Cannot create CUSTOMER_USER "${user.email}" without a customer in specification.`);
                }
                userPayload.customerId = {
                    id: firstCustomer.id,
                    entityType: "CUSTOMER"
                };
            }

            const created = await this.tb.saveUser(userPayload, false);

            graph.nodes.push({
                id: created.id?.id ?? crypto.randomUUID(),
                name: user.email,
                type: "user",
                metadata: created
            });
        }
    }

    private async createAlarms(spec: TwinSpecification, graph: TwinGraph) {
        if (!spec.alarms?.length) return;

        // Resolve a device profile ID from the first created device or the "default" profile
        let profileId: string | undefined;
        const firstDevice = graph.nodes.find(n => n.type === "device");
        if (firstDevice?.metadata?.deviceProfileId?.id) {
            profileId = firstDevice.metadata.deviceProfileId.id;
        } else {
            try {
                const profilesRes = await this.tb.getDeviceProfileByName("default");
                profileId = profilesRes?.data?.[0]?.id?.id;
            } catch {
                // ignore
            }
        }

        for (const alarm of spec.alarms) {
            let created: any = null;

            if (profileId) {
                const conditionKey = (alarm.condition && typeof alarm.condition === "object" && alarm.condition.key)
                    ? alarm.condition.key
                    : "temperature";
                const threshold = (alarm.condition && typeof alarm.condition === "object" && alarm.condition.threshold !== undefined)
                    ? alarm.condition.threshold
                    : 80;

                const alarmRulePayload = {
                    name: alarm.type,
                    alarmType: alarm.type,
                    entityId: {
                        id: profileId,
                        entityType: "DEVICE_PROFILE"
                    },
                    configuration: {
                        createRules: {
                            [alarm.severity]: {
                                condition: {
                                    condition: [
                                        {
                                            key: { type: "TIME_SERIES", key: conditionKey },
                                            valueType: "NUMERIC",
                                            value: null,
                                            predicate: {
                                                type: "NUMERIC_FILTER",
                                                operation: "GREATER",
                                                value: {
                                                    defaultValue: threshold,
                                                    dynamicValue: null
                                                }
                                            }
                                        }
                                    ],
                                    spec: { type: "SIMPLE" }
                                },
                                schedule: null,
                                alarmDetails: null
                            }
                        },
                        clearRule: null,
                        propagate: false,
                        propagateToOwner: false,
                        propagateToTenant: false,
                        propagateRelationTypes: null
                    }
                };

                try {
                    created = await this.tb.createStandaloneAlarmRule(alarmRulePayload);
                } catch (err: any) {
                    console.warn(`Failed to create standalone alarm rule "${alarm.type}": ${err.message}`);
                }
            }

            if (!created && firstDevice) {
                created = await this.tb.saveAlarm({
                    originator: { id: firstDevice.id, entityType: "DEVICE" },
                    type: alarm.type,
                    severity: alarm.severity,
                    propagate: false,
                    details: alarm.condition ? { condition: alarm.condition } : {}
                });
            }

            graph.nodes.push({
                id: created?.id?.id ?? crypto.randomUUID(),
                name: alarm.type,
                type: "alarm",
                metadata: created ?? { type: alarm.type, severity: alarm.severity }
            });
        }
    }

    private async createEmulators(spec: TwinSpecification, graph: TwinGraph) {
        if (!spec.emulators?.length) return;

        for (const emulator of spec.emulators) {
            const created = await this.tb.createEmulatorDevice(
                emulator.deviceName,
                emulator.emulatorType,
                emulator.scenario,
                emulator.telemetryRateSeconds
            );

            graph.nodes.push({
                id: created.device?.id?.id ?? crypto.randomUUID(),
                name: emulator.deviceName,
                type: "emulator",
                metadata: created
            });
        }
    }

    private generateEdges(graph: TwinGraph, widgetLinks: WidgetLink[]) {
        const devices = graph.nodes.filter(n => n.type === "device");
        const ruleChains = graph.nodes.filter(n => n.type === "ruleChain");
        const alarms = graph.nodes.filter(n => n.type === "alarm");
        const users = graph.nodes.filter(n => n.type === "user");
        const customers = graph.nodes.filter(n => n.type === "customer");
        const emulators = graph.nodes.filter(n => n.type === "emulator");

        // Dashboard -> Widget & Widget -> Device using exact links
        for (const link of widgetLinks) {
            graph.edges.push({
                from: link.dashboardId,
                to: link.widgetId,
                relation: "contains"
            });
            graph.edges.push({
                from: link.widgetId,
                to: link.deviceId,
                relation: "uses"
            });
        }

        // RuleChain -> Device
        for (const ruleChain of ruleChains) {
            for (const device of devices) {
                graph.edges.push({
                    from: ruleChain.id,
                    to: device.id,
                    relation: "monitors"
                });
            }
        }

        // Alarm -> RuleChain
        for (const alarm of alarms) {
            for (const ruleChain of ruleChains) {
                graph.edges.push({
                    from: alarm.id,
                    to: ruleChain.id,
                    relation: "connected_to"
                });
            }
        }

        // Customer -> User (only CUSTOMER_USERs owned by that customer)
        for (const customer of customers) {
            for (const user of users) {
                const userCustomerId = user.metadata?.customerId?.id;
                if (!userCustomerId || userCustomerId === customer.id) {
                    if (user.metadata?.authority === "CUSTOMER_USER" || userCustomerId === customer.id) {
                        graph.edges.push({
                            from: customer.id,
                            to: user.id,
                            relation: "owns"
                        });
                    }
                }
            }
        }

        // Emulator -> Device (match by ID or name if possible, else pair)
        for (const emulator of emulators) {
            const matchedDevice =
                devices.find(d => d.id === emulator.id) ??
                devices.find(d => emulator.name.toLowerCase().includes(d.name.toLowerCase()));
            if (matchedDevice) {
                graph.edges.push({
                    from: emulator.id,
                    to: matchedDevice.id,
                    relation: "emulates"
                });
            }
        }
    }
}
