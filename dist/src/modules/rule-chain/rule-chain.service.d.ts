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
export declare class RuleChainService {
    private static locks;
    private static componentCache;
    private static readonly COMPONENT_CACHE_TTL_MS;
    private withRuleChainLock;
    createRuleChain(name: string, root?: boolean, debugMode?: boolean): Promise<any>;
    getRuleChain(ruleChainIdOrName?: string): Promise<any>;
    listRuleChains(pageSize?: number, page?: number): Promise<any>;
    deleteRuleChain(ruleChainIdOrName: string): Promise<void>;
    setRootRuleChain(ruleChainIdOrName: string): Promise<any>;
    getRuleChainMetadata(ruleChainIdOrName?: string): Promise<any>;
    saveRuleChainMetadata(metadata: any): Promise<any>;
    private fetchAllComponents;
    private extractConfigFields;
    getRuleNodeCatalog(category?: string): Promise<{
        category: string;
        components: any[];
        availableCategories?: undefined;
        catalog?: undefined;
    } | {
        availableCategories: string[];
        catalog: Record<string, any[]>;
        category?: undefined;
        components?: undefined;
    }>;
    getAllComponentsDetailed(): Promise<{
        name: any;
        clazz: any;
        type: any;
        description: any;
        details: any;
        inEnabled: any;
        outEnabled: any;
        relationTypes: any;
        customRelations: boolean;
        defaultConfiguration: any;
        configFields: Record<string, {
            type: string;
            defaultValue: any;
        }>;
        configurationVersion: any;
    }[]>;
    getRuleNodeDetails(componentClassOrName: string, componentType?: string): Promise<any>;
    searchComponents(query: string, type?: string, includeDescriptor?: boolean): Promise<any[]>;
    private getComponentInfoByClazz;
    private normalizeRelationType;
    private isInputIdentifier;
    private resolveNodeIndex;
    private prepareNodeConfiguration;
    private computeNodePosition;
    private applyConnection;
    private applyTopologicalLayout;
    buildRuleChain(input: BuildRuleChainInput): Promise<{
        isRoot: boolean;
        ruleChainId: any;
        ruleChainName: any;
        firstNodeIndex: any;
        firstNodeName: any;
        nodes: any;
        connections: any[];
        metadata: any;
    }>;
    addNodeToRuleChain(ruleChainIdOrName: string | undefined, nodeName: string, componentClassOrName: string, configuration?: any, componentType?: string, options?: {
        debugMode?: boolean;
        layoutX?: number;
        layoutY?: number;
        connectFrom?: {
            fromNode: string;
            relation?: string;
        };
    }): Promise<{
        ruleChainId: string;
        nodeId: any;
        nodeName: any;
        nodeIndex: number;
        componentClass: any;
        validRelations: any;
        customRelations: boolean;
        connectionCreated: any;
        metadata: any;
    }>;
    connectNodesInRuleChain(ruleChainIdOrName: string | undefined, fromNodeName: string, toNodeName: string, relationType?: string): Promise<{
        metadata: any;
        kind: "input" | "node" | "ruleChain";
        fromNode: string;
        toNode: string;
        relationType: string;
        fromIndex?: number;
        toIndex?: number;
        targetRuleChainId?: string;
        ruleChainId: string;
    }>;
    connectNodesBatch(ruleChainIdOrName: string | undefined, connections: RuleChainConnectionSpec[]): Promise<{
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
        metadata: any;
    }>;
    disconnectNodesInRuleChain(ruleChainIdOrName: string | undefined, fromNodeName: string, toNodeName: string, relationType?: string): Promise<{
        ruleChainId: string;
        removedCount: number;
        metadata: any;
    }>;
    setFirstNode(ruleChainIdOrName: string | undefined, nodeIdentifier: string): Promise<{
        ruleChainId: string;
        firstNodeIndex: number;
        firstNodeName: any;
        metadata: any;
    }>;
    updateRuleNode(ruleChainIdOrName: string | undefined, nodeIdentifier: string, updates: {
        newName?: string;
        configuration?: Record<string, any>;
        debugMode?: boolean;
        layoutX?: number;
        layoutY?: number;
    }): Promise<{
        ruleChainId: string;
        nodeId: any;
        nodeName: any;
        metadata: any;
    }>;
    deleteRuleNode(ruleChainIdOrName: string | undefined, nodeIdentifier: string): Promise<{
        ruleChainId: string;
        deletedNodeName: any;
        deletedNodeId: any;
        metadata: any;
    }>;
    listNotificationTargets(pageSize?: number, page?: number): Promise<any>;
    listNotificationTemplates(pageSize?: number, page?: number): Promise<any>;
    resolveRuleChainId(ruleChainIdentifier?: string): Promise<string>;
}
//# sourceMappingURL=rule-chain.service.d.ts.map