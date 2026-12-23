import { ExecutionContext } from "@nitrostack/core";
export declare class ThingsBoardTools {
    createDevice(input: {
        deviceName: string;
        deviceType: string;
        label?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        device: any;
    } | {
        success: boolean;
        message: any;
        device?: undefined;
    }>;
    listDevices(input: {
        pageSize?: number;
        page?: number;
        textSearch?: string;
        type?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: any;
        totalElements: any;
        devices: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        totalElements?: undefined;
        devices?: undefined;
    }>;
    getDevice(input: {
        device: string;
        includeCredentials?: boolean;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        device: any;
        credentials: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        device?: undefined;
        credentials?: undefined;
    }>;
    sendDeviceTelemetry(input: {
        device: string;
        telemetry: Record<string, any>;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        deviceId: any;
        telemetry: Record<string, any>;
    } | {
        success: boolean;
        message: any;
        deviceId?: undefined;
        telemetry?: undefined;
    }>;
    getDeviceTelemetry(input: {
        device: string;
        keys?: string[];
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        deviceId: any;
        telemetry: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        deviceId?: undefined;
        telemetry?: undefined;
    }>;
    saveAlarm(input: {
        originatorId: string;
        originatorType: string;
        type: string;
        severity: string;
        propagate?: boolean;
        details?: Record<string, any>;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        alarm: any;
    } | {
        success: boolean;
        message: any;
        alarm?: undefined;
    }>;
    deleteAlarm(input: {
        alarmId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        result: any;
    } | {
        success: boolean;
        message: any;
        result?: undefined;
    }>;
    ackAlarm(input: {
        alarmId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        result: any;
    } | {
        success: boolean;
        message: any;
        result?: undefined;
    }>;
    clearAlarm(input: {
        alarmId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        result: any;
    } | {
        success: boolean;
        message: any;
        result?: undefined;
    }>;
    getAlarmInfoById(input: {
        alarmId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        alarm: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        alarm?: undefined;
    }>;
    getAlarms(input: {
        entityType: string;
        entityId: string;
        pageSize: number;
        page: number;
        searchStatus?: string;
        status?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        alarms: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        alarms?: undefined;
    }>;
    getAllAlarms(input: {
        pageSize: number;
        page: number;
        searchStatus?: string;
        status?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        alarms: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        alarms?: undefined;
    }>;
    getHighestAlarmSeverity(input: {
        entityType: string;
        entityId: string;
        searchStatus?: string;
        status?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        severity: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        severity?: undefined;
    }>;
    getAlarmTypes(input: {
        pageSize: number;
        page: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        types: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        types?: undefined;
    }>;
    listDeviceProfiles(input: {
        pageSize?: number;
        page?: number;
        textSearch?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: any;
        profiles: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        profiles?: undefined;
    }>;
    getDeviceProfile(input: {
        profileId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        profile: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        profile?: undefined;
    }>;
    assignRuleChainToDeviceProfile(input: {
        profileId: string;
        ruleChainId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        profileId: any;
        defaultRuleChainId: any;
    } | {
        success: boolean;
        message: any;
        profileId?: undefined;
        defaultRuleChainId?: undefined;
    }>;
    addAlarmRuleToProfile(input: {
        profileId: string;
        alarmType: string;
        severity: string;
        conditionKey: string;
        conditionValueType: string;
        conditionOperation: string;
        conditionThreshold: any;
        propagate?: boolean;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        rule: any;
    } | {
        success: boolean;
        message: any;
        rule?: undefined;
    }>;
    createUser(input: {
        email: string;
        authority: string;
        firstName?: string;
        lastName?: string;
        customerId?: string;
        homeDashboardId?: string;
        sendActivationMail: boolean;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        user: any;
        activationLink: any;
    } | {
        success: boolean;
        message: any;
        user?: undefined;
        activationLink?: undefined;
    }>;
    getUser(input: {
        userId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        user: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        user?: undefined;
    }>;
    deleteUser(input: {
        userId: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        result: any;
    } | {
        success: boolean;
        message: any;
        result?: undefined;
    }>;
    getTenantUsers(input: {
        pageSize: number;
        page: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        users: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        users?: undefined;
    }>;
    createEmulator(input: {
        deviceName: string;
        emulatorType?: string;
        scenario?: string;
        telemetryRateSeconds?: number;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        emulator: {
            device: any;
            emulatorType: string;
            scenario: string;
            telemetryRateSeconds: number;
            status: string;
        };
        dashboard: any;
        widget: {
            dashboardId: any;
            widgetId: string;
            widgetKind: "timeseries_chart" | "value_card" | "gauge" | "alarm_table";
            telemetryKeys: string[];
            title: string;
        };
        status?: undefined;
        message?: undefined;
    } | {
        success: boolean;
        status: any;
        message: any;
        emulator?: undefined;
        dashboard?: undefined;
        widget?: undefined;
    }>;
    createAsset(input: {
        assetName: string;
        assetType: string;
        label?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        asset: any;
    } | {
        success: boolean;
        message: any;
        asset?: undefined;
    }>;
    deleteAsset(input: {
        assetName: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        result: {
            deletedAssetId: any;
            status: number;
        };
    } | {
        success: boolean;
        message: any;
        result?: undefined;
    }>;
    deleteDevice(input: {
        deviceName: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        status: string;
        message: any;
    }>;
    createCustomer(input: {
        title: string;
        email?: string;
        phone?: string;
        address?: string;
        city?: string;
        country?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        customer: any;
    } | {
        success: boolean;
        message: any;
        customer?: undefined;
    }>;
    deleteCustomer(input: {
        customerTitle: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        status: string;
        message: any;
    }>;
    createEntityGroup(input: {
        name: string;
        type: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
        entityGroup: any;
    } | {
        success: boolean;
        message: any;
        entityGroup?: undefined;
    }>;
    deleteEntityGroup(input: {
        groupName: string;
        groupType: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        status: string;
        message: any;
    }>;
    addEntitiesToGroup(input: {
        groupName: string;
        entityType: string;
        entityNames: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        status: string;
        message: any;
    }>;
    removeEntitiesFromGroup(input: {
        groupName: string;
        entityType: string;
        entityNames: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        status: string;
        message: any;
    }>;
    listAssets(input: {
        pageSize?: number;
        page?: number;
        textSearch?: string;
        type?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: any;
        assets: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        assets?: undefined;
    }>;
    listCustomers(input: {
        pageSize?: number;
        page?: number;
        textSearch?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: any;
        customers: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        customers?: undefined;
    }>;
    createEntityRelation(input: {
        fromType: string;
        fromId: string;
        toType: string;
        toId: string;
        relationType?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: any;
    }>;
    getEntityRelations(input: {
        entityType: string;
        entityId: string;
        direction?: "FROM" | "TO";
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        count: any;
        relations: any;
        message?: undefined;
    } | {
        success: boolean;
        message: any;
        count?: undefined;
        relations?: undefined;
    }>;
    deleteEntityRelation(input: {
        fromType: string;
        fromId: string;
        toType: string;
        toId: string;
        relationType?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: any;
    }>;
    configureCredentials(input: {
        tbUrl?: string;
        tbApiKey?: string;
        geminiApiKey?: string;
    }, ctx: ExecutionContext): Promise<{
        success: boolean;
        message: string;
    }>;
    checkThingsBoardStatus(input: {}, ctx: ExecutionContext): Promise<{
        thingsboardConfigured: boolean;
        geminiConfigured: boolean;
        tbUrl: string | null;
        message: string;
    } | {
        thingsboardConfigured: boolean;
        geminiConfigured: boolean;
        message: any;
        tbUrl?: undefined;
    }>;
}
//# sourceMappingURL=thingsboard.tools.d.ts.map