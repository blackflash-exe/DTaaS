var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ToolDecorator as Tool, z } from "@nitrostack/core";
import { RuleChainService } from "./rule-chain.service.js";
import { RuleChainAgentService } from "./rule-chain-agent.service.js";
const service = new RuleChainService();
const agentService = new RuleChainAgentService(service);
export class RuleChainTools {
    // ── 1. Create Rule Chain ──────────────────────────────────────────────────
    async createRuleChain(input, ctx) {
        ctx.logger.info(`Creating rule chain: ${input.name}`);
        try {
            const result = await service.createRuleChain(input.name, false, input.debugMode);
            return {
                success: true,
                message: `Rule chain "${input.name}" created successfully.`,
                ruleChainId: result.id?.id,
                ruleChain: result
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 2. List Rule Chains ───────────────────────────────────────────────────
    async listRuleChains(input, ctx) {
        ctx.logger.info(`Listing rule chains: page ${input.page ?? 0}, size ${input.pageSize ?? 20}`);
        try {
            const res = await service.listRuleChains(input.pageSize ?? 20, input.page ?? 0);
            const ruleChains = (res.data ?? []).map((rc) => ({
                id: rc.id?.id,
                name: rc.name,
                root: Boolean(rc.root),
                debugMode: Boolean(rc.debugMode),
                type: rc.type,
                createdTime: rc.createdTime
            }));
            return {
                success: true,
                count: ruleChains.length,
                totalElements: res.totalElements ?? ruleChains.length,
                ruleChains
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 3. Delete Rule Chain ──────────────────────────────────────────────────
    async deleteRuleChain(input, ctx) {
        ctx.logger.info(`Deleting rule chain: "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const resolvedId = await service.resolveRuleChainId(input.ruleChain);
            await service.deleteRuleChain(resolvedId);
            return {
                success: true,
                message: `Rule chain "${input.ruleChain ?? "(most recent)"}" deleted successfully.`
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 4. Set Root Rule Chain ────────────────────────────────────────────────
    async setRootRuleChain(input, ctx) {
        ctx.logger.info(`Setting root rule chain: "${input.ruleChain}"`);
        try {
            const result = await service.setRootRuleChain(input.ruleChain);
            return {
                success: true,
                message: `Rule chain "${result.name ?? input.ruleChain}" is now the root rule chain.`,
                ruleChainId: result.id?.id
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 5. Get Rule Node Catalog ──────────────────────────────────────────────
    async getRuleNodeCatalog(input, ctx) {
        ctx.logger.info(`Fetching rule node catalog. Category filter: ${input.category ?? "none"}`);
        try {
            const result = await service.getRuleNodeCatalog(input.category);
            return {
                success: true,
                ...result
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 6. Search Rule Node Components ────────────────────────────────────────
    async searchComponents(input, ctx) {
        ctx.logger.info(`Searching rule node components for: "${input.query}"`);
        try {
            const results = await service.searchComponents(input.query, input.category, input.includeDescriptor ?? false);
            return {
                success: true,
                count: results.length,
                components: results
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 6b. Get Rule Node Details ─────────────────────────────────────────────
    async getRuleNodeDetails(input, ctx) {
        ctx.logger.info(`Fetching details for rule node component: "${input.component}"`);
        try {
            const details = await service.getRuleNodeDetails(input.component, input.category);
            return {
                success: true,
                component: details
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 6c. Build Rule Chain (One-Shot Declarative) ───────────────────────────
    async buildRuleChain(input, ctx) {
        ctx.logger.info(`Building complete rule chain "${input.name}" with ${input.nodes.length} nodes and ${input.connections?.length ?? 0} connections`);
        try {
            const result = await service.buildRuleChain(input);
            return {
                success: true,
                message: `Rule chain "${result.ruleChainName}" built with ${result.nodes.length} node(s) and ${result.connections.length} connection(s).`,
                ruleChainId: result.ruleChainId,
                ruleChainName: result.ruleChainName,
                isRoot: result.isRoot,
                firstNodeIndex: result.firstNodeIndex,
                firstNodeName: result.firstNodeName,
                nodes: result.nodes,
                connections: result.connections
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 6d. Generate Rule Chain from Natural Language (AI) ────────────────────
    async generateRuleChain(input, ctx) {
        ctx.logger.info(`Generating rule chain from requirement: "${input.requirement}"`);
        try {
            const blueprint = await agentService.designRuleChain(input.requirement, {
                name: input.name,
                debugMode: input.debugMode,
            });
            if (input.dryRun) {
                return {
                    success: true,
                    dryRun: true,
                    message: `Generated rule chain blueprint "${blueprint.name}" with ${blueprint.nodes.length} node(s).`,
                    blueprint
                };
            }
            const built = await service.buildRuleChain({
                ...blueprint,
                setAsRoot: input.setAsRoot,
                replaceExisting: true,
            });
            return {
                success: true,
                message: `Generated and deployed rule chain "${built.ruleChainName}" with ${built.nodes.length} node(s) and ${built.connections.length} connection(s).`,
                blueprint,
                ruleChainId: built.ruleChainId,
                ruleChainName: built.ruleChainName,
                isRoot: built.isRoot,
                firstNodeName: built.firstNodeName,
                nodes: built.nodes,
                connections: built.connections
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 7. Get Rule Chain Metadata ────────────────────────────────────────────
    async getRuleChainMetadata(input, ctx) {
        ctx.logger.info(`Fetching metadata for rule chain: "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const metadata = await service.getRuleChainMetadata(input.ruleChain);
            const rawNodes = metadata.nodes ?? [];
            const nodes = rawNodes.map((n, index) => ({
                index,
                id: n.id?.id,
                name: n.name,
                type: n.type,
                debugMode: Boolean(n.debugMode),
                configuration: n.configuration,
                layoutX: n.additionalInfo?.layoutX,
                layoutY: n.additionalInfo?.layoutY
            }));
            const connections = [];
            if (typeof metadata.firstNodeIndex === "number" && rawNodes[metadata.firstNodeIndex]) {
                connections.push({
                    fromNode: "Input",
                    toNode: rawNodes[metadata.firstNodeIndex].name,
                    toIndex: metadata.firstNodeIndex,
                    relationType: "Input"
                });
            }
            for (const c of metadata.connections ?? []) {
                connections.push({
                    fromIndex: c.fromIndex,
                    fromNode: rawNodes[c.fromIndex]?.name ?? c.fromIndex,
                    toIndex: c.toIndex,
                    toNode: rawNodes[c.toIndex]?.name ?? c.toIndex,
                    relationType: c.type
                });
            }
            const ruleChainConnections = (metadata.ruleChainConnections ?? []).map((rc) => ({
                fromIndex: rc.fromIndex,
                fromNode: rawNodes[rc.fromIndex]?.name ?? rc.fromIndex,
                targetRuleChainId: rc.targetRuleChainId?.id,
                relationType: rc.type
            }));
            return {
                success: true,
                ruleChainId: metadata.ruleChainId?.id,
                firstNodeIndex: metadata.firstNodeIndex,
                firstNodeName: typeof metadata.firstNodeIndex === "number" ? rawNodes[metadata.firstNodeIndex]?.name ?? null : null,
                nodes,
                connections,
                ruleChainConnections
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 8. Add Node to Rule Chain ─────────────────────────────────────────────
    async addNodeToRuleChain(input, ctx) {
        ctx.logger.info(`Adding node "${input.nodeName}" (type: "${input.component}"${input.componentType ? `, category: "${input.componentType}"` : ""}) to rule chain "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const result = await service.addNodeToRuleChain(input.ruleChain, input.nodeName, input.component, input.configuration, input.componentType, {
                debugMode: input.debugMode,
                layoutX: input.layoutX,
                layoutY: input.layoutY,
                connectFrom: input.connectFrom,
            });
            return {
                success: true,
                message: `Node "${result.nodeName}" added successfully.`,
                ruleChainId: result.ruleChainId,
                nodeId: result.nodeId,
                nodeIndex: result.nodeIndex,
                componentClass: result.componentClass,
                validRelations: result.validRelations,
                customRelations: result.customRelations,
                connectionCreated: result.connectionCreated
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 9. Connect Rule Nodes ─────────────────────────────────────────────────
    async connectRuleNodes(input, ctx) {
        ctx.logger.info(`Connecting "${input.fromNode}" -> "${input.toNode}" via relation "${input.relation ?? "(auto)"}"`);
        try {
            const result = await service.connectNodesInRuleChain(input.ruleChain, input.fromNode, input.toNode, input.relation);
            return {
                success: true,
                message: `Connection created: "${result.fromNode}" --[${result.relationType}]--> "${result.toNode}".`,
                ruleChainId: result.ruleChainId,
                kind: result.kind,
                fromNode: result.fromNode,
                toNode: result.toNode,
                relationType: result.relationType,
                fromIndex: result.fromIndex,
                toIndex: result.toIndex,
                targetRuleChainId: result.targetRuleChainId
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 10. Connect Rule Nodes Batch ──────────────────────────────────────────
    async connectRuleNodesBatch(input, ctx) {
        ctx.logger.info(`Batch connecting ${input.connections.length} edges in rule chain "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const result = await service.connectNodesBatch(input.ruleChain, input.connections);
            return {
                success: true,
                message: `Applied ${result.connectionsApplied.length} connection(s) successfully.`,
                ruleChainId: result.ruleChainId,
                connectionsApplied: result.connectionsApplied
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 11. Disconnect Rule Nodes ─────────────────────────────────────────────
    async disconnectRuleNodes(input, ctx) {
        ctx.logger.info(`Disconnecting "${input.fromNode}" -> "${input.toNode}"`);
        try {
            const result = await service.disconnectNodesInRuleChain(input.ruleChain, input.fromNode, input.toNode, input.relation);
            return {
                success: true,
                message: `Removed ${result.removedCount} connection(s).`,
                ruleChainId: result.ruleChainId,
                removedCount: result.removedCount
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 12. Set Rule Chain Entry Node ─────────────────────────────────────────
    async setRuleChainFirstNode(input, ctx) {
        ctx.logger.info(`Setting firstNodeIndex to "${input.node}" in rule chain "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const result = await service.setFirstNode(input.ruleChain, input.node);
            return {
                success: true,
                message: `Rule chain entry node (Input) set to "${result.firstNodeName}" (index ${result.firstNodeIndex}).`,
                ruleChainId: result.ruleChainId,
                firstNodeIndex: result.firstNodeIndex,
                firstNodeName: result.firstNodeName
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 13. Update Rule Node ──────────────────────────────────────────────────
    async updateRuleNode(input, ctx) {
        ctx.logger.info(`Updating node "${input.node}" in rule chain "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const result = await service.updateRuleNode(input.ruleChain, input.node, {
                newName: input.newName,
                configuration: input.configuration,
                debugMode: input.debugMode,
                layoutX: input.layoutX,
                layoutY: input.layoutY,
            });
            return {
                success: true,
                message: `Node "${result.nodeName}" updated successfully.`,
                ruleChainId: result.ruleChainId,
                nodeId: result.nodeId,
                nodeName: result.nodeName
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 14. Delete Rule Node ──────────────────────────────────────────────────
    async deleteRuleNode(input, ctx) {
        ctx.logger.info(`Deleting node "${input.node}" from rule chain "${input.ruleChain ?? "(most recent)"}"`);
        try {
            const result = await service.deleteRuleNode(input.ruleChain, input.node);
            return {
                success: true,
                message: `Node "${result.deletedNodeName}" deleted and connections re-indexed.`,
                ruleChainId: result.ruleChainId,
                deletedNodeId: result.deletedNodeId,
                deletedNodeName: result.deletedNodeName
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 15. List Notification Targets ─────────────────────────────────────────
    async listNotificationTargets(input, ctx) {
        ctx.logger.info(`Listing notification targets: page ${input.page}, size ${input.pageSize}`);
        try {
            const result = await service.listNotificationTargets(input.pageSize, input.page);
            return {
                success: true,
                targets: (result.data ?? []).map((t) => ({
                    id: t.id?.id,
                    name: t.name,
                    type: t.configuration?.type,
                    description: t.configuration?.description
                })),
                rawResult: result
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
    // ── 16. List Notification Templates ───────────────────────────────────────
    async listNotificationTemplates(input, ctx) {
        ctx.logger.info(`Listing notification templates: page ${input.page}, size ${input.pageSize}`);
        try {
            const result = await service.listNotificationTemplates(input.pageSize, input.page);
            return {
                success: true,
                templates: (result.data ?? []).map((t) => ({
                    id: t.id?.id,
                    name: t.name,
                    notificationType: t.notificationType
                })),
                rawResult: result
            };
        }
        catch (e) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }
}
__decorate([
    Tool({
        name: "create_rule_chain",
        description: "Create a new ThingsBoard rule chain (or return an existing one with the same name).",
        inputSchema: z.object({
            name: z.string().describe("Name of the rule chain"),
            debugMode: z.boolean().optional().describe("Enable debug mode logging (default: false)")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "createRuleChain", null);
__decorate([
    Tool({
        name: "list_rule_chains",
        description: "List all ThingsBoard rule chains with paging.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(20).describe("Results per page (default: 20)"),
            page: z.number().optional().default(0).describe("Page index, zero-based (default: 0)")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "listRuleChains", null);
__decorate([
    Tool({
        name: "delete_rule_chain",
        description: "Delete an existing ThingsBoard rule chain by its ID or plain text name.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain to delete. If omitted, targets the most recent one.")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "deleteRuleChain", null);
__decorate([
    Tool({
        name: "set_root_rule_chain",
        description: "Set an existing rule chain as the tenant's Root Rule Chain.",
        inputSchema: z.object({
            ruleChain: z.string().describe("UUID or name of the rule chain to set as root")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "setRootRuleChain", null);
__decorate([
    Tool({
        name: "get_rule_node_catalog",
        description: "Get all available rule node component categories and their classes + valid relationTypes (ENRICHMENT, FILTER, TRANSFORMATION, ACTION, EXTERNAL, FLOW).",
        inputSchema: z.object({
            category: z.enum(["ENRICHMENT", "FILTER", "TRANSFORMATION", "ACTION", "EXTERNAL", "FLOW"]).optional().describe("Optional category filter")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "getRuleNodeCatalog", null);
__decorate([
    Tool({
        name: "search_rule_node_components",
        description: "Search for available rule node component classes, valid relationTypes, and default configurations matching a keyword (e.g. 'TbJsFilterNode', 'TbCreateAlarmNode', 'email', 'timeseries').",
        inputSchema: z.object({
            query: z.string().describe("Keyword search term (e.g. 'filter', 'alarm', 'timeseries', 'TbJsFilterNode')"),
            category: z.enum(["ENRICHMENT", "FILTER", "TRANSFORMATION", "ACTION", "EXTERNAL", "FLOW"]).optional().describe("Optional category filter"),
            includeDescriptor: z.boolean().optional().default(false).describe("Include the full raw configurationDescriptor schema (default: false for concise output)")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "searchComponents", null);
__decorate([
    Tool({
        name: "get_rule_node_details",
        description: "Inspect a specific ThingsBoard rule node component's full details: description, valid relationTypes, customRelations, defaultConfiguration, and inferred configFields.",
        inputSchema: z.object({
            component: z.string().describe("Exact class name or component name (e.g. 'TbCreateAlarmNode', 'TbRestApiCallNode', 'TbJsFilterNode')"),
            category: z.enum(["ENRICHMENT", "FILTER", "TRANSFORMATION", "ACTION", "EXTERNAL", "FLOW"]).optional().describe("Optional category filter")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "getRuleNodeDetails", null);
__decorate([
    Tool({
        name: "build_rule_chain",
        description: "Create or rebuild a complete ThingsBoard rule chain in one atomic operation using ANY available rule node components, filling in node configurations, validating all relationTypes, auto-laying out nodes cleanly on the canvas, and wiring all connections (including 'Input' and sub-rule-chains).",
        inputSchema: z.object({
            name: z.string().describe("Name of the rule chain to create or update"),
            debugMode: z.boolean().optional().default(false).describe("Enable debug mode on the rule chain"),
            setAsRoot: z.boolean().optional().default(false).describe("Set this rule chain as the tenant's Root Rule Chain"),
            replaceExisting: z.boolean().optional().default(true).describe("Replace existing nodes/connections if the rule chain already exists (default: true)"),
            firstNode: z.string().optional().describe("Name of the entry node connected to 'Input' (defaults to the first node if omitted)"),
            nodes: z.array(z.object({
                name: z.string().describe("Unique descriptive name for this node"),
                component: z.string().describe("Component class or name from get_rule_node_catalog (e.g. 'TbMsgTypeSwitchNode', 'TbJsFilterNode', 'TbCreateAlarmNode', 'TbRestApiCallNode')"),
                componentType: z.enum(["ENRICHMENT", "FILTER", "TRANSFORMATION", "ACTION", "EXTERNAL", "FLOW"]).optional().describe("Optional category to disambiguate component"),
                configuration: z.record(z.any()).optional().describe("Node configuration fields merged over the component's defaultConfiguration"),
                debugMode: z.boolean().optional().describe("Enable debug logging on this node"),
                layoutX: z.number().optional().describe("Optional X coordinate"),
                layoutY: z.number().optional().describe("Optional Y coordinate")
            })).min(1).describe("Array of rule nodes to include in the rule chain"),
            connections: z.array(z.object({
                fromNode: z.string().describe("Source node name or 'Input'"),
                toNode: z.string().describe("Destination node name or target Rule Chain name/UUID"),
                relation: z.string().optional().describe("Valid relation from the source node (e.g. 'True', 'False', 'Success', 'Post telemetry', 'Created')")
            })).optional().describe("Connections wiring the nodes together")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "buildRuleChain", null);
__decorate([
    Tool({
        name: "generate_rule_chain",
        description: "Uses Gemini AI + the live ThingsBoard component catalog to design and deploy a complete rule chain from a natural-language requirement, automatically selecting the right nodes, filling in their configurations, and wiring all connections. Requires Gemini API key; if dryRun is true, returns the blueprint without deploying.",
        inputSchema: z.object({
            requirement: z.string().describe("Plain-language description of what the rule chain should do (e.g. 'Filter temperature > 80, save timeseries, create CRITICAL High Temperature alarm, and notify All Users; clear alarm when <= 80')"),
            name: z.string().optional().describe("Optional override for the rule chain name"),
            debugMode: z.boolean().optional().default(false).describe("Enable debug mode on the rule chain"),
            setAsRoot: z.boolean().optional().default(false).describe("Set as tenant Root Rule Chain after deployment"),
            dryRun: z.boolean().optional().default(false).describe("If true, return the designed blueprint JSON without saving to ThingsBoard")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "generateRuleChain", null);
__decorate([
    Tool({
        name: "get_rule_chain_metadata",
        description: "Fetch layout, nodes, node connections, Input entry point, and target rule chain connections of a rule chain.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one.")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "getRuleChainMetadata", null);
__decorate([
    Tool({
        name: "add_node_to_rule_chain",
        description: "Add a new rule node component into a rule chain layout, optionally connecting it immediately from 'Input' or an existing node. Returns the node's validRelations for subsequent connections.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            nodeName: z.string().describe("Descriptive name to assign to the new node (must be unique within this rule chain)"),
            component: z.string().describe("Class name or component name (e.g. 'TbJsFilterNode', 'TbTransformMsgNode', 'TbMsgTypeSwitchNode', 'TbMsgTimeseriesNode', 'TbCreateAlarmNode')"),
            componentType: z.enum(["ENRICHMENT", "FILTER", "TRANSFORMATION", "ACTION", "EXTERNAL", "FLOW"]).optional().describe("Optional category to disambiguate matches (e.g. FILTER vs TRANSFORMATION for 'script')"),
            configuration: z.record(z.any()).optional().describe("Optional component-specific settings / JSON block"),
            debugMode: z.boolean().optional().describe("Enable debug mode on this node"),
            layoutX: z.number().optional().describe("Optional X coordinate on rule chain canvas"),
            layoutY: z.number().optional().describe("Optional Y coordinate on rule chain canvas"),
            connectFrom: z.object({
                fromNode: z.string().describe("Source node name, UUID, or 'Input'"),
                relation: z.string().optional().describe("Relation type from source node (e.g. 'Success', 'True', 'False', 'Post telemetry'). Omit for 'Input' or default.")
            }).optional().describe("Optionally connect the new node from 'Input' or an existing node in the same call")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "addNodeToRuleChain", null);
__decorate([
    Tool({
        name: "connect_rule_nodes",
        description: "Connect two rule nodes inside a rule chain, connect 'Input' to an entry node (sets firstNodeIndex), or connect a node to another Rule Chain. Validates relation types against the source node component.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            fromNode: z.string().describe("Name, UUID, index of source node, or 'Input' to set the entry node"),
            toNode: z.string().describe("Name, UUID, index of destination node, or name/UUID of another Rule Chain"),
            relation: z.string().optional().describe("Connection relation type (e.g. 'Success', 'Failure', 'True', 'False', 'Created', 'Updated', 'Post telemetry'). Not required when fromNode is 'Input'.")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "connectRuleNodes", null);
__decorate([
    Tool({
        name: "connect_rule_nodes_batch",
        description: "Atomically create multiple connections (including 'Input' -> node, node -> node, and node -> ruleChain) in a single rule chain metadata update.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            connections: z.array(z.object({
                fromNode: z.string().describe("Source node name, UUID, index, or 'Input'"),
                toNode: z.string().describe("Destination node name, UUID, index, or target rule chain name/UUID"),
                relation: z.string().optional().describe("Relation type (e.g. 'True', 'False', 'Success', 'Post telemetry')")
            })).min(1).describe("Array of connections to add")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "connectRuleNodesBatch", null);
__decorate([
    Tool({
        name: "disconnect_rule_nodes",
        description: "Remove a connection between two nodes (or from 'Input' or to another Rule Chain) inside a rule chain.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            fromNode: z.string().describe("Source node name, UUID, index, or 'Input'"),
            toNode: z.string().describe("Destination node name, UUID, index, or target rule chain name/UUID"),
            relation: z.string().optional().describe("Optional specific relation type to remove. If omitted, removes all connections between fromNode and toNode.")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "disconnectRuleNodes", null);
__decorate([
    Tool({
        name: "set_rule_chain_first_node",
        description: "Set which rule node receives incoming messages from the Rule Chain 'Input' node (updates firstNodeIndex).",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            node: z.string().describe("Name, UUID, or index of the node to connect to Input")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "setRuleChainFirstNode", null);
__decorate([
    Tool({
        name: "update_rule_node",
        description: "Update an existing rule node's name, configuration, debugMode, or canvas coordinates.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            node: z.string().describe("Current name, UUID, or index of the node to update"),
            newName: z.string().optional().describe("Optional new name for the node"),
            configuration: z.record(z.any()).optional().describe("Partial configuration fields to merge into the node's configuration"),
            debugMode: z.boolean().optional().describe("Enable or disable debug mode"),
            layoutX: z.number().optional().describe("New X coordinate"),
            layoutY: z.number().optional().describe("New Y coordinate")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "updateRuleNode", null);
__decorate([
    Tool({
        name: "delete_rule_node",
        description: "Remove a rule node from a rule chain and cleanly re-index all remaining connections.",
        inputSchema: z.object({
            ruleChain: z.string().optional().describe("UUID or name of the rule chain. If omitted, targets the most recent one."),
            node: z.string().describe("Name, UUID, or index of the node to delete")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "deleteRuleNode", null);
__decorate([
    Tool({
        name: "list_notification_targets",
        description: "List configured notification recipient targets (groups, users) with paging.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(10).describe("Page size"),
            page: z.number().optional().default(0).describe("Page index")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "listNotificationTargets", null);
__decorate([
    Tool({
        name: "list_notification_templates",
        description: "List configured notification message templates (email, SMS, platform notification) with paging.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(10).describe("Page size"),
            page: z.number().optional().default(0).describe("Page index")
        })
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], RuleChainTools.prototype, "listNotificationTemplates", null);
//# sourceMappingURL=rule-chain.tools.js.map