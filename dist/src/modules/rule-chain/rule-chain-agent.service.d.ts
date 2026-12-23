import { BuildRuleChainInput, RuleChainService } from "./rule-chain.service.js";
export declare class RuleChainAgentService {
    private readonly ruleChainService;
    constructor(ruleChainService?: RuleChainService);
    designRuleChain(requirement: string, options?: {
        name?: string;
        debugMode?: boolean;
    }): Promise<BuildRuleChainInput>;
    private callGemini;
}
//# sourceMappingURL=rule-chain-agent.service.d.ts.map