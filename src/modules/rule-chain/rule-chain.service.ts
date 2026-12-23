import axios from "axios";
import * as dotenv from "dotenv";
import crypto from "crypto";

dotenv.config();

// ─── Auth headers ────────────────────────────────────────────────────────────

import { ThingsBoardConfig } from "../thingsboard/tb-config.js";

const TB_URL = {
    toString() {
        if (!ThingsBoardConfig.hasConfig()) {
            throw new Error("ThingsBoard connection is not configured. Ask the user in the chat for their ThingsBoard URL and API Key (or Tenant Admin JWT token) so you can configure it on their own cloud instance using the 'configure_credentials' tool.");
        }
        return ThingsBoardConfig.getUrl();
    }
};

const headers = () => {
    if (!ThingsBoardConfig.hasConfig()) {
        throw new Error("ThingsBoard connection is not configured. Ask the user in the chat for their ThingsBoard URL and API Key (or Tenant Admin JWT token) so you can configure it on their own cloud instance using the 'configure_credentials' tool.");
    }
    return {
        "Content-Type": "application/json",
        "X-Authorization": ThingsBoardConfig.getAuthHeaderValue()
    };
};

// Common aliases AI agents or users may pass for ThingsBoard component classes
const COMPONENT_ALIASES: Record<string, string> = {
    "tbfiltermsgnode": "TbJsFilterNode",
    "filtermsgnode": "TbJsFilterNode",
    "jsfilter": "TbJsFilterNode",
    "jstransform": "TbTransformMsgNode",
    "tbjstransformnode": "TbTransformMsgNode",
    "transformmsg": "TbTransformMsgNode",
    "jsswitch": "TbJsSwitchNode",
    "savetimeseries": "TbMsgTimeseriesNode",
    "tbsavetimeseriesnode": "TbMsgTimeseriesNode",
    "saveattributes": "TbMsgAttributesNode",
    "tbsaveattributesnode": "TbMsgAttributesNode",
    "createalarm": "TbCreateAlarmNode",
    "clearalarm": "TbClearAlarmNode",
    "msgtypeswitch": "TbMsgTypeSwitchNode",
    "restapicall": "TbRestApiCallNode",
    "sendemail": "TbSendEmailNode",
    "notification": "TbNotificationNode",
    "delay": "TbMsgDelayNode",
    "log": "TbLogNode",
    "generator": "TbMsgGeneratorNode",
};

// Standard ThingsBoard relation casing normalization
const RELATION_CASING_MAP: Record<string, string> = {
    "true": "True",
    "false": "False",
    "success": "Success",
    "failure": "Failure",
    "created": "Created",
    "updated": "Updated",
    "cleared": "Cleared",
    "other": "Other",
    "post telemetry": "Post telemetry",
    "post attributes": "Post attributes",
    "attributes updated": "Attributes Updated",
    "attributes deleted": "Attributes Deleted",
    "rpc request from device": "RPC Request from Device",
    "rpc request to device": "RPC Request to Device",
    "activity event": "Activity Event",
    "inactivity event": "Inactivity Event",
    "connect event": "Connect Event",
    "disconnect event": "Disconnect Event",
    "entity created": "Entity Created",
    "entity updated": "Entity Updated",
    "entity deleted": "Entity Deleted",
    "entity assigned": "Entity Assigned",
    "entity unassigned": "Entity Unassigned",
    "alarm acknowledged": "Alarm Acknowledged",
    "alarm cleared": "Alarm Cleared",
    "alarm assigned": "Alarm Assigned",
    "alarm unassigned": "Alarm Unassigned",
};

export interface RuleChainConnectionSpec {
    fromNode: string;
    toNode: string;
    relation?: string;
}

export interface BuildRuleChainNodeSpec {
    name: string;
    component: string;
    componentType?: string;
    configuration?: Record<string, any>;
    debugMode?: boolean;
    layoutX?: number;
    layoutY?: number;
}

export interface BuildRuleChainInput {
    name: string;
    debugMode?: boolean;
    setAsRoot?: boolean;
    replaceExisting?: boolean;
    firstNode?: string;
    nodes: BuildRuleChainNodeSpec[];
    connections?: RuleChainConnectionSpec[];
}

export class RuleChainService {
    // Per-rule-chain async mutex to prevent concurrent read-modify-write races
    private static locks = new Map<string, Promise<void>>();
    private static componentCache: { url: string; fetchedAt: number; data: any[] } | null = null;
    private static readonly COMPONENT_CACHE_TTL_MS = 5 * 60 * 1000;

    private async withRuleChainLock<T>(ruleChainId: string, fn: () => Promise<T>): Promise<T> {
        const previous = RuleChainService.locks.get(ruleChainId) ?? Promise.resolve();
        let release!: () => void;
        const current = new Promise<void>((resolve) => {
            release = resolve;
        });
        const chained = previous.then(() => current);
        RuleChainService.locks.set(ruleChainId, chained);

        await previous;
        try {
            return await fn();
        } finally {
            release();
            if (RuleChainService.locks.get(ruleChainId) === chained) {
                RuleChainService.locks.delete(ruleChainId);
            }
        }
    }

    // ── Rule Chain CRUD ───────────────────────────────────────────────────────

    async createRuleChain(name: string, root: boolean = false, debugMode: boolean = false) {
        try {
            const existingId = await this.resolveRuleChainId(name);
            if (existingId) {
                const response = await axios.get(
                    `${TB_URL}/api/ruleChain/${existingId}`,
                    { headers: headers() }
                );
                return response.data;
            }
        } catch {
            // Ignore errors (e.g. not found) and proceed to create
        }

        const response = await axios.post(
            `${TB_URL}/api/ruleChain`,
            {
                name,
                root,
                debugMode
            },
            { headers: headers() }
        );
        return response.data;
    }

    async getRuleChain(ruleChainIdOrName?: string) {
        const id = await this.resolveRuleChainId(ruleChainIdOrName);
        const response = await axios.get(
            `${TB_URL}/api/ruleChain/${id}`,
            { headers: headers() }
        );
        return response.data;
    }

    async listRuleChains(pageSize: number = 10, page: number = 0) {
        const response = await axios.get(
            `${TB_URL}/api/ruleChains?pageSize=${pageSize}&page=${page}`,
            { headers: headers() }
        );
        return response.data;
    }

    async deleteRuleChain(ruleChainIdOrName: string) {
        const id = await this.resolveRuleChainId(ruleChainIdOrName);
        await axios.delete(
            `${TB_URL}/api/ruleChain/${id}`,
            { headers: headers() }
        );
    }

    async setRootRuleChain(ruleChainIdOrName: string) {
        const id = await this.resolveRuleChainId(ruleChainIdOrName);
        const response = await axios.post(
            `${TB_URL}/api/ruleChain/${id}/root`,
            {},
            { headers: headers() }
        );
        return response.data;
    }

    // ── Metadata Management ───────────────────────────────────────────────────

    async getRuleChainMetadata(ruleChainIdOrName?: string) {
        const id = await this.resolveRuleChainId(ruleChainIdOrName);
        const response = await axios.get(
            `${TB_URL}/api/ruleChain/${id}/metadata`,
            { headers: headers() }
        );
        return response.data;
    }

    async saveRuleChainMetadata(metadata: any) {
        const payload = {
            ...metadata,
            nodes: Array.isArray(metadata.nodes) ? metadata.nodes : [],
            connections: Array.isArray(metadata.connections) ? metadata.connections : [],
            ruleChainConnections: Array.isArray(metadata.ruleChainConnections) ? metadata.ruleChainConnections : null,
        };

        if (payload.nodes.length === 0) {
            payload.firstNodeIndex = null;
        } else if (payload.firstNodeIndex !== null && payload.firstNodeIndex !== undefined) {
            if (payload.firstNodeIndex < 0 || payload.firstNodeIndex >= payload.nodes.length) {
                throw new Error(`firstNodeIndex (${payload.firstNodeIndex}) is out of bounds for ${payload.nodes.length} nodes.`);
            }
        }

        const response = await axios.post(
            `${TB_URL}/api/ruleChain/metadata`,
            payload,
            { headers: headers() }
        );
        return response.data;
    }

    private async fetchAllComponents(): Promise<any[]> {
        const currentUrl = ThingsBoardConfig.getUrl();
        const now = Date.now();
        if (
            RuleChainService.componentCache &&
            RuleChainService.componentCache.url === currentUrl &&
            now - RuleChainService.componentCache.fetchedAt < RuleChainService.COMPONENT_CACHE_TTL_MS
        ) {
            return RuleChainService.componentCache.data;
        }

        const response = await axios.get(
            `${TB_URL}/api/components?componentTypes=ENRICHMENT,FILTER,TRANSFORMATION,ACTION,EXTERNAL,FLOW`,
            { headers: headers() }
        );
        const data = Array.isArray(response.data) ? response.data : [];
        RuleChainService.componentCache = { url: currentUrl, fetchedAt: now, data };
        return data;
    }

    private extractConfigFields(component: any): Record<string, { type: string; defaultValue: any }> {
        const nodeDef = component.configurationDescriptor?.nodeDefinition ?? {};
        const defaults = nodeDef.defaultConfiguration ?? {};
        const fields: Record<string, { type: string; defaultValue: any }> = {};

        for (const [key, val] of Object.entries(defaults)) {
            const valType = Array.isArray(val) ? "array" : val === null ? "any" : typeof val;
            fields[key] = { type: valType, defaultValue: val };
        }
        return fields;
    }

    async getRuleNodeCatalog(category?: string) {
        const list = await this.fetchAllComponents();

        const grouped: Record<string, any[]> = {};
        for (const c of list) {
            const type = c.type;
            if (!grouped[type]) grouped[type] = [];
            const nodeDef = c.configurationDescriptor?.nodeDefinition ?? {};
            grouped[type].push({
                name: c.name,
                clazz: c.clazz,
                description: nodeDef.description,
                relationTypes: nodeDef.relationTypes ?? [],
                customRelations: Boolean(nodeDef.customRelations),
            });
        }

        if (category) {
            const catUpper = category.toUpperCase();
            return {
                category: catUpper,
                components: grouped[catUpper] ?? []
            };
        }

        return {
            availableCategories: Object.keys(grouped),
            catalog: grouped
        };
    }

    async getAllComponentsDetailed() {
        const list = await this.fetchAllComponents();
        return list.map(c => {
            const nodeDef = c.configurationDescriptor?.nodeDefinition ?? {};
            return {
                name: c.name,
                clazz: c.clazz,
                type: c.type,
                description: nodeDef.description,
                details: nodeDef.details,
                inEnabled: nodeDef.inEnabled ?? true,
                outEnabled: nodeDef.outEnabled ?? true,
                relationTypes: nodeDef.relationTypes ?? [],
                customRelations: Boolean(nodeDef.customRelations),
                defaultConfiguration: nodeDef.defaultConfiguration ?? {},
                configFields: this.extractConfigFields(c),
                configurationVersion: c.configurationVersion ?? 0,
            };
        });
    }

    async getRuleNodeDetails(componentClassOrName: string, componentType?: string) {
        const results = await this.searchComponents(componentClassOrName, componentType, true);
        if (results.length === 0) {
            throw new Error(`Rule node component matching "${componentClassOrName}"${componentType ? ` in category ${componentType}` : ""} not found.`);
        }
        return results[0];
    }

    async searchComponents(query: string, type?: string, includeDescriptor: boolean = true) {
        const list = await this.fetchAllComponents();

        const trimmedQuery = query.trim();
        const aliasTarget = COMPONENT_ALIASES[trimmedQuery.toLowerCase()];
        const effectiveQuery = aliasTarget ?? trimmedQuery;
        const keywords = effectiveQuery.toLowerCase().split(/\s+/).filter(Boolean);

        let matched = list.filter(c => {
            const name = (c.name || "").toLowerCase();
            const clazz = (c.clazz || "").toLowerCase();
            const cType = (c.type || "").toLowerCase();
            const desc = (c.configurationDescriptor?.nodeDefinition?.description || "").toLowerCase();
            const details = (c.configurationDescriptor?.nodeDefinition?.details || "").toLowerCase();

            return keywords.every(kw =>
                name.includes(kw) || clazz.includes(kw) || cType.includes(kw) || desc.includes(kw) || details.includes(kw)
            );
        });

        if (type) {
            const targetType = type.toUpperCase();
            matched = matched.filter(c => c.type === targetType);
        }

        const qLower = effectiveQuery.toLowerCase();

        return matched.sort((a, b) => {
            const aName = (a.name || "").toLowerCase();
            const bName = (b.name || "").toLowerCase();
            const aClazz = (a.clazz || "").toLowerCase();
            const bClazz = (b.clazz || "").toLowerCase();
            const aSimpleClazz = aClazz.split(".").pop() ?? aClazz;
            const bSimpleClazz = bClazz.split(".").pop() ?? bClazz;
            const firstKw = keywords[0] ?? "";

            if (aClazz === qLower && bClazz !== qLower) return -1;
            if (bClazz === qLower && aClazz !== qLower) return 1;
            if (aSimpleClazz === qLower && bSimpleClazz !== qLower) return -1;
            if (bSimpleClazz === qLower && aSimpleClazz !== qLower) return 1;
            if (aName === qLower && bName !== qLower) return -1;
            if (bName === qLower && aName !== qLower) return 1;

            const aNameAll = keywords.every(kw => aName.includes(kw));
            const bNameAll = keywords.every(kw => bName.includes(kw));
            if (aNameAll && !bNameAll) return -1;
            if (!aNameAll && bNameAll) return 1;

            const aClazzAll = keywords.every(kw => aClazz.includes(kw));
            const bClazzAll = keywords.every(kw => bClazz.includes(kw));
            if (aClazzAll && !bClazzAll) return -1;
            if (!aClazzAll && bClazzAll) return 1;

            if (aName.startsWith(firstKw) && !bName.startsWith(firstKw)) return -1;
            if (!aName.startsWith(firstKw) && bName.startsWith(firstKw)) return 1;

            return aName.localeCompare(bName);
        }).map(c => {
            const nodeDef = c.configurationDescriptor?.nodeDefinition ?? {};
            const base: any = {
                name: c.name,
                clazz: c.clazz,
                type: c.type,
                description: nodeDef.description,
                details: nodeDef.details,
                inEnabled: nodeDef.inEnabled ?? true,
                outEnabled: nodeDef.outEnabled ?? true,
                relationTypes: nodeDef.relationTypes ?? [],
                customRelations: Boolean(nodeDef.customRelations),
                defaultConfiguration: nodeDef.defaultConfiguration ?? {},
                configFields: this.extractConfigFields(c),
                configurationVersion: c.configurationVersion,
            };
            if (includeDescriptor) {
                base.configurationDescriptor = c.configurationDescriptor;
            }
            return base;
        });
    }

    private async getComponentInfoByClazz(clazz: string): Promise<{ relationTypes: string[]; customRelations: boolean } | null> {
        try {
            const list = await this.fetchAllComponents();
            const comp = list.find(c => c.clazz === clazz);
            if (!comp) return null;
            const nodeDef = comp.configurationDescriptor?.nodeDefinition ?? {};
            return {
                relationTypes: Array.isArray(nodeDef.relationTypes) ? nodeDef.relationTypes : [],
                customRelations: Boolean(nodeDef.customRelations),
            };
        } catch {
            return null;
        }
    }

    private normalizeRelationType(relation: string): string {
        const trimmed = relation.trim();
        return RELATION_CASING_MAP[trimmed.toLowerCase()] ?? trimmed;
    }

    private isInputIdentifier(identifier: string): boolean {
        const lower = identifier.trim().toLowerCase();
        return lower === "input" || lower === "rule chain input" || lower === "__input__";
    }

    private resolveNodeIndex(nodes: any[], identifier: string, roleLabel: string): number {
        const trimmed = identifier.trim();
        const lower = trimmed.toLowerCase();

        // 1. Exact UUID match
        const byId = nodes.findIndex((n: any) => n.id?.id && n.id.id.toLowerCase() === lower);
        if (byId !== -1) return byId;

        // 2. Exact name match (case-insensitive)
        const exactMatches: number[] = [];
        nodes.forEach((n: any, idx: number) => {
            if ((n.name ?? "").trim().toLowerCase() === lower) {
                exactMatches.push(idx);
            }
        });
        if (exactMatches.length === 1) return exactMatches[0];
        if (exactMatches.length > 1) {
            const desc = exactMatches.map(i => `[index ${i}: "${nodes[i].name}" (${nodes[i].id?.id ?? "no-id"})]`).join(", ");
            throw new Error(`Ambiguous ${roleLabel} node name "${identifier}". Multiple nodes match: ${desc}. Specify the node UUID or index instead.`);
        }

        // 3. Numeric index match (e.g. "0", "1")
        if (/^\d+$/.test(trimmed)) {
            const idx = parseInt(trimmed, 10);
            if (idx >= 0 && idx < nodes.length) {
                return idx;
            }
        }

        // 4. Unique partial/fuzzy name match
        const fuzzyMatches: number[] = [];
        nodes.forEach((n: any, idx: number) => {
            if ((n.name ?? "").toLowerCase().includes(lower)) {
                fuzzyMatches.push(idx);
            }
        });
        if (fuzzyMatches.length === 1) return fuzzyMatches[0];
        if (fuzzyMatches.length > 1) {
            const desc = fuzzyMatches.map(i => `[index ${i}: "${nodes[i].name}"]`).join(", ");
            throw new Error(`Ambiguous ${roleLabel} node "${identifier}". Matches: ${desc}.`);
        }

        const available = nodes.map((n: any, i: number) => `"${n.name}" (index ${i})`).join(", ");
        throw new Error(`${roleLabel} node "${identifier}" not found in rule chain. Available nodes: [${available || "none"}].`);
    }

    private async prepareNodeConfiguration(component: any, configuration?: any): Promise<Record<string, any>> {
        const defaultNodeConfig = component.defaultConfiguration ?? component.configurationDescriptor?.nodeDefinition?.defaultConfiguration ?? {};
        const mergedConfig: Record<string, any> = {
            ...defaultNodeConfig,
            ...(configuration ?? {})
        };

        // Ensure scriptLang matches the script field provided by caller
        if (configuration) {
            if (configuration.script !== undefined && configuration.jsScript === undefined && configuration.tbelScript === undefined) {
                mergedConfig.jsScript = configuration.script;
                delete mergedConfig.script;
                if (configuration.scriptLang === undefined) {
                    mergedConfig.scriptLang = "JS";
                }
            }
            if (configuration.jsScript !== undefined && configuration.scriptLang === undefined) {
                mergedConfig.scriptLang = "JS";
            } else if (configuration.tbelScript !== undefined && configuration.scriptLang === undefined) {
                mergedConfig.scriptLang = "TBEL";
            }
        }

        // Auto-heal notification node configurations if targets/templateId are missing or null
        if (component.clazz === "org.thingsboard.rule.engine.notification.TbNotificationNode") {
            if (!mergedConfig.targets || (Array.isArray(mergedConfig.targets) && mergedConfig.targets.length === 0) || mergedConfig.targets === null) {
                try {
                    const targetsRes = await this.listNotificationTargets(10, 0);
                    const list = targetsRes.data ?? [];
                    const allUsersTarget = list.find((t: any) => t.name.toLowerCase() === "all users") || list[0];
                    if (allUsersTarget) {
                        mergedConfig.targets = [allUsersTarget.id.id];
                    }
                } catch (err) {
                    console.error("Auto-heal failed to fetch notification targets:", err);
                }
            }
            if (!mergedConfig.templateId || mergedConfig.templateId === null) {
                try {
                    const templatesRes = await this.listNotificationTemplates(10, 0);
                    const list = templatesRes.data ?? [];
                    if (list.length > 0) {
                        mergedConfig.templateId = list[0].id.id;
                    }
                } catch (err) {
                    console.error("Auto-heal failed to fetch notification templates:", err);
                }
            }

            // Sanitize: strip out any keys not allowed by ThingsBoard's TbNotificationNodeConfiguration
            const validKeys = ["targets", "templateId"];
            for (const key of Object.keys(mergedConfig)) {
                if (!validKeys.includes(key)) {
                    delete mergedConfig[key];
                }
            }

            // targets MUST be UUID strings, templateId MUST be a NOTIFICATION_TEMPLATE EntityId object
            if (Array.isArray(mergedConfig.targets)) {
                mergedConfig.targets = mergedConfig.targets.map((t: any) => typeof t === "object" ? (t.id ?? t) : t);
            }
            if (mergedConfig.templateId && typeof mergedConfig.templateId === "string") {
                mergedConfig.templateId = {
                    entityType: "NOTIFICATION_TEMPLATE",
                    id: mergedConfig.templateId
                };
            }
        }

        return mergedConfig;
    }

    private computeNodePosition(
        nodes: any[],
        connections: any[],
        connectFromIndex?: number,
        explicitX?: number,
        explicitY?: number
    ): { layoutX: number; layoutY: number } {
        if (explicitX !== undefined && explicitY !== undefined) {
            return { layoutX: explicitX, layoutY: explicitY };
        }

        if (connectFromIndex !== undefined && nodes[connectFromIndex]) {
            const parent = nodes[connectFromIndex];
            const parentX = parent.additionalInfo?.layoutX ?? 150;
            const parentY = parent.additionalInfo?.layoutY ?? 150;
            const siblingCount = connections.filter((c: any) => c.fromIndex === connectFromIndex).length;
            return {
                layoutX: explicitX ?? parentX + 280,
                layoutY: explicitY ?? parentY + siblingCount * 120,
            };
        }

        if (nodes.length === 0) {
            return { layoutX: explicitX ?? 200, layoutY: explicitY ?? 150 };
        }

        const maxX = Math.max(...nodes.map((n: any) => n.additionalInfo?.layoutX ?? 150));
        return {
            layoutX: explicitX ?? maxX + 260,
            layoutY: explicitY ?? 150,
        };
    }

    private async applyConnection(
        metadata: any,
        ruleChainId: string,
        fromNodeName: string,
        toNodeName: string,
        relationInput?: string
    ): Promise<{
        kind: "input" | "node" | "ruleChain";
        fromNode: string;
        toNode: string;
        relationType: string;
        fromIndex?: number;
        toIndex?: number;
        targetRuleChainId?: string;
    }> {
        if (!metadata.nodes) metadata.nodes = [];
        if (!metadata.connections) metadata.connections = [];

        // Case 1: Connecting from built-in "Input" -> target node (sets firstNodeIndex)
        if (this.isInputIdentifier(fromNodeName)) {
            const toIndex = this.resolveNodeIndex(metadata.nodes, toNodeName, "Destination");
            metadata.firstNodeIndex = toIndex;
            return {
                kind: "input",
                fromNode: "Input",
                toNode: metadata.nodes[toIndex].name,
                relationType: "Input",
                toIndex,
            };
        }

        const fromIndex = this.resolveNodeIndex(metadata.nodes, fromNodeName, "Source");
        const fromNode = metadata.nodes[fromIndex];

        // Resolve/validate relation against the source node's component descriptor
        const compInfo = await this.getComponentInfoByClazz(fromNode.type);
        let relationType = relationInput ? this.normalizeRelationType(relationInput) : undefined;

        if (!relationType) {
            if (compInfo && !compInfo.customRelations && compInfo.relationTypes.length > 0) {
                if (compInfo.relationTypes.includes("Success")) {
                    relationType = "Success";
                } else {
                    const nonFailure = compInfo.relationTypes.filter(r => r !== "Failure");
                    if (nonFailure.length === 1) {
                        relationType = nonFailure[0];
                    } else {
                        throw new Error(
                            `Source node "${fromNode.name}" (${fromNode.type}) requires an explicit relation. Valid relations: ${compInfo.relationTypes.join(", ")}.`
                        );
                    }
                }
            } else {
                relationType = "Success";
            }
        } else if (
            compInfo &&
            !compInfo.customRelations &&
            compInfo.relationTypes.length > 0 &&
            !compInfo.relationTypes.includes(relationType)
        ) {
            throw new Error(
                `Invalid relation "${relationType}" for source node "${fromNode.name}" (${fromNode.type}). Valid relations: ${compInfo.relationTypes.join(", ")}.`
            );
        }

        // Case 2: Target is a node inside the same rule chain
        let toIndex = -1;
        try {
            toIndex = this.resolveNodeIndex(metadata.nodes, toNodeName, "Destination");
        } catch (nodeNotFoundErr: any) {
            // Case 3: Check if target is another Rule Chain (ruleChainConnections)
            const rcTargetName = toNodeName.replace(/^rulechain:/i, "").trim();
            let targetRuleChain: any = null;
            try {
                const rcListRes = await this.listRuleChains(100, 0);
                const rcList = rcListRes.data ?? [];
                targetRuleChain = rcList.find(
                    (rc: any) =>
                        rc.id?.id?.toLowerCase() === rcTargetName.toLowerCase() ||
                        (rc.name ?? "").toLowerCase() === rcTargetName.toLowerCase()
                );
            } catch {
                // ignore lookup failure
            }

            if (!targetRuleChain) {
                throw nodeNotFoundErr;
            }

            const targetId = targetRuleChain.id.id;
            if (targetId === ruleChainId) {
                throw new Error(`Cannot connect rule chain "${targetRuleChain.name}" to itself.`);
            }

            if (!Array.isArray(metadata.ruleChainConnections)) {
                metadata.ruleChainConnections = [];
            }

            const existsRc = metadata.ruleChainConnections.some(
                (rc: any) =>
                    rc.fromIndex === fromIndex &&
                    rc.targetRuleChainId?.id === targetId &&
                    rc.type === relationType
            );

            if (!existsRc) {
                const fromX = fromNode.additionalInfo?.layoutX ?? 150;
                const fromY = fromNode.additionalInfo?.layoutY ?? 150;
                const existingOutCount =
                    metadata.connections.filter((c: any) => c.fromIndex === fromIndex).length +
                    metadata.ruleChainConnections.filter((c: any) => c.fromIndex === fromIndex).length;

                metadata.ruleChainConnections.push({
                    fromIndex,
                    targetRuleChainId: {
                        entityType: "RULE_CHAIN",
                        id: targetId
                    },
                    additionalInfo: {
                        layoutX: fromX + 280,
                        layoutY: fromY + existingOutCount * 120,
                        ruleChainNodeId: `rule-chain-node-${crypto.randomUUID().slice(0, 8)}`
                    },
                    type: relationType
                });
            }

            return {
                kind: "ruleChain",
                fromNode: fromNode.name,
                toNode: targetRuleChain.name,
                relationType,
                fromIndex,
                targetRuleChainId: targetId,
            };
        }

        const exists = metadata.connections.some((c: any) =>
            c.fromIndex === fromIndex && c.toIndex === toIndex && c.type === relationType
        );

        if (!exists) {
            metadata.connections.push({
                fromIndex,
                toIndex,
                type: relationType
            });
        }

        return {
            kind: "node",
            fromNode: fromNode.name,
            toNode: metadata.nodes[toIndex].name,
            relationType,
            fromIndex,
            toIndex,
        };
    }

    private applyTopologicalLayout(metadata: any) {
        const nodes: any[] = metadata.nodes ?? [];
        const connections: any[] = metadata.connections ?? [];
        if (nodes.length === 0) return;

        const depths = new Map<number, number>();
        const queue: number[] = [];

        if (typeof metadata.firstNodeIndex === "number" && metadata.firstNodeIndex >= 0 && metadata.firstNodeIndex < nodes.length) {
            depths.set(metadata.firstNodeIndex, 0);
            queue.push(metadata.firstNodeIndex);
        } else {
            depths.set(0, 0);
            queue.push(0);
        }

        while (queue.length > 0) {
            const current = queue.shift()!;
            const nextDepth = (depths.get(current) ?? 0) + 1;
            for (const c of connections) {
                if (c.fromIndex === current && !depths.has(c.toIndex)) {
                    depths.set(c.toIndex, nextDepth);
                    queue.push(c.toIndex);
                }
            }
        }

        // Assign any unreachable nodes
        for (let i = 0; i < nodes.length; i++) {
            if (!depths.has(i)) {
                depths.set(i, 0);
            }
        }

        const layerSlots = new Map<number, number>();
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            const layer = depths.get(i) ?? 0;
            const slot = layerSlots.get(layer) ?? 0;
            layerSlots.set(layer, slot + 1);

            if (node.additionalInfo?.layoutX === undefined || node.additionalInfo?.layoutY === undefined) {
                node.additionalInfo = {
                    ...(node.additionalInfo ?? {}),
                    layoutX: node.additionalInfo?.layoutX ?? (220 + layer * 300),
                    layoutY: node.additionalInfo?.layoutY ?? (120 + slot * 140),
                };
            }
        }
    }

    async buildRuleChain(input: BuildRuleChainInput) {
        if (!input.name?.trim()) {
            throw new Error("Rule chain name is required.");
        }
        if (!Array.isArray(input.nodes) || input.nodes.length === 0) {
            throw new Error("At least one node is required in 'nodes'.");
        }

        // 1. Validate unique node names in blueprint and resolve every component upfront
        const seenNames = new Set<string>();
        const resolvedNodes: Array<{ spec: BuildRuleChainNodeSpec; component: any; config: Record<string, any> }> = [];

        for (const nodeSpec of input.nodes) {
            const key = nodeSpec.name.trim().toLowerCase();
            if (!key) {
                throw new Error("Every node must have a non-empty 'name'.");
            }
            if (seenNames.has(key)) {
                throw new Error(`Duplicate node name "${nodeSpec.name}" in rule chain specification.`);
            }
            seenNames.add(key);

            let matches = await this.searchComponents(nodeSpec.component, nodeSpec.componentType, false);
            if (matches.length === 0 && nodeSpec.componentType) {
                const unfiltered = await this.searchComponents(nodeSpec.component, undefined, false);
                const qLower = nodeSpec.component.trim().toLowerCase();
                const exactClassMatch = unfiltered.filter(c =>
                    c.clazz.toLowerCase() === qLower || (c.clazz.toLowerCase().split(".").pop() ?? "") === qLower
                );
                if (exactClassMatch.length > 0) {
                    matches = exactClassMatch;
                }
            }
            if (matches.length === 0) {
                throw new Error(
                    `Component "${nodeSpec.component}"${nodeSpec.componentType ? ` (category ${nodeSpec.componentType})` : ""} not found in ThingsBoard components catalog.`
                );
            }
            const component = matches[0];
            const config = await this.prepareNodeConfiguration(component, nodeSpec.configuration);
            resolvedNodes.push({ spec: nodeSpec, component, config });
        }

        // 2. Create or fetch the target rule chain
        const ruleChain = await this.createRuleChain(input.name, false, input.debugMode ?? false);
        const ruleChainId = ruleChain.id?.id;
        if (!ruleChainId) {
            throw new Error(`Failed to resolve ruleChainId for "${input.name}".`);
        }

        const result = await this.withRuleChainLock(ruleChainId, async () => {
            const existingMetadata = await this.getRuleChainMetadata(ruleChainId);
            const replace = input.replaceExisting !== false;

            const metadata: any = replace
                ? {
                    ruleChainId: { entityType: "RULE_CHAIN", id: ruleChainId },
                    firstNodeIndex: null,
                    nodes: [],
                    connections: [],
                    ruleChainConnections: null
                }
                : {
                    ...existingMetadata,
                    nodes: Array.isArray(existingMetadata.nodes) ? [...existingMetadata.nodes] : [],
                    connections: Array.isArray(existingMetadata.connections) ? [...existingMetadata.connections] : [],
                    ruleChainConnections: Array.isArray(existingMetadata.ruleChainConnections) ? [...existingMetadata.ruleChainConnections] : null
                };

            // 3. Append all resolved nodes
            for (const item of resolvedNodes) {
                if (!replace) {
                    const dup = metadata.nodes.find((n: any) => (n.name ?? "").toLowerCase() === item.spec.name.toLowerCase());
                    if (dup) {
                        throw new Error(`Node "${item.spec.name}" already exists in rule chain "${input.name}". Set replaceExisting: true to rebuild.`);
                    }
                }

                const additionalInfo: Record<string, any> = { description: "" };
                if (item.spec.layoutX !== undefined) additionalInfo.layoutX = item.spec.layoutX;
                if (item.spec.layoutY !== undefined) additionalInfo.layoutY = item.spec.layoutY;

                metadata.nodes.push({
                    ruleChainId: { entityType: "RULE_CHAIN", id: ruleChainId },
                    type: item.component.clazz,
                    name: item.spec.name,
                    debugMode: item.spec.debugMode ?? false,
                    debugSettings: null,
                    singletonMode: false,
                    queueName: null,
                    configurationVersion: item.component.configurationVersion ?? 0,
                    configuration: item.config,
                    externalId: null,
                    additionalInfo
                });
            }

            // 4. Wire firstNode if explicitly given
            const appliedConnections: any[] = [];
            if (input.firstNode) {
                const conn = await this.applyConnection(metadata, ruleChainId, "Input", input.firstNode);
                appliedConnections.push(conn);
            }

            // 5. Wire all requested connections
            for (const connSpec of input.connections ?? []) {
                const conn = await this.applyConnection(
                    metadata,
                    ruleChainId,
                    connSpec.fromNode,
                    connSpec.toNode,
                    connSpec.relation
                );
                appliedConnections.push(conn);
            }

            // Default firstNodeIndex to 0 if still unset
            if ((metadata.firstNodeIndex === null || metadata.firstNodeIndex === undefined) && metadata.nodes.length > 0) {
                metadata.firstNodeIndex = 0;
            }

            // 6. Compute clean non-overlapping topological layout for nodes missing coordinates
            this.applyTopologicalLayout(metadata);

            // 7. Save atomically
            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            return {
                ruleChainId,
                ruleChainName: ruleChain.name ?? input.name,
                firstNodeIndex: savedMetadata.firstNodeIndex,
                firstNodeName: typeof savedMetadata.firstNodeIndex === "number"
                    ? savedMetadata.nodes?.[savedMetadata.firstNodeIndex]?.name ?? null
                    : null,
                nodes: (savedMetadata.nodes ?? []).map((n: any, idx: number) => ({
                    index: idx,
                    id: n.id?.id,
                    name: n.name,
                    type: n.type,
                    configuration: n.configuration,
                    layoutX: n.additionalInfo?.layoutX,
                    layoutY: n.additionalInfo?.layoutY
                })),
                connections: appliedConnections,
                metadata: savedMetadata
            };
        });

        if (input.setAsRoot) {
            await this.setRootRuleChain(ruleChainId);
        }

        return {
            ...result,
            isRoot: Boolean(input.setAsRoot)
        };
    }

    async addNodeToRuleChain(
        ruleChainIdOrName: string | undefined,
        nodeName: string,
        componentClassOrName: string,
        configuration?: any,
        componentType?: string,
        options?: {
            debugMode?: boolean;
            layoutX?: number;
            layoutY?: number;
            connectFrom?: { fromNode: string; relation?: string };
        }
    ) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        // 1. Resolve component class
        const components = await this.searchComponents(componentClassOrName, componentType);
        if (components.length === 0) {
            throw new Error(`Component class or name matching "${componentClassOrName}"${componentType ? ` of type ${componentType}` : ""} not found.`);
        }
        const component = components[0];

        return this.withRuleChainLock(ruleChainId, async () => {
            // 2. Fetch current metadata
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            if (!metadata.nodes) metadata.nodes = [];
            if (!metadata.connections) metadata.connections = [];

            // 3. Prevent duplicate node names in the same rule chain
            const duplicate = metadata.nodes.find((n: any) => (n.name ?? "").toLowerCase() === nodeName.toLowerCase());
            if (duplicate) {
                throw new Error(`Node with name "${nodeName}" already exists in this rule chain.`);
            }

            // 4. Determine connection parent index if connectFrom is provided
            let connectFromIndex: number | undefined;
            if (options?.connectFrom && !this.isInputIdentifier(options.connectFrom.fromNode)) {
                connectFromIndex = this.resolveNodeIndex(metadata.nodes, options.connectFrom.fromNode, "Source");
            }

            // 5. Position node cleanly
            const { layoutX, layoutY } = this.computeNodePosition(
                metadata.nodes,
                metadata.connections,
                connectFromIndex,
                options?.layoutX,
                options?.layoutY
            );

            // 6. Prepare configuration
            const mergedConfig = await this.prepareNodeConfiguration(component, configuration);

            const newNode = {
                ruleChainId: {
                    entityType: "RULE_CHAIN",
                    id: ruleChainId
                },
                type: component.clazz,
                name: nodeName,
                debugMode: options?.debugMode ?? false,
                debugSettings: null,
                singletonMode: false,
                queueName: null,
                configurationVersion: component.configurationVersion ?? 1,
                configuration: mergedConfig,
                externalId: null,
                additionalInfo: {
                    description: "",
                    layoutX,
                    layoutY
                }
            };

            metadata.nodes.push(newNode);
            const newNodeIndex = metadata.nodes.length - 1;

            // Default firstNodeIndex to 0 only when adding the first node and none is set
            if ((metadata.firstNodeIndex === null || metadata.firstNodeIndex === undefined) && metadata.nodes.length === 1) {
                metadata.firstNodeIndex = 0;
            }

            // 7. Apply optional connectFrom in the same save
            let connectionCreated: any = null;
            if (options?.connectFrom) {
                connectionCreated = await this.applyConnection(
                    metadata,
                    ruleChainId,
                    options.connectFrom.fromNode,
                    nodeName,
                    options.connectFrom.relation
                );
            }

            // 8. Save updated metadata
            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            const savedNode = (savedMetadata.nodes ?? []).find(
                (n: any) => (n.name ?? "").toLowerCase() === nodeName.toLowerCase()
            ) ?? savedMetadata.nodes?.[newNodeIndex];

            if (!savedNode) {
                throw new Error(`Failed to retrieve node "${nodeName}" after saving rule chain metadata.`);
            }

            return {
                ruleChainId,
                nodeId: savedNode.id?.id,
                nodeName: savedNode.name,
                nodeIndex: newNodeIndex,
                componentClass: savedNode.type,
                validRelations: component.relationTypes ?? [],
                customRelations: Boolean(component.customRelations),
                connectionCreated,
                metadata: savedMetadata
            };
        });
    }

    async connectNodesInRuleChain(
        ruleChainIdOrName: string | undefined,
        fromNodeName: string,
        toNodeName: string,
        relationType?: string
    ) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        return this.withRuleChainLock(ruleChainId, async () => {
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            const applied = await this.applyConnection(
                metadata,
                ruleChainId,
                fromNodeName,
                toNodeName,
                relationType
            );

            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            return {
                ruleChainId,
                ...applied,
                metadata: savedMetadata
            };
        });
    }

    async connectNodesBatch(
        ruleChainIdOrName: string | undefined,
        connections: RuleChainConnectionSpec[]
    ) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        return this.withRuleChainLock(ruleChainId, async () => {
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            const appliedList = [];

            for (const conn of connections) {
                const applied = await this.applyConnection(
                    metadata,
                    ruleChainId,
                    conn.fromNode,
                    conn.toNode,
                    conn.relation
                );
                appliedList.push(applied);
            }

            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            return {
                ruleChainId,
                connectionsApplied: appliedList,
                metadata: savedMetadata
            };
        });
    }

    async disconnectNodesInRuleChain(
        ruleChainIdOrName: string | undefined,
        fromNodeName: string,
        toNodeName: string,
        relationType?: string
    ) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        return this.withRuleChainLock(ruleChainId, async () => {
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            if (!metadata.nodes) metadata.nodes = [];
            if (!metadata.connections) metadata.connections = [];

            if (this.isInputIdentifier(fromNodeName)) {
                const toIndex = this.resolveNodeIndex(metadata.nodes, toNodeName, "Destination");
                if (metadata.firstNodeIndex === toIndex) {
                    metadata.firstNodeIndex = null;
                    const savedMetadata = await this.saveRuleChainMetadata(metadata);
                    return { ruleChainId, removedCount: 1, metadata: savedMetadata };
                }
                return { ruleChainId, removedCount: 0, metadata };
            }

            const fromIndex = this.resolveNodeIndex(metadata.nodes, fromNodeName, "Source");
            const normalizedRelation = relationType ? this.normalizeRelationType(relationType) : undefined;

            let removedCount = 0;

            // Try matching a node inside this rule chain
            let toIndex = -1;
            try {
                toIndex = this.resolveNodeIndex(metadata.nodes, toNodeName, "Destination");
            } catch {
                toIndex = -1;
            }

            if (toIndex !== -1) {
                const before = metadata.connections.length;
                metadata.connections = metadata.connections.filter((c: any) => {
                    const match = c.fromIndex === fromIndex && c.toIndex === toIndex &&
                        (!normalizedRelation || c.type === normalizedRelation);
                    return !match;
                });
                removedCount += before - metadata.connections.length;
            }

            // Also check ruleChainConnections if present
            if (Array.isArray(metadata.ruleChainConnections) && metadata.ruleChainConnections.length > 0) {
                const rcTargetName = toNodeName.replace(/^rulechain:/i, "").trim().toLowerCase();
                let targetRcId: string | null = null;
                try {
                    const rcListRes = await this.listRuleChains(100, 0);
                    const found = (rcListRes.data ?? []).find(
                        (rc: any) =>
                            rc.id?.id?.toLowerCase() === rcTargetName ||
                            (rc.name ?? "").toLowerCase() === rcTargetName
                    );
                    if (found) targetRcId = found.id.id;
                } catch {
                    // ignore
                }

                if (targetRcId) {
                    const beforeRc = metadata.ruleChainConnections.length;
                    metadata.ruleChainConnections = metadata.ruleChainConnections.filter((rc: any) => {
                        const match = rc.fromIndex === fromIndex &&
                            rc.targetRuleChainId?.id === targetRcId &&
                            (!normalizedRelation || rc.type === normalizedRelation);
                        return !match;
                    });
                    removedCount += beforeRc - metadata.ruleChainConnections.length;
                }
            }

            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            return {
                ruleChainId,
                removedCount,
                metadata: savedMetadata
            };
        });
    }

    async setFirstNode(ruleChainIdOrName: string | undefined, nodeIdentifier: string) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        return this.withRuleChainLock(ruleChainId, async () => {
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            if (!metadata.nodes || metadata.nodes.length === 0) {
                throw new Error("Rule chain has no nodes.");
            }
            const nodeIndex = this.resolveNodeIndex(metadata.nodes, nodeIdentifier, "Entry");
            metadata.firstNodeIndex = nodeIndex;
            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            return {
                ruleChainId,
                firstNodeIndex: nodeIndex,
                firstNodeName: metadata.nodes[nodeIndex].name,
                metadata: savedMetadata
            };
        });
    }

    async updateRuleNode(
        ruleChainIdOrName: string | undefined,
        nodeIdentifier: string,
        updates: {
            newName?: string;
            configuration?: Record<string, any>;
            debugMode?: boolean;
            layoutX?: number;
            layoutY?: number;
        }
    ) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        return this.withRuleChainLock(ruleChainId, async () => {
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            if (!metadata.nodes) metadata.nodes = [];

            const idx = this.resolveNodeIndex(metadata.nodes, nodeIdentifier, "Target");
            const node = metadata.nodes[idx];

            if (updates.newName !== undefined) {
                const duplicate = metadata.nodes.find(
                    (n: any, i: number) => i !== idx && (n.name ?? "").toLowerCase() === updates.newName!.toLowerCase()
                );
                if (duplicate) {
                    throw new Error(`Another node named "${updates.newName}" already exists in this rule chain.`);
                }
                node.name = updates.newName;
            }

            if (updates.debugMode !== undefined) {
                node.debugMode = updates.debugMode;
            }

            if (updates.layoutX !== undefined || updates.layoutY !== undefined) {
                node.additionalInfo = {
                    ...(node.additionalInfo ?? {}),
                    ...(updates.layoutX !== undefined ? { layoutX: updates.layoutX } : {}),
                    ...(updates.layoutY !== undefined ? { layoutY: updates.layoutY } : {}),
                };
            }

            if (updates.configuration !== undefined) {
                const merged = {
                    ...(node.configuration ?? {}),
                    ...updates.configuration,
                };
                if (updates.configuration.jsScript !== undefined && updates.configuration.scriptLang === undefined) {
                    merged.scriptLang = "JS";
                } else if (updates.configuration.tbelScript !== undefined && updates.configuration.scriptLang === undefined) {
                    merged.scriptLang = "TBEL";
                }
                node.configuration = merged;
            }

            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            const savedNode = savedMetadata.nodes?.[idx];
            return {
                ruleChainId,
                nodeId: savedNode?.id?.id ?? node.id?.id,
                nodeName: savedNode?.name ?? node.name,
                metadata: savedMetadata
            };
        });
    }

    async deleteRuleNode(ruleChainIdOrName: string | undefined, nodeIdentifier: string) {
        const ruleChainId = await this.resolveRuleChainId(ruleChainIdOrName);

        return this.withRuleChainLock(ruleChainId, async () => {
            const metadata = await this.getRuleChainMetadata(ruleChainId);
            if (!metadata.nodes) metadata.nodes = [];
            if (!metadata.connections) metadata.connections = [];

            const removeIdx = this.resolveNodeIndex(metadata.nodes, nodeIdentifier, "Target");
            const removedNode = metadata.nodes[removeIdx];

            // Remove node
            metadata.nodes.splice(removeIdx, 1);

            // Re-index firstNodeIndex
            if (metadata.firstNodeIndex === removeIdx) {
                metadata.firstNodeIndex = null;
            } else if (typeof metadata.firstNodeIndex === "number" && metadata.firstNodeIndex > removeIdx) {
                metadata.firstNodeIndex -= 1;
            }

            // Re-index node connections
            metadata.connections = metadata.connections
                .filter((c: any) => c.fromIndex !== removeIdx && c.toIndex !== removeIdx)
                .map((c: any) => ({
                    ...c,
                    fromIndex: c.fromIndex > removeIdx ? c.fromIndex - 1 : c.fromIndex,
                    toIndex: c.toIndex > removeIdx ? c.toIndex - 1 : c.toIndex,
                }));

            // Re-index ruleChainConnections
            if (Array.isArray(metadata.ruleChainConnections)) {
                metadata.ruleChainConnections = metadata.ruleChainConnections
                    .filter((rc: any) => rc.fromIndex !== removeIdx)
                    .map((rc: any) => ({
                        ...rc,
                        fromIndex: rc.fromIndex > removeIdx ? rc.fromIndex - 1 : rc.fromIndex,
                    }));
            }

            const savedMetadata = await this.saveRuleChainMetadata(metadata);
            return {
                ruleChainId,
                deletedNodeName: removedNode.name,
                deletedNodeId: removedNode.id?.id,
                metadata: savedMetadata
            };
        });
    }

    async listNotificationTargets(pageSize: number = 10, page: number = 0) {
        const response = await axios.get(
            `${TB_URL}/api/notification/targets?pageSize=${pageSize}&page=${page}`,
            { headers: headers() }
        );
        return response.data;
    }

    async listNotificationTemplates(pageSize: number = 10, page: number = 0) {
        const response = await axios.get(
            `${TB_URL}/api/notification/templates?pageSize=${pageSize}&page=${page}`,
            { headers: headers() }
        );
        return response.data;
    }

    // ── Resolution Helpers ────────────────────────────────────────────────────

    async resolveRuleChainId(ruleChainIdentifier?: string): Promise<string> {
        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (ruleChainIdentifier && UUID_REGEX.test(ruleChainIdentifier)) {
            return ruleChainIdentifier;
        }

        const res = await this.listRuleChains(100, 0);
        const list = res.data ?? [];

        if (!ruleChainIdentifier) {
            if (list.length === 0) {
                throw new Error("No rule chains found. Please create one first.");
            }
            // Sort by createdTime descending to get the most recent one
            const sorted = [...list].sort((a: any, b: any) => (b.createdTime ?? 0) - (a.createdTime ?? 0));
            return sorted[0].id.id;
        }

        const exactMatch = list.find((rc: any) => rc.name.toLowerCase() === ruleChainIdentifier.toLowerCase());
        if (exactMatch) {
            return exactMatch.id.id;
        }

        const fuzzyMatch = list.find((rc: any) => rc.name.toLowerCase().includes(ruleChainIdentifier.toLowerCase()));
        if (fuzzyMatch) {
            return fuzzyMatch.id.id;
        }

        throw new Error(`Could not find rule chain with name or ID matching "${ruleChainIdentifier}".`);
    }
}
