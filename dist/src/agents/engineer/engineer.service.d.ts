import { ThingsBoardService } from "../../modules/thingsboard/thingsboard.service.js";
import { DashboardService } from "../../modules/dashboard/dashboard.service.js";
import { RuleChainService } from "../../modules/rule-chain/rule-chain.service.js";
import { TwinSpecification } from "../planner/planner.schema.js";
import { TwinGraph } from "../twin-graph.js";
export declare class EngineerService {
    private readonly tb;
    private readonly dashboard;
    private readonly ruleChain;
    constructor(tb?: ThingsBoardService, dashboard?: DashboardService, ruleChain?: RuleChainService);
    build(spec: TwinSpecification): Promise<TwinGraph>;
    private validateSpecification;
    private createDevices;
    private createCustomers;
    private createRuleChains;
    private createDashboards;
    private createWidgets;
    private createUsers;
    private createAlarms;
    private createEmulators;
    private generateEdges;
}
//# sourceMappingURL=engineer.service.d.ts.map