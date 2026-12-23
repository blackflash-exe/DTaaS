import { ToolDecorator as Tool, ExecutionContext, z } from "@nitrostack/core";
import { ThingsBoardService } from "./thingsboard.service.js";
import { DashboardService } from "../dashboard/dashboard.service.js";
import { ThingsBoardConfig } from "./tb-config.js";

const dashboardService = new DashboardService();
const service = new ThingsBoardService();

export class ThingsBoardTools {

    // --- Device Tools ---
    @Tool({
        name: "create_device",
        description: "Create any device in ThingsBoard Cloud (or return an existing device with the same name)",
        inputSchema: z.object({
            deviceName: z.string().describe("Name of the device"),
            deviceType: z.string().describe("Device type (Smart Light, Smart Plug, Smart Meter, CCTV, etc.)"),
            label: z.string().optional().describe("Optional label")
        })
    })
    async createDevice(
        input: { deviceName: string; deviceType: string; label?: string; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Creating ${input.deviceType}: ${input.deviceName}`);
        try {
            const device = await service.createDevice(input.deviceName, input.deviceType, input.label);
            return { success: true, message: `${input.deviceType} created successfully.`, device };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "list_devices",
        description: "List devices in ThingsBoard with paging and optional search/type filter.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(20).describe("Number of devices per page"),
            page: z.number().optional().default(0).describe("Page index (0-based)"),
            textSearch: z.string().optional().describe("Optional name search filter"),
            type: z.string().optional().describe("Optional device type/profile filter")
        })
    })
    async listDevices(
        input: { pageSize?: number; page?: number; textSearch?: string; type?: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Listing devices (page ${input.page ?? 0})`);
        try {
            const res = await service.listDevices(input.pageSize ?? 20, input.page ?? 0, input.textSearch, input.type);
            const devices = (res.data ?? []).map((d: any) => ({
                id: d.id?.id,
                name: d.name,
                type: d.type,
                label: d.label,
                deviceProfileId: d.deviceProfileId?.id,
                customerId: d.customerId?.id,
                createdTime: d.createdTime
            }));
            return {
                success: true,
                count: devices.length,
                totalElements: res.totalElements ?? devices.length,
                devices
            };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_device",
        description: "Get a ThingsBoard device by UUID or name, optionally including its credentials/access token.",
        inputSchema: z.object({
            device: z.string().describe("Device UUID or exact device name"),
            includeCredentials: z.boolean().optional().default(false).describe("Include device access token/credentials")
        })
    })
    async getDevice(
        input: { device: string; includeCredentials?: boolean },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching device: ${input.device}`);
        try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.device);
            const device = isUuid
                ? await service.getDeviceById(input.device)
                : await service.getDeviceByName(input.device);
            if (!device || !device.id?.id) {
                return { success: false, message: `Device "${input.device}" not found.` };
            }
            let credentials = undefined;
            if (input.includeCredentials) {
                credentials = await service.getDeviceCredentials(device.id.id);
            }
            return { success: true, device, credentials };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "send_device_telemetry",
        description: "Push live timeseries telemetry values to a ThingsBoard device (by device UUID or name).",
        inputSchema: z.object({
            device: z.string().describe("Device UUID or exact device name"),
            telemetry: z.record(z.any()).describe("Key-value telemetry map (e.g. { temperature: 25.4, status: 'ok' })")
        })
    })
    async sendDeviceTelemetry(
        input: { device: string; telemetry: Record<string, any> },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Sending telemetry to device: ${input.device}`);
        try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.device);
            const deviceId = isUuid
                ? input.device
                : (await service.getDeviceByName(input.device))?.id?.id;
            if (!deviceId) {
                return { success: false, message: `Device "${input.device}" not found.` };
            }
            await service.sendDeviceTelemetry(deviceId, input.telemetry);
            return { success: true, message: `Telemetry sent to device ${deviceId}.`, deviceId, telemetry: input.telemetry };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_device_telemetry",
        description: "Fetch the latest timeseries telemetry values for a ThingsBoard device (by UUID or name).",
        inputSchema: z.object({
            device: z.string().describe("Device UUID or exact device name"),
            keys: z.array(z.string()).optional().describe("Optional list of telemetry keys (fetches all keys if omitted)")
        })
    })
    async getDeviceTelemetry(
        input: { device: string; keys?: string[] },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching latest telemetry for device: ${input.device}`);
        try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.device);
            const deviceId = isUuid
                ? input.device
                : (await service.getDeviceByName(input.device))?.id?.id;
            if (!deviceId) {
                return { success: false, message: `Device "${input.device}" not found.` };
            }
            const telemetry = await service.getDeviceLatestTelemetry(deviceId, input.keys);
            return { success: true, deviceId, telemetry };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    // --- Alarm Tools ---
    @Tool({
        name: "save_alarm",
        description: "Create or update an alarm. Deduplicated by originator + type.",
        inputSchema: z.object({
            originatorId: z.string().describe("The UUID of the originator entity"),
            originatorType: z.enum(["DEVICE", "ASSET"]).describe("The type of the originator"),
            type: z.string().describe("Alarm type/name (e.g., 'High Temperature')"),
            severity: z.enum(["CRITICAL", "MAJOR", "MINOR", "WARNING", "INDETERMINATE"]).describe("Urgency of the alarm"),
            propagate: z.boolean().optional().describe("Whether to propagate alarm to related entities"),
            details: z.record(z.any()).optional().describe("Optional JSON context details")
        })
    })
    async saveAlarm(
        input: { originatorId: string; originatorType: string; type: string; severity: string; propagate?: boolean; details?: Record<string, any>; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Saving alarm: ${input.type} for ${input.originatorType} ${input.originatorId}`);
        try {
            const alarmData = {
                originator: { id: input.originatorId, entityType: input.originatorType },
                type: input.type,
                severity: input.severity,
                propagate: input.propagate ?? false,
                details: input.details ?? {}
            };
            const alarm = await service.saveAlarm(alarmData);
            return { success: true, message: "Alarm saved successfully", alarm };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "delete_alarm",
        description: "Permanently delete an alarm by its id.",
        inputSchema: z.object({
            alarmId: z.string().describe("The UUID of the alarm")
        })
    })
    async deleteAlarm(input: { alarmId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Deleting alarm: ${input.alarmId}`);
        try {
            const result = await service.deleteAlarm(input.alarmId);
            return { success: true, message: "Alarm deleted successfully", result };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "ack_alarm",
        description: "Acknowledge an alarm. Sets 'ack_ts' and triggers ALARM_ACK event.",
        inputSchema: z.object({
            alarmId: z.string().describe("The UUID of the alarm")
        })
    })
    async ackAlarm(input: { alarmId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Acknowledging alarm: ${input.alarmId}`);
        try {
            const result = await service.ackAlarm(input.alarmId);
            return { success: true, message: "Alarm acknowledged successfully", result };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "clear_alarm",
        description: "Clear an alarm. Sets 'clear_ts' and triggers ALARM_CLEAR event.",
        inputSchema: z.object({
            alarmId: z.string().describe("The UUID of the alarm")
        })
    })
    async clearAlarm(input: { alarmId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Clearing alarm: ${input.alarmId}`);
        try {
            const result = await service.clearAlarm(input.alarmId);
            return { success: true, message: "Alarm cleared successfully", result };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_alarm_info_by_id",
        description: "Get alarm details by id, including originator name.",
        inputSchema: z.object({
            alarmId: z.string().describe("The UUID of the alarm")
        })
    })
    async getAlarmInfoById(input: { alarmId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Fetching alarm info for: ${input.alarmId}`);
        try {
            const alarm = await service.getAlarmInfoById(input.alarmId);
            return { success: true, alarm };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_alarms",
        description: "Get a paginated list of alarms for a specific entity.",
        inputSchema: z.object({
            entityType: z.enum(["DEVICE", "ASSET"]).describe("Type of the entity"),
            entityId: z.string().describe("UUID of the entity"),
            pageSize: z.number().default(10).describe("Number of alarms per page"),
            page: z.number().default(0).describe("Page number"),
            searchStatus: z.enum(["ANY", "ACTIVE", "CLEARED", "ACK", "UNACK"]).optional(),
            status: z.enum(["ACTIVE_UNACK", "ACTIVE_ACK", "CLEARED_UNACK", "CLEARED_ACK"]).optional()
        })
    })
    async getAlarms(
        input: { entityType: string; entityId: string; pageSize: number; page: number; searchStatus?: string; status?: string; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching alarms for ${input.entityType} ${input.entityId}`);
        try {
            const params: any = { pageSize: input.pageSize, page: input.page };
            if (input.searchStatus) params.searchStatus = input.searchStatus;
            if (input.status) params.status = input.status;
            
            const alarms = await service.getAlarms(input.entityType, input.entityId, params);
            return { success: true, alarms };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_all_alarms",
        description: "Get all alarms visible to the current user.",
        inputSchema: z.object({
            pageSize: z.number().default(10).describe("Number of alarms per page"),
            page: z.number().default(0).describe("Page number"),
            searchStatus: z.enum(["ANY", "ACTIVE", "CLEARED", "ACK", "UNACK"]).optional(),
            status: z.enum(["ACTIVE_UNACK", "ACTIVE_ACK", "CLEARED_UNACK", "CLEARED_ACK"]).optional()
        })
    })
    async getAllAlarms(
        input: { pageSize: number; page: number; searchStatus?: string; status?: string; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching all alarms, page: ${input.page}`);
        try {
            const params: any = { pageSize: input.pageSize, page: input.page };
            if (input.searchStatus) params.searchStatus = input.searchStatus;
            if (input.status) params.status = input.status;
            
            const alarms = await service.getAllAlarms(params);
            return { success: true, alarms };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_highest_alarm_severity",
        description: "Get the highest active alarm severity for an entity.",
        inputSchema: z.object({
            entityType: z.enum(["DEVICE", "ASSET"]).describe("Type of the entity"),
            entityId: z.string().describe("UUID of the entity"),
            searchStatus: z.enum(["ANY", "ACTIVE", "CLEARED", "ACK", "UNACK"]).optional(),
            status: z.enum(["ACTIVE_UNACK", "ACTIVE_ACK", "CLEARED_UNACK", "CLEARED_ACK"]).optional()
        })
    })
    async getHighestAlarmSeverity(
        input: { entityType: string; entityId: string; searchStatus?: string; status?: string; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching highest alarm severity for ${input.entityType} ${input.entityId}`);
        try {
            const params: any = {};
            if (input.searchStatus) params.searchStatus = input.searchStatus;
            if (input.status) params.status = input.status;
            
            const severity = await service.getHighestAlarmSeverity(input.entityType, input.entityId, params);
            return { success: true, severity };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_alarm_types",
        description: "List unique alarm type names visible to the current user.",
        inputSchema: z.object({
            pageSize: z.number().default(10).describe("Number of alarms per page"),
            page: z.number().default(0).describe("Page number")
        })
    })
    async getAlarmTypes(
        input: { pageSize: number; page: number; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching alarm types`);
        try {
            const types = await service.getAlarmTypes({ pageSize: input.pageSize, page: input.page });
            return { success: true, types };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    // --- Device Profile & Alarm Rules Tools ---
    @Tool({
        name: "list_device_profiles",
        description: "List ThingsBoard Device Profiles with paging and optional search filter.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(20).describe("Number of profiles per page"),
            page: z.number().optional().default(0).describe("Page index (0-based)"),
            textSearch: z.string().optional().describe("Optional profile name search")
        })
    })
    async listDeviceProfiles(
        input: { pageSize?: number; page?: number; textSearch?: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Listing device profiles (page ${input.page ?? 0})`);
        try {
            const res = await service.listDeviceProfiles(input.pageSize ?? 20, input.page ?? 0, input.textSearch);
            const profiles = (res.data ?? []).map((p: any) => ({
                id: p.id?.id,
                name: p.name,
                type: p.type,
                default: Boolean(p.default),
                defaultRuleChainId: p.defaultRuleChainId?.id
            }));
            return { success: true, count: profiles.length, profiles };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_device_profile",
        description: "Fetch a Device Profile by UUID or name to view its configuration, defaultRuleChainId, and Alarm Rules.",
        inputSchema: z.object({
            profileId: z.string().describe("The UUID or name of the device profile")
        })
    })
    async getDeviceProfile(input: { profileId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Fetching Device Profile: ${input.profileId}`);
        try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.profileId);
            let profile: any;
            if (isUuid) {
                profile = await service.getDeviceProfileById(input.profileId);
            } else {
                const res = await service.getDeviceProfileByName(input.profileId);
                profile = (res.data ?? []).find((p: any) => p.name.toLowerCase() === input.profileId.toLowerCase()) ?? res.data?.[0];
                if (!profile) {
                    return { success: false, message: `Device profile "${input.profileId}" not found.` };
                }
            }
            return { success: true, profile };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "assign_rule_chain_to_device_profile",
        description: "Assign a default Rule Chain to a Device Profile so all devices using that profile route messages through that rule chain.",
        inputSchema: z.object({
            profileId: z.string().describe("UUID or name of the device profile"),
            ruleChainId: z.string().describe("UUID of the rule chain to assign")
        })
    })
    async assignRuleChainToDeviceProfile(
        input: { profileId: string; ruleChainId: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Assigning rule chain ${input.ruleChainId} to device profile ${input.profileId}`);
        try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.profileId);
            let profile: any;
            if (isUuid) {
                profile = await service.getDeviceProfileById(input.profileId);
            } else {
                const res = await service.getDeviceProfileByName(input.profileId);
                profile = (res.data ?? []).find((p: any) => p.name.toLowerCase() === input.profileId.toLowerCase()) ?? res.data?.[0];
            }
            if (!profile) {
                return { success: false, message: `Device profile "${input.profileId}" not found.` };
            }
            profile.defaultRuleChainId = {
                entityType: "RULE_CHAIN",
                id: input.ruleChainId
            };
            const updated = await service.saveDeviceProfile(profile);
            return {
                success: true,
                message: `Assigned rule chain ${input.ruleChainId} to device profile "${updated.name}".`,
                profileId: updated.id?.id,
                defaultRuleChainId: updated.defaultRuleChainId?.id
            };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "add_alarm_rule_to_profile",
        description: "Creates an active Alarm Rule entity for a Device Profile (by UUID or name).",
        inputSchema: z.object({
            profileId: z.string().describe("The UUID or name of the device profile to update"),
            alarmType: z.string().describe("The name of the alarm (e.g., 'Motion Detected')"),
            severity: z.enum(["CRITICAL", "MAJOR", "MINOR", "WARNING", "INDETERMINATE"]).describe("Alarm severity"),
            conditionKey: z.string().describe("The telemetry key to monitor (e.g., 'motion')"),
            conditionValueType: z.enum(["NUMERIC", "STRING", "BOOLEAN"]).describe("Type of the telemetry value"),
            conditionOperation: z.enum(["EQUAL", "NOT_EQUAL", "GREATER", "LESS", "GREATER_OR_EQUAL", "LESS_OR_EQUAL"]),
            conditionThreshold: z.any().describe("The threshold value that triggers the alarm"),
            propagate: z.boolean().optional().default(false).describe("Whether to propagate alarm to related entities")
        })
    })
    async addAlarmRuleToProfile(
        input: { 
            profileId: string; 
            alarmType: string; 
            severity: string; 
            conditionKey: string;
            conditionValueType: string;
            conditionOperation: string;
            conditionThreshold: any;
            propagate?: boolean;
        },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Creating standalone Alarm Rule '${input.alarmType}' for Profile: ${input.profileId}`);
        try {
            let resolvedProfileId = input.profileId;
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.profileId);
            if (!isUuid) {
                const res = await service.getDeviceProfileByName(input.profileId);
                const matched = (res.data ?? []).find((p: any) => p.name.toLowerCase() === input.profileId.toLowerCase()) ?? res.data?.[0];
                if (!matched?.id?.id) {
                    return { success: false, message: `Device profile "${input.profileId}" not found.` };
                }
                resolvedProfileId = matched.id.id;
            }

            const newAlarmRule = {
                name: input.alarmType,
                alarmType: input.alarmType,
                entityId: {
                    id: resolvedProfileId,
                    entityType: "DEVICE_PROFILE"
                },
                configuration: {
                    createRules: {
                        [input.severity]: {
                            condition: {
                                condition: [
                                    {
                                        key: { type: "TIME_SERIES", key: input.conditionKey },
                                        valueType: input.conditionValueType,
                                        value: null,
                                        predicate: {
                                            type: `${input.conditionValueType}_FILTER`,
                                            operation: input.conditionOperation,
                                            value: {
                                                defaultValue: input.conditionThreshold,
                                                dynamicValue: null
                                            }
                                        }
                                    }
                                ],
                                spec: { type: "SIMPLE" }
                            },
                            schedule: null,
                            alarmDetails: null
                        }
                    },
                    clearRule: null,
                    propagate: input.propagate ?? false,
                    propagateToOwner: false,
                    propagateToTenant: false,
                    propagateRelationTypes: null
                }
            };

            const createdRule = await service.createStandaloneAlarmRule(newAlarmRule);
            return { success: true, message: "Alarm rule created successfully.", rule: createdRule };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    // --- User Management Tools ---
    @Tool({
        name: "create_user",
        description: "Creates a new user (Tenant Admin or Customer User) in ThingsBoard with optional custom home dashboard.",
        inputSchema: z.object({
            email: z.string().email().describe("The email address of the user"),
            authority: z.enum(["TENANT_ADMIN", "CUSTOMER_USER"]).describe("The role of the user"),
            firstName: z.string().optional().describe("User's first name"),
            lastName: z.string().optional().describe("User's last name"),
            customerId: z.string().optional().describe("Required ONLY if authority is CUSTOMER_USER"),
            homeDashboardId: z.string().optional().describe("Optional UUID of a dashboard to set as user's Home screen"),
            sendActivationMail: z.boolean().default(false).describe("Whether ThingsBoard should email the user directly")
        })
    })
    async createUser(
        input: { 
            email: string; 
            authority: string; 
            firstName?: string; 
            lastName?: string; 
            customerId?: string; 
            homeDashboardId?: string;
            sendActivationMail: boolean; 
        },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Creating user: ${input.email} (${input.authority})`);
        try {
            const userData: any = {
                email: input.email,
                authority: input.authority,
                firstName: input.firstName,
                lastName: input.lastName,
                additionalInfo: {}
            };

            if (input.homeDashboardId) {
                userData.additionalInfo.homeDashboardId = input.homeDashboardId;
                userData.additionalInfo.homeDashboardHideToolbar = false;
            }

            if (input.authority === "CUSTOMER_USER") {
                if (!input.customerId) {
                    throw new Error("customerId is required when authority is set to CUSTOMER_USER");
                }
                userData.customerId = { id: input.customerId, entityType: "CUSTOMER" };
            }

            const user = await service.saveUser(userData, input.sendActivationMail);
            
            let activationLink = null;
            if (!input.sendActivationMail && user && user.id && user.id.id) {
                activationLink = await service.getActivationLink(user.id.id);
            }

            return { 
                success: true, 
                message: "User created successfully", 
                user,
                activationLink
            };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_user",
        description: "Fetches user details by their UUID.",
        inputSchema: z.object({
            userId: z.string().describe("The UUID of the user")
        })
    })
    async getUser(input: { userId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Fetching user: ${input.userId}`);
        try {
            const user = await service.getUserById(input.userId);
            return { success: true, user };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "delete_user",
        description: "Deletes a user by their UUID.",
        inputSchema: z.object({
            userId: z.string().describe("The UUID of the user")
        })
    })
    async deleteUser(input: { userId: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Deleting user: ${input.userId}`);
        try {
            const result = await service.deleteUser(input.userId);
            return { success: true, message: "User deleted successfully", result };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_tenant_users",
        description: "Gets a paginated list of all users under the current tenant.",
        inputSchema: z.object({
            pageSize: z.number().default(10).describe("Number of users per page"),
            page: z.number().default(0).describe("Page number")
        })
    })
    async getTenantUsers(input: { pageSize: number; page: number; }, ctx: ExecutionContext) {
        ctx.logger.info(`Fetching tenant users (page ${input.page})`);
        try {
            const users = await service.getTenantUsers({ pageSize: input.pageSize, page: input.page });
            return { success: true, users };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
    name: "create_emulator",
    description: "Creates an emulator device and automatically provisions a dashboard.",
    inputSchema: z.object({
        deviceName: z.string(),
        emulatorType: z.string().default("smart-home-energy-hub"),
        scenario: z.string().default("Typical Day"),
        telemetryRateSeconds: z.number().default(5)
    })
})
async createEmulator(
    input: {
        deviceName: string;
        emulatorType?: string;
        scenario?: string;
        telemetryRateSeconds?: number;
    },
    ctx: ExecutionContext
) {
    try {

        // Create emulator device
        const emulator = await service.createEmulatorDevice(
            input.deviceName,
            input.emulatorType ?? "smart-home-energy-hub",
            input.scenario ?? "Typical Day",
            input.telemetryRateSeconds ?? 5
        );

        const deviceId = emulator.device.id.id;

        // Create dashboard
        const dashboard = await dashboardService.createDashboard(
            `${input.deviceName} Dashboard`
        );

        // Add widget
        const widget = await dashboardService.addSmartWidget(
            dashboard.id.id,
            deviceId,
            input.deviceName
        );

        return {
            success: true,
            emulator,
            dashboard,
            widget
        };

    } catch (e: any) {

        return {
            success: false,
            status: e.response?.status,
            message: e.response?.data ?? e.message
        };
    }
}
    // ---------- ASSET TOOLS ----------

    @Tool({
        name: "create_asset",
        description: "Create any asset in ThingsBoard Cloud (Building, Floor, Zone, etc.)",
        inputSchema: z.object({
            assetName: z.string().describe("Name of the asset"),
            assetType: z.string().describe("Asset type (Building, Floor, Room, Zone, etc.)"),
            label: z.string().optional().describe("Optional label")
        })
    })
    async createAsset(
        input: { assetName: string; assetType: string; label?: string; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Creating asset ${input.assetType}: ${input.assetName}`);

        try {
            const asset = await service.createAsset(
                input.assetName,
                input.assetType,
                input.label
            );

            return {
                success: true,
                message: `${input.assetType} "${input.assetName}" created successfully.`,
                asset
            };
        } catch (e: any) {
            return {
                success: false,
                message: e.response?.data ?? e.message
            };
        }
    }

    @Tool({
        name: "delete_asset",
        description: "Delete an asset in ThingsBoard Cloud by name",
        inputSchema: z.object({
            assetName: z.string().describe("Name of the asset to delete")
        })
    })
    async deleteAsset(
        input: { assetName: string; },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Deleting asset: ${input.assetName}`);

        try {
            const result = await service.deleteAsset(input.assetName);

            return {
                success: true,
                message: `Asset "${input.assetName}" deleted successfully.`,
                result
            };
        } catch (e: any) {
            return {
                success: false,
                message: e.response?.data ?? e.message
            };
        }
    }
    // --- Device Tools ---
    @Tool({
        name: "delete_device",
        description: "Delete an existing device by its name from ThingsBoard Cloud",
        inputSchema: z.object({
            deviceName: z.string().describe("The name of the device to delete")
        })
    })
    async deleteDevice(input: { deviceName: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Attempting to delete device named: ${input.deviceName}`);
        try {
            const device = await service.getDeviceByName(input.deviceName);
            if (!device || !device.id || !device.id.id) {
                return { success: false, status: "ERROR", message: `Device with name '${input.deviceName}' not found.` };
            }
            await service.deleteDevice(device.id.id);
            return { success: true, status: "OK", message: `Device '${input.deviceName}' deleted successfully.` };
        } catch (e: any) {
            return { success: false, status: "ERROR", message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    // --- Customer Tools ---

    @Tool({
        name: "create_customer",
        description: "Create a new customer in ThingsBoard Cloud",
        inputSchema: z.object({
            title: z.string().describe("Title or business name of the customer"),
            email: z.string().email().optional().describe("Customer email address"),
            phone: z.string().optional().describe("Customer phone number"),
            address: z.string().optional().describe("Customer street address"),
            city: z.string().optional().describe("Customer city"),
            country: z.string().optional().describe("Customer country")
        })
    })
    async createCustomer(input: { title: string; email?: string; phone?: string; address?: string; city?: string; country?: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Creating customer: ${input.title}`);
        try {
            const customer = await service.createCustomer(input.title, input.email, input.phone, input.address, input.city, input.country);
            return { success: true, message: `Customer '${input.title}' created successfully.`, customer };
        } catch (e: any) {
            return { success: false, message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "delete_customer",
        description: "Delete an existing customer by its title from ThingsBoard Cloud",
        inputSchema: z.object({
            customerTitle: z.string().describe("The title of the customer to delete")
        })
    })
    async deleteCustomer(input: { customerTitle: string; }, ctx: ExecutionContext) {
        ctx.logger.info(`Attempting to delete customer: ${input.customerTitle}`);
        try {
            const customer = await service.getCustomerByTitle(input.customerTitle);
            if (!customer || !customer.id || !customer.id.id) {
                return { success: false, status: "ERROR", message: `Customer with title '${input.customerTitle}' not found.` };
            }
            await service.deleteCustomer(customer.id.id);
            return { success: true, status: "OK", message: `Customer '${input.customerTitle}' deleted successfully.` };
        } catch (e: any) {
            return { success: false, status: "ERROR", message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    // --- Entity Group Tools ---

    @Tool({
        name: "create_entity_group",
        description: "Create a new entity group in ThingsBoard Cloud",
        inputSchema: z.object({
            name: z.string().describe("Name of the entity group (e.g., 'Water meters')"),
            type: z.string().describe("Type of the entity group (e.g., 'DEVICE', 'ASSET', 'CUSTOMER')")
        })
    })
    async createEntityGroup(input: { name: string; type: string; }, ctx: ExecutionContext) {
        const sanitizedType = input.type.toUpperCase();
        ctx.logger.info(`Creating Entity Group: ${input.name} of type ${sanitizedType}`);
        try {
            const entityGroup = await service.createEntityGroup(input.name, sanitizedType);
            return { success: true, message: `Entity Group '${input.name}' created successfully.`, entityGroup };
        } catch (e: any) {
            return { success: false, message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "delete_entity_group",
        description: "Delete an existing entity group by its name from ThingsBoard Cloud",
        inputSchema: z.object({
            groupName: z.string().describe("The name of the entity group to delete"),
            groupType: z.string().describe("The type of the entity group (e.g., 'DEVICE', 'ASSET')")
        })
    })
    async deleteEntityGroup(input: { groupName: string; groupType: string; }, ctx: ExecutionContext) {
        const sanitizedType = input.groupType.toUpperCase();
        ctx.logger.info(`Attempting to delete Entity Group: ${input.groupName} of type ${sanitizedType}`);
        try {
            // Fetch all groups of this type and filter by name to get the UUID
            const groups = await service.getEntityGroupsByType(sanitizedType);
            const group = groups.find((g: any) => g.name === input.groupName);
            
            if (!group || !group.id || !group.id.id) {
                return { success: false, status: "ERROR", message: `Entity Group with name '${input.groupName}' of type '${sanitizedType}' not found.` };
            }
            
            await service.deleteEntityGroup(group.id.id);
            return { success: true, status: "OK", message: `Entity Group '${input.groupName}' deleted successfully.` };
        } catch (e: any) {
            return { success: false, status: "ERROR", message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "add_entities_to_group",
        description: "Add one or more entities to an entity group using their names",
        inputSchema: z.object({
            groupName: z.string().describe("The name of the target entity group"),
            entityType: z.string().describe("Type of the entities and group (e.g., 'DEVICE', 'CUSTOMER')"),
            entityNames: z.string().describe("Comma-separated list of entity names to add")
        })
    })
    async addEntitiesToGroup(input: { groupName: string; entityType: string; entityNames: string; }, ctx: ExecutionContext) {
        const sanitizedType = input.entityType.toUpperCase();
        ctx.logger.info(`Adding entities to group '${input.groupName}' of type ${sanitizedType}`);
        try {
            // 1. Get Group UUID by Name
            const groups = await service.getEntityGroupsByType(sanitizedType);
            const group = groups.find((g: any) => g.name === input.groupName);
            if (!group) throw new Error(`Entity Group '${input.groupName}' not found.`);
            const groupId = group.id.id;

            // 2. Map Entity Names to UUIDs
            const namesArray = input.entityNames.split(',').map(n => n.trim()).filter(n => n);
            const entityIds: string[] = [];

            for (const name of namesArray) {
                if (sanitizedType === 'DEVICE') {
                    const d = await service.getDeviceByName(name);
                    if (d && d.id?.id) entityIds.push(d.id.id);
                } else if (sanitizedType === 'CUSTOMER') {
                    const c = await service.getCustomerByTitle(name);
                    if (c && c.id?.id) entityIds.push(c.id.id);
                } else if (sanitizedType === 'ASSET') {
                    const a = await service.getAssetByName(name);
                    if (a && a.id?.id) entityIds.push(a.id.id);
                } else {
                    throw new Error(`Resolving names for entity type '${sanitizedType}' is currently not supported in this tool.`);
                }
            }

            if (entityIds.length === 0) {
                return { success: false, status: "ERROR", message: "No valid entity IDs could be resolved from the provided names." };
            }

            // 3. Execute Add Operation
            await service.addEntitiesToGroup(groupId, entityIds);
            return { success: true, status: "OK", message: `Successfully added ${entityIds.length} entities to group '${input.groupName}'.` };
        } catch (e: any) {
            return { success: false, status: "ERROR", message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "remove_entities_from_group",
        description: "Remove one or more entities from an entity group using their names",
        inputSchema: z.object({
            groupName: z.string().describe("The name of the target entity group"),
            entityType: z.string().describe("Type of the entities and group (e.g., 'DEVICE', 'CUSTOMER')"),
            entityNames: z.string().describe("Comma-separated list of entity names to remove")
        })
    })
    async removeEntitiesFromGroup(input: { groupName: string; entityType: string; entityNames: string; }, ctx: ExecutionContext) {
        const sanitizedType = input.entityType.toUpperCase();
        ctx.logger.info(`Removing entities from group '${input.groupName}'`);
        try {
            // 1. Get Group UUID by Name
            const groups = await service.getEntityGroupsByType(sanitizedType);
            const group = groups.find((g: any) => g.name === input.groupName);
            if (!group) throw new Error(`Entity Group '${input.groupName}' not found.`);
            const groupId = group.id.id;

            // 2. Map Entity Names to UUIDs
            const namesArray = input.entityNames.split(',').map(n => n.trim()).filter(n => n);
            const entityIds: string[] = [];

            for (const name of namesArray) {
                if (sanitizedType === 'DEVICE') {
                    const d = await service.getDeviceByName(name);
                    if (d && d.id?.id) entityIds.push(d.id.id);
                } else if (sanitizedType === 'CUSTOMER') {
                    const c = await service.getCustomerByTitle(name);
                    if (c && c.id?.id) entityIds.push(c.id.id);
                } else if (sanitizedType === 'ASSET') {
                    const a = await service.getAssetByName(name);
                    if (a && a.id?.id) entityIds.push(a.id.id);
                }
            }

            if (entityIds.length === 0) {
                return { success: false, status: "ERROR", message: "No valid entity IDs could be resolved from the provided names." };
            }

            // 3. Execute Remove Operation
            await service.removeEntitiesFromGroup(groupId, entityIds);
            return { success: true, status: "OK", message: `Successfully removed ${entityIds.length} entities from group '${input.groupName}'.` };
        } catch (e: any) {
            return { success: false, status: "ERROR", message: e.response?.data?.message ?? e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "list_assets",
        description: "List ThingsBoard assets with paging and optional search/type filter.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(20).describe("Number of assets per page"),
            page: z.number().optional().default(0).describe("Page index (0-based)"),
            textSearch: z.string().optional().describe("Optional name search filter"),
            type: z.string().optional().describe("Optional asset type filter")
        })
    })
    async listAssets(
        input: { pageSize?: number; page?: number; textSearch?: string; type?: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Listing assets (page ${input.page ?? 0})`);
        try {
            const res = await service.listAssets(input.pageSize ?? 20, input.page ?? 0, input.textSearch, input.type);
            const assets = (res.data ?? []).map((a: any) => ({
                id: a.id?.id,
                name: a.name,
                type: a.type,
                label: a.label,
                createdTime: a.createdTime
            }));
            return { success: true, count: assets.length, assets };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "list_customers",
        description: "List ThingsBoard customers with paging and optional search filter.",
        inputSchema: z.object({
            pageSize: z.number().optional().default(20).describe("Number of customers per page"),
            page: z.number().optional().default(0).describe("Page index (0-based)"),
            textSearch: z.string().optional().describe("Optional title search filter")
        })
    })
    async listCustomers(
        input: { pageSize?: number; page?: number; textSearch?: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Listing customers (page ${input.page ?? 0})`);
        try {
            const res = await service.listCustomers(input.pageSize ?? 20, input.page ?? 0, input.textSearch);
            const customers = (res.data ?? []).map((c: any) => ({
                id: c.id?.id,
                title: c.title,
                email: c.email,
                city: c.city,
                country: c.country
            }));
            return { success: true, count: customers.length, customers };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "create_entity_relation",
        description: "Create a ThingsBoard entity relation connecting two entities (e.g. Asset -> Device, Asset -> Asset, Customer -> Device) via 'Contains' or 'Manages'.",
        inputSchema: z.object({
            fromType: z.enum(["DEVICE", "ASSET", "CUSTOMER", "DASHBOARD", "RULE_CHAIN", "USER"]).describe("Source entity type"),
            fromId: z.string().describe("Source entity UUID"),
            toType: z.enum(["DEVICE", "ASSET", "CUSTOMER", "DASHBOARD", "RULE_CHAIN", "USER"]).describe("Destination entity type"),
            toId: z.string().describe("Destination entity UUID"),
            relationType: z.string().optional().default("Contains").describe("Relation type (default: 'Contains')")
        })
    })
    async createEntityRelation(
        input: { fromType: string; fromId: string; toType: string; toId: string; relationType?: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Creating relation ${input.fromType}:${input.fromId} -[${input.relationType ?? "Contains"}]-> ${input.toType}:${input.toId}`);
        try {
            await service.saveRelation(input.fromType, input.fromId, input.toType, input.toId, input.relationType ?? "Contains");
            return {
                success: true,
                message: `Relation "${input.relationType ?? "Contains"}" created between ${input.fromType} ${input.fromId} and ${input.toType} ${input.toId}.`
            };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "get_entity_relations",
        description: "Get all outgoing or incoming ThingsBoard relations for an entity.",
        inputSchema: z.object({
            entityType: z.enum(["DEVICE", "ASSET", "CUSTOMER", "DASHBOARD", "RULE_CHAIN", "USER"]).describe("Entity type"),
            entityId: z.string().describe("Entity UUID"),
            direction: z.enum(["FROM", "TO"]).optional().default("FROM").describe("'FROM' for outgoing relations, 'TO' for incoming relations")
        })
    })
    async getEntityRelations(
        input: { entityType: string; entityId: string; direction?: "FROM" | "TO" },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Fetching ${input.direction ?? "FROM"} relations for ${input.entityType} ${input.entityId}`);
        try {
            const relations = input.direction === "TO"
                ? await service.getRelationsTo(input.entityType, input.entityId)
                : await service.getRelationsFrom(input.entityType, input.entityId);
            return { success: true, count: (relations ?? []).length, relations };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "delete_entity_relation",
        description: "Delete a ThingsBoard relation between two entities.",
        inputSchema: z.object({
            fromType: z.enum(["DEVICE", "ASSET", "CUSTOMER", "DASHBOARD", "RULE_CHAIN", "USER"]).describe("Source entity type"),
            fromId: z.string().describe("Source entity UUID"),
            toType: z.enum(["DEVICE", "ASSET", "CUSTOMER", "DASHBOARD", "RULE_CHAIN", "USER"]).describe("Destination entity type"),
            toId: z.string().describe("Destination entity UUID"),
            relationType: z.string().optional().default("Contains").describe("Relation type (default: 'Contains')")
        })
    })
    async deleteEntityRelation(
        input: { fromType: string; fromId: string; toType: string; toId: string; relationType?: string },
        ctx: ExecutionContext
    ) {
        ctx.logger.info(`Deleting relation ${input.fromType}:${input.fromId} -[${input.relationType ?? "Contains"}]-> ${input.toType}:${input.toId}`);
        try {
            await service.deleteRelation(input.fromType, input.fromId, input.toType, input.toId, input.relationType ?? "Contains");
            return { success: true, message: "Relation deleted successfully." };
        } catch (e: any) {
            return { success: false, message: e.response?.data ?? e.message };
        }
    }

    @Tool({
        name: "configure_credentials",
        description: "Configure your custom ThingsBoard connection URL, ThingsBoard API Key, and Google Gemini API Key dynamically.",
        inputSchema: z.object({
            tbUrl: z.string().optional().describe("Optional ThingsBoard URL (e.g. 'https://thingsboard.cloud' or local host)"),
            tbApiKey: z.string().optional().describe("Optional ThingsBoard API Key / Device Access Token"),
            geminiApiKey: z.string().optional().describe("Optional Google Gemini API Key")
        })
    })
    async configureCredentials(input: { tbUrl?: string; tbApiKey?: string; geminiApiKey?: string; }, ctx: ExecutionContext) {
        ctx.logger.info("Configuring user connection credentials dynamically");
        try {
            ThingsBoardConfig.save({
                tbUrl: input.tbUrl,
                tbApiKey: input.tbApiKey,
                geminiApiKey: input.geminiApiKey
            });
            return { 
                success: true, 
                message: "Credentials successfully updated. You can now check status using 'check_thingsboard_status' or create digital twins." 
            };
        } catch (e: any) {
            return { success: false, message: `Failed to save configuration: ${e.message}` };
        }
    }

    @Tool({
        name: "check_thingsboard_status",
        description: "Check if the ThingsBoard connection and Gemini API are currently configured.",
        inputSchema: z.object({})
    })
    async checkThingsBoardStatus(input: {}, ctx: ExecutionContext) {
        ctx.logger.info("Checking ThingsBoard and Gemini configuration status");
        try {
            const hasTb = ThingsBoardConfig.hasConfig();
            const hasGemini = ThingsBoardConfig.hasGeminiConfig();
            return {
                thingsboardConfigured: hasTb,
                geminiConfigured: hasGemini,
                tbUrl: hasTb ? ThingsBoardConfig.getUrl() : null,
                message: `ThingsBoard: ${hasTb ? "Configured" : "NOT Configured"}. Gemini: ${hasGemini ? "Configured" : "NOT Configured"}.`
            };
        } catch (e: any) {
            return { thingsboardConfigured: false, geminiConfigured: false, message: e.message };
        }
    }
}