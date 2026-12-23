import { ExecutionContext } from "@nitrostack/core";
export declare class DigitalTwinTools {
    createDigitalTwin(input: {
        prompt: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        specification: {
            alarms: {
                type: string;
                severity: "CRITICAL" | "MAJOR" | "MINOR" | "WARNING" | "INDETERMINATE";
                condition?: any;
            }[];
            users: {
                email: string;
                authority: "TENANT_ADMIN" | "CUSTOMER_USER";
                firstName?: string | undefined;
                lastName?: string | undefined;
            }[];
            dashboards: {
                name: string;
            }[];
            twinName: string;
            twinType: string;
            devices: {
                type: string;
                count: number;
                label?: string | undefined;
                namePrefix?: string | undefined;
            }[];
            ruleChains: {
                name: string;
                debugMode?: boolean | undefined;
                connections?: {
                    fromNode: string;
                    toNode: string;
                    relation?: string | undefined;
                }[] | undefined;
                nodes?: {
                    name: string;
                    component: string;
                    debugMode?: boolean | undefined;
                    componentType?: string | undefined;
                    configuration?: Record<string, any> | undefined;
                }[] | undefined;
                firstNode?: string | undefined;
                setAsRoot?: boolean | undefined;
            }[];
            customers: {
                title: string;
                email?: string | undefined;
                phone?: string | undefined;
                address?: string | undefined;
                city?: string | undefined;
                country?: string | undefined;
            }[];
            emulators: {
                deviceName: string;
                emulatorType: string;
                scenario: string;
                telemetryRateSeconds: number;
            }[];
        };
        graph: import("../../agents/twin-graph.js").TwinGraph;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        specification?: undefined;
        graph?: undefined;
    }>;
    planDigitalTwin(input: {
        prompt: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        specification: {
            alarms: {
                type: string;
                severity: "CRITICAL" | "MAJOR" | "MINOR" | "WARNING" | "INDETERMINATE";
                condition?: any;
            }[];
            users: {
                email: string;
                authority: "TENANT_ADMIN" | "CUSTOMER_USER";
                firstName?: string | undefined;
                lastName?: string | undefined;
            }[];
            dashboards: {
                name: string;
            }[];
            twinName: string;
            twinType: string;
            devices: {
                type: string;
                count: number;
                label?: string | undefined;
                namePrefix?: string | undefined;
            }[];
            ruleChains: {
                name: string;
                debugMode?: boolean | undefined;
                connections?: {
                    fromNode: string;
                    toNode: string;
                    relation?: string | undefined;
                }[] | undefined;
                nodes?: {
                    name: string;
                    component: string;
                    debugMode?: boolean | undefined;
                    componentType?: string | undefined;
                    configuration?: Record<string, any> | undefined;
                }[] | undefined;
                firstNode?: string | undefined;
                setAsRoot?: boolean | undefined;
            }[];
            customers: {
                title: string;
                email?: string | undefined;
                phone?: string | undefined;
                address?: string | undefined;
                city?: string | undefined;
                country?: string | undefined;
            }[];
            emulators: {
                deviceName: string;
                emulatorType: string;
                scenario: string;
                telemetryRateSeconds: number;
            }[];
        };
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        specification?: undefined;
    }>;
    buildDigitalTwinFromSpec(input: {
        specification: any;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        graph: import("../../agents/twin-graph.js").TwinGraph;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        graph?: undefined;
    }>;
}
//# sourceMappingURL=digital-twin.tools.d.ts.map