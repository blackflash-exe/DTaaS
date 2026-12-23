declare const WIDGET_TYPES: {
    readonly timeseries_chart: {
        readonly bundleAlias: "charts";
        readonly typeAlias: "basic_timeseries";
    };
    readonly value_card: {
        readonly bundleAlias: "cards";
        readonly typeAlias: "simple_card";
    };
    readonly gauge: {
        readonly bundleAlias: "analog_gauges";
        readonly typeAlias: "radial_gauge";
    };
    readonly alarm_table: {
        readonly bundleAlias: "alarm_widgets";
        readonly typeAlias: "alarms_table";
    };
};
type WidgetKind = keyof typeof WIDGET_TYPES;
export declare class DashboardService {
    private static locks;
    private withDashboardLock;
    createDashboard(title: string): Promise<any>;
    getDashboard(dashboardIdOrName?: string): Promise<any>;
    resolveDashboardId(dashboardIdentifier?: string): Promise<string>;
    resolveWidgetId(dashboardId: string, widgetIdentifier: string): Promise<string>;
    listDashboards(pageSize?: number, page?: number): Promise<any>;
    deleteDashboard(dashboardIdOrName?: string): Promise<void>;
    addSmartWidget(dashboardId: string | undefined, deviceId: string, widgetTitle?: string, telemetryKeysInput?: string[], widgetTypeOverride?: WidgetKind): Promise<{
        dashboardId: any;
        widgetId: string;
        widgetKind: "timeseries_chart" | "value_card" | "gauge" | "alarm_table";
        telemetryKeys: string[];
        title: string;
    }>;
    deleteWidget(dashboardIdOrName: string | undefined, widgetIdOrTitle: string): Promise<void>;
    updateWidgetLayout(dashboardIdOrName: string | undefined, widgetIdOrTitle: string, layout: {
        sizeX?: number;
        sizeY?: number;
        row?: number;
        col?: number;
    }): Promise<void>;
}
export {};
//# sourceMappingURL=dashboard.service.d.ts.map