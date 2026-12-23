import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { EngineerService } from "./engineer.service.js";
import { ThingsBoardConfig } from "../../modules/thingsboard/tb-config.js";

describe("EngineerService & ThingsBoardConfig", () => {
    describe("ThingsBoardConfig.save", () => {
        const configPath = path.resolve("scratch/thingsboard_config.json");
        let originalContent: string | null = null;

        beforeEach(() => {
            originalContent = fs.existsSync(configPath) ? fs.readFileSync(configPath, "utf8") : null;
        });

        afterEach(() => {
            if (originalContent !== null) {
                fs.writeFileSync(configPath, originalContent, "utf8");
            } else if (fs.existsSync(configPath)) {
                fs.unlinkSync(configPath);
            }
        });

        it("preserves existing tbUrl and tbApiKey when saving only geminiApiKey", () => {
            ThingsBoardConfig.save({
                tbUrl: "https://example.thingsboard.cloud",
                tbApiKey: "tb_test_key"
            });
            ThingsBoardConfig.save({
                tbUrl: undefined,
                tbApiKey: undefined,
                geminiApiKey: "gemini_test_key"
            });

            const saved = ThingsBoardConfig.get();
            expect(saved.tbUrl).toBe("https://example.thingsboard.cloud");
            expect(saved.tbApiKey).toBe("tb_test_key");
            expect(saved.geminiApiKey).toBe("gemini_test_key");
        });
    });

    describe("EngineerService.build", () => {
        it("populates rule chain nodes, creates valid alarm rule, passes customerId to CUSTOMER_USER, and builds exact widget-device edges", async () => {
            let deviceCounter = 0;
            let dashboardCounter = 0;
            let widgetCounter = 0;

            const mockTb = {
                createDevice: vi.fn(async (name: string, type: string) => ({
                    id: { id: `dev-${++deviceCounter}` },
                    name,
                    type,
                    deviceProfileId: { id: "profile-default" }
                })),
                createCustomer: vi.fn(async (title: string) => ({
                    id: { id: "cust-1" },
                    title
                })),
                saveUser: vi.fn(async (payload: any) => ({
                    id: { id: `user-${payload.email}` },
                    ...payload
                })),
                createStandaloneAlarmRule: vi.fn(async (payload: any) => ({
                    id: { id: "alarm-rule-1" },
                    ...payload
                })),
                createEmulatorDevice: vi.fn(async (deviceName: string) => ({
                    device: { id: { id: "emu-dev-1" }, name: deviceName }
                }))
            };

            const mockDashboard = {
                createDashboard: vi.fn(async (title: string) => ({
                    id: { id: `dash-${++dashboardCounter}` },
                    title
                })),
                addSmartWidget: vi.fn(async (dashboardId: string, deviceId: string, title: string) => ({
                    dashboardId,
                    widgetId: `widget-${++widgetCounter}`,
                    widgetKind: "value_card",
                    telemetryKeys: ["temperature"],
                    title
                }))
            };

            const mockRuleChain = {
                createRuleChain: vi.fn(async (name: string) => ({
                    id: { id: "rc-1" },
                    name
                })),
                getRuleChainMetadata: vi.fn(async () => ({
                    ruleChainId: { id: "rc-1" },
                    nodes: [],
                    connections: []
                })),
                buildRuleChain: vi.fn(async (input: any) => ({
                    ruleChainId: "rc-1",
                    ruleChainName: input.name,
                    nodes: input.nodes,
                    connections: input.connections ?? []
                }))
            };

            const engineer = new EngineerService(mockTb as any, mockDashboard as any, mockRuleChain as any);

            const graph = await engineer.build({
                twinName: "Smart Factory",
                twinType: "Smart Factory",
                devices: [{ type: "Sensor", count: 2 }],
                dashboards: [{ name: "Overview" }, { name: "Energy" }],
                ruleChains: [{ name: "Factory Chain" }],
                alarms: [{ type: "High Temperature", severity: "CRITICAL" }],
                customers: [{ title: "Acme Corp" }],
                users: [
                    { email: "admin@acme.com", authority: "TENANT_ADMIN" },
                    { email: "op@acme.com", authority: "CUSTOMER_USER" }
                ],
                emulators: [{ deviceName: "Sensor 1", emulatorType: "smart-home-energy-hub", scenario: "Typical Day", telemetryRateSeconds: 5 }]
            });

            // Rule chain built atomically with starter nodes + alarm branch
            expect(mockRuleChain.buildRuleChain).toHaveBeenCalledTimes(1);
            expect(mockRuleChain.buildRuleChain).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: "Factory Chain",
                    firstNode: "Message Type Switch",
                    nodes: expect.arrayContaining([
                        expect.objectContaining({ name: "Message Type Switch" }),
                        expect.objectContaining({ name: "Save Timeseries" }),
                        expect.objectContaining({ name: "High Temperature Filter" }),
                        expect.objectContaining({ name: "Create High Temperature" })
                    ])
                })
            );

            // Alarm rule has valid DEVICE_PROFILE entityId and createRules
            expect(mockTb.createStandaloneAlarmRule).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: "High Temperature",
                    alarmType: "High Temperature",
                    entityId: { id: "profile-default", entityType: "DEVICE_PROFILE" },
                    configuration: expect.objectContaining({
                        createRules: expect.objectContaining({ CRITICAL: expect.any(Object) })
                    })
                })
            );

            // CUSTOMER_USER received customerId
            expect(mockTb.saveUser).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: "op@acme.com",
                    customerId: { id: "cust-1", entityType: "CUSTOMER" }
                }),
                false
            );

            // 2 dashboards * 2 devices = 4 widgets, each with exact 'contains' and 'uses' edges
            const containsEdges = graph.edges.filter(e => e.relation === "contains");
            const usesEdges = graph.edges.filter(e => e.relation === "uses");
            expect(containsEdges).toHaveLength(4);
            expect(usesEdges).toHaveLength(4);
            expect(usesEdges).toContainEqual({ from: "widget-3", to: "dev-1", relation: "uses" });
            expect(usesEdges).toContainEqual({ from: "widget-4", to: "dev-2", relation: "uses" });

            // Customer owns only CUSTOMER_USER, not TENANT_ADMIN
            const ownsEdges = graph.edges.filter(e => e.relation === "owns");
            expect(ownsEdges).toEqual([{ from: "cust-1", to: "user-op@acme.com", relation: "owns" }]);
        });
    });
});
