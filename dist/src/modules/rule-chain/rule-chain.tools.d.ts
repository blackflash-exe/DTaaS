import { ExecutionContext } from "@nitrostack/core";
export declare class RuleChainTools {
    createRuleChain(input: {
        name: string;
        debugMode?: boolean;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: any;
        ruleChain: any;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        ruleChain?: undefined;
    }>;
    listRuleChains(input: {
        pageSize?: number;
        page?: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: any;
        totalElements: any;
        ruleChains: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        totalElements?: undefined;
        ruleChains?: undefined;
    }>;
    deleteRuleChain(input: {
        ruleChain?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: any;
    }>;
    setRootRuleChain(input: {
        ruleChain: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: any;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
    }>;
    getRuleNodeCatalog(input: {
        category?: string;
    }, ctx: ExecutionContext): Promise<{
        category: string;
        components: any[];
        availableCategories?: undefined;
        catalog?: undefined;
        success: boolean;
        message?: undefined;
    } | {
        availableCategories: string[];
        catalog: Record<string, any[]>;
        category?: undefined;
        components?: undefined;
        success: boolean;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
    }>;
    searchComponents(input: {
        query: string;
        category?: string;
        includeDescriptor?: boolean;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: number;
        components: any[];
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        components?: undefined;
    }>;
    getRuleNodeDetails(input: {
        component: string;
        category?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        component: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        component?: undefined;
    }>;
    buildRuleChain(input: {
        name: string;
        debugMode?: boolean;
        setAsRoot?: boolean;
        replaceExisting?: boolean;
        firstNode?: string;
        nodes: Array<{
            name: string;
            component: string;
            componentType?: string;
            configuration?: Record<string, any>;
            debugMode?: boolean;
            layoutX?: number;
            layoutY?: number;
        }>;
        connections?: Array<{
            fromNode: string;
            toNode: string;
            relation?: string;
        }>;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: any;
        ruleChainName: any;
        isRoot: boolean;
        firstNodeIndex: any;
        firstNodeName: any;
        nodes: any;
        connections: any[];
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        ruleChainName?: undefined;
        isRoot?: undefined;
        firstNodeIndex?: undefined;
        firstNodeName?: undefined;
        nodes?: undefined;
        connections?: undefined;
    }>;
    generateRuleChain(input: {
        requirement: string;
        name?: string;
        debugMode?: boolean;
        setAsRoot?: boolean;
        dryRun?: boolean;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        dryRun: boolean;
        message: string;
        blueprint: import("./rule-chain.service.js").BuildRuleChainInput;
        ruleChainId?: undefined;
        ruleChainName?: undefined;
        isRoot?: undefined;
        firstNodeName?: undefined;
        nodes?: undefined;
        connections?: undefined;
    } | {
        success: boolean;
        message: string;
        blueprint: import("./rule-chain.service.js").BuildRuleChainInput;
        ruleChainId: any;
        ruleChainName: any;
        isRoot: boolean;
        firstNodeName: any;
        nodes: any;
        connections: any[];
        dryRun?: undefined;
    } | {
        success: boolean;
        message: any;
        dryRun?: undefined;
        blueprint?: undefined;
        ruleChainId?: undefined;
        ruleChainName?: undefined;
        isRoot?: undefined;
        firstNodeName?: undefined;
        nodes?: undefined;
        connections?: undefined;
    }>;
    getRuleChainMetadata(input: {
        ruleChain?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        ruleChainId: any;
        firstNodeIndex: any;
        firstNodeName: any;
        nodes: any;
        connections: any[];
        ruleChainConnections: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        firstNodeIndex?: undefined;
        firstNodeName?: undefined;
        nodes?: undefined;
        connections?: undefined;
        ruleChainConnections?: undefined;
    }>;
    addNodeToRuleChain(input: {
        ruleChain?: string;
        nodeName: string;
        component: string;
        componentType?: string;
        configuration?: any;
        debugMode?: boolean;
        layoutX?: number;
        layoutY?: number;
        connectFrom?: {
            fromNode: string;
            relation?: string;
        };
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        nodeId: any;
        nodeIndex: number;
        componentClass: any;
        validRelations: any;
        customRelations: boolean;
        connectionCreated: any;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        nodeId?: undefined;
        nodeIndex?: undefined;
        componentClass?: undefined;
        validRelations?: undefined;
        customRelations?: undefined;
        connectionCreated?: undefined;
    }>;
    connectRuleNodes(input: {
        ruleChain?: string;
        fromNode: string;
        toNode: string;
        relation?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        kind: "input" | "node" | "ruleChain";
        fromNode: string;
        toNode: string;
        relationType: string;
        fromIndex: number | undefined;
        toIndex: number | undefined;
        targetRuleChainId: string | undefined;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        kind?: undefined;
        fromNode?: undefined;
        toNode?: undefined;
        relationType?: undefined;
        fromIndex?: undefined;
        toIndex?: undefined;
        targetRuleChainId?: undefined;
    }>;
    connectRuleNodesBatch(input: {
        ruleChain?: string;
        connections: Array<{
            fromNode: string;
            toNode: string;
            relation?: string;
        }>;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        connectionsApplied: {
            kind: "input" | "node" | "ruleChain";
            fromNode: string;
            toNode: string;
            relationType: string;
            fromIndex?: number;
            toIndex?: number;
            targetRuleChainId?: string;
        }[];
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        connectionsApplied?: undefined;
    }>;
    disconnectRuleNodes(input: {
        ruleChain?: string;
        fromNode: string;
        toNode: string;
        relation?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        removedCount: number;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        removedCount?: undefined;
    }>;
    setRuleChainFirstNode(input: {
        ruleChain?: string;
        node: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        firstNodeIndex: number;
        firstNodeName: any;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        firstNodeIndex?: undefined;
        firstNodeName?: undefined;
    }>;
    updateRuleNode(input: {
        ruleChain?: string;
        node: string;
        newName?: string;
        configuration?: Record<string, any>;
        debugMode?: boolean;
        layoutX?: number;
        layoutY?: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        nodeId: any;
        nodeName: any;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        nodeId?: undefined;
        nodeName?: undefined;
    }>;
    deleteRuleNode(input: {
        ruleChain?: string;
        node: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        ruleChainId: string;
        deletedNodeId: any;
        deletedNodeName: any;
    } | {
        success: boolean;
        message: any;
        ruleChainId?: undefined;
        deletedNodeId?: undefined;
        deletedNodeName?: undefined;
    }>;
    listNotificationTargets(input: {
        pageSize?: number;
        page?: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        targets: any;
        rawResult: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        targets?: undefined;
        rawResult?: undefined;
    }>;
    listNotificationTemplates(input: {
        pageSize?: number;
        page?: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        templates: any;
        rawResult: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        templates?: undefined;
        rawResult?: undefined;
    }>;
}
//# sourceMappingURL=rule-chain.tools.d.ts.map