import axios from "axios";
import * as dotenv from "dotenv";
import { ThingsBoardConfig } from "./tb-config.js";

dotenv.config();

export class ThingsBoardService {
    private get TB_URL(): string {
        if (!ThingsBoardConfig.hasConfig()) {
            throw new Error("ThingsBoard connection is not configured. Ask the user in the chat for their ThingsBoard URL and API Key (or Tenant Admin JWT token) so you can configure it on their own cloud instance using the 'configure_credentials' tool.");
        }
        return ThingsBoardConfig.getUrl();
    }

    private get headers() {
        if (!ThingsBoardConfig.hasConfig()) {
            throw new Error("ThingsBoard connection is not configured. Ask the user in the chat for their ThingsBoard URL and API Key (or Tenant Admin JWT token) so you can configure it on their own cloud instance using the 'configure_credentials' tool.");
        }
        return {
            "Content-Type": "application/json",
            "X-Authorization": ThingsBoardConfig.getAuthHeaderValue()
        };
    }

// --- Device Operations ---

async createDevice(deviceName: string, deviceType: string, label?: string) {
    try {
        const existing = await this.getDeviceByName(deviceName);
        if (existing) {
            return existing;
        }
    } catch (e) {
        // Ignore errors (e.g. 404 not found) and proceed to create
    }
    const response = await axios.post(
        `${this.TB_URL}/api/device`,
        { name: deviceName, type: deviceType, label: label ?? deviceType },
        { headers: this.headers }
    );
    return response.data;
}

// --- Alarm Methods ---

async saveAlarm(alarmData: any) {
    const response = await axios.post(
        `${this.TB_URL}/api/alarm`,
        alarmData,
        { headers: this.headers }
    );
    return response.data;
}


    async deleteAlarm(alarmId: string) {
        const response = await axios.delete(
            `${this.TB_URL}/api/alarm/${alarmId}`,
            { headers: this.headers }
        );
        return response.data || { status: "OK", id: alarmId };
    }

    async ackAlarm(alarmId: string) {
        const response = await axios.post(
          `${this.TB_URL}/api/alarm/${alarmId}/ack`,
            {},
            { headers: this.headers }
        );
        return response.data || { status: "OK", id: alarmId };
    }


    // ---------- ASSET METHODS ----------

    async createAsset(
        assetName: string,
        assetType: string,
        label?: string
    ) {
        try {
            const existing = await this.getAssetByName(assetName);
            if (existing) {
                return existing;
            }
        } catch {
            // Ignore errors (e.g. 404 not found) and proceed to create
        }
        const response = await axios.post(
            `${this.TB_URL}/api/asset`,
            {
                name: assetName,
                type: assetType,
                label: label ?? assetType
            },
          { headers: this.headers }
        );
        return response.data;
    }
            

    async clearAlarm(alarmId: string) {
        const response = await axios.post(
            `${this.TB_URL}/api/alarm/${alarmId}/clear`,
            {},
            { headers: this.headers }
        );
        return response.data || { status: "OK", id: alarmId };
    }

    async getAlarmInfoById(alarmId: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/alarm/info/${alarmId}`,
          { headers: this.headers }
        );
        return response.data;
    }

    async getDeviceByName(deviceName: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/tenant/devices`,
            { headers: this.headers, params: { deviceName } }
        );
        return response.data;
    }

    async getDeviceById(deviceId: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/device/${deviceId}`,
            { headers: this.headers }
        );
        return response.data;
    }

    async listDevices(pageSize: number = 20, page: number = 0, textSearch?: string, type?: string) {
        const params: any = { pageSize, page };
        if (textSearch) params.textSearch = textSearch;
        if (type) params.type = type;
        const response = await axios.get(
            `${this.TB_URL}/api/tenant/devices`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async getDeviceCredentials(deviceId: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/device/${deviceId}/credentials`,
            { headers: this.headers }
        );
        return response.data;
    }

    async sendDeviceTelemetry(deviceId: string, telemetry: Record<string, any>) {
        const response = await axios.post(
            `${this.TB_URL}/api/plugins/telemetry/DEVICE/${deviceId}/timeseries/ANY`,
            telemetry,
            { headers: this.headers }
        );
        return response.data || { status: "OK" };
    }

    async getDeviceLatestTelemetry(deviceId: string, keys?: string[]) {
        let targetKeys = keys;
        if (!targetKeys || targetKeys.length === 0) {
            const keysRes = await axios.get(
                `${this.TB_URL}/api/plugins/telemetry/DEVICE/${deviceId}/keys/timeseries`,
                { headers: this.headers }
            );
            targetKeys = keysRes.data ?? [];
        }
        if (!targetKeys || targetKeys.length === 0) {
            return {};
        }
        const response = await axios.get(
            `${this.TB_URL}/api/plugins/telemetry/DEVICE/${deviceId}/values/timeseries`,
            { headers: this.headers, params: { keys: targetKeys.join(",") } }
        );
        return response.data;
    }

    async listAssets(pageSize: number = 20, page: number = 0, textSearch?: string, type?: string) {
        const params: any = { pageSize, page };
        if (textSearch) params.textSearch = textSearch;
        if (type) params.type = type;
        const response = await axios.get(
            `${this.TB_URL}/api/tenant/assets`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async listCustomers(pageSize: number = 20, page: number = 0, textSearch?: string) {
        const params: any = { pageSize, page };
        if (textSearch) params.textSearch = textSearch;
        const response = await axios.get(
            `${this.TB_URL}/api/customers`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async listDeviceProfiles(pageSize: number = 20, page: number = 0, textSearch?: string) {
        const params: any = { pageSize, page };
        if (textSearch) params.textSearch = textSearch;
        const response = await axios.get(
            `${this.TB_URL}/api/deviceProfiles`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async saveRelation(fromType: string, fromId: string, toType: string, toId: string, relationType: string = "Contains", relationTypeGroup: string = "COMMON") {
        const response = await axios.post(
            `${this.TB_URL}/api/relation`,
            {
                from: { entityType: fromType, id: fromId },
                to: { entityType: toType, id: toId },
                type: relationType,
                typeGroup: relationTypeGroup
            },
            { headers: this.headers }
        );
        return response.data || { status: "OK" };
    }

    async deleteRelation(fromType: string, fromId: string, toType: string, toId: string, relationType: string = "Contains", relationTypeGroup: string = "COMMON") {
        const response = await axios.delete(
            `${this.TB_URL}/api/relation`,
            {
                headers: this.headers,
                params: { fromId, fromType, relationType, relationTypeGroup, toId, toType }
            }
        );
        return response.data || { status: "OK" };
    }

    async getRelationsFrom(fromType: string, fromId: string, relationTypeGroup: string = "COMMON") {
        const response = await axios.get(
            `${this.TB_URL}/api/relations`,
            {
                headers: this.headers,
                params: { fromId, fromType, relationTypeGroup }
            }
        );
        return response.data;
    }

    async getRelationsTo(toType: string, toId: string, relationTypeGroup: string = "COMMON") {
        const response = await axios.get(
            `${this.TB_URL}/api/relations`,
            {
                headers: this.headers,
                params: { toId, toType, relationTypeGroup }
            }
        );
        return response.data;
    }

    async deleteDevice(deviceId: string) {
        const response = await axios.delete(
            `${this.TB_URL}/api/device/${deviceId}`,
            { headers: this.headers }
        );
        return response.data;
    }

    // --- Customer Operations ---

    async createCustomer(title: string, email?: string, phone?: string, address?: string, city?: string, country?: string) {
        try {
            const existing = await this.getCustomerByTitle(title);
            if (existing) {
                return existing;
            }
        } catch (e) {
            // Ignore errors (e.g. 404 not found) and proceed to create
        }
        const response = await axios.post(
            `${this.TB_URL}/api/customer`,
            { title, email, phone, address, city, country },
            { headers: this.headers }
        );
        return response.data;
    }

    async getCustomerByTitle(customerTitle: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/tenant/customers`,
            { headers: this.headers, params: { customerTitle } }
        );
        return response.data;
    }

    async deleteCustomer(customerId: string) {
        const response = await axios.delete(
            `${this.TB_URL}/api/customer/${customerId}`,
            { headers: this.headers }
        );
        return response.data;
    }

    async getAlarms(entityType: string, entityId: string, params: any) {
        const response = await axios.get(
            `${this.TB_URL}/api/alarm/${entityType}/${entityId}`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async getAllAlarms(params: any) {
        const response = await axios.get(
            `${this.TB_URL}/api/alarms`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async getHighestAlarmSeverity(entityType: string, entityId: string, params: any) {
        const response = await axios.get(
            `${this.TB_URL}/api/alarm/highestSeverity/${entityType}/${entityId}`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    async getAlarmTypes(params: any) {
        const response = await axios.get(
            `${this.TB_URL}/api/alarm/types`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    // --- Device Profile & Alarm Rule Methods ---
    
    async getDeviceProfileById(profileId: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/deviceProfile/${profileId}`,
            { headers: this.headers }
        );
        return response.data;
    }

    async getDeviceProfileByName(profileName: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/deviceProfiles`,
            { 
                headers: this.headers, 
                params: { pageSize: 10, page: 0, textSearch: profileName } 
            }
        );
        return response.data;
    }

    async saveDeviceProfile(profileData: any) {
        const response = await axios.post(
            `${this.TB_URL}/api/deviceProfile`,
            profileData,
            { headers: this.headers }
        );
        return response.data;
    }   

    // Added: Creates a standalone alarm rule in ThingsBoard's "Actual" rules tab
    async createStandaloneAlarmRule(ruleData: any) {
        const response = await axios.post(
            `${this.TB_URL}/api/alarm/rule`,
            ruleData,
            { headers: this.headers }
        );
        return response.data;
    }

    // --- User Management Methods ---
    
    async saveUser(userData: any, sendActivationMail: boolean = false) {
        const response = await axios.post(
            `${this.TB_URL}/api/user?sendActivationMail=${sendActivationMail}`,
            userData,
          { headers: this.headers }
        );
        return response.data;
    }
    // --- Entity Group Operations ---

    async createEntityGroup(name: string, type: string) {
        const response = await axios.post(
            `${this.TB_URL}/api/entityGroup`,
            { name, type },
            { headers: this.headers }
        );
        return response.data;
    }

    async getUserById(userId: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/user/${userId}`,
          { headers: this.headers }
        );
        return response.data;
    }

    async getEntityGroupsByType(entityType: string) {
        // Fetch all entity groups for a specific type (e.g., 'DEVICE')
        const response = await axios.get(
            `${this.TB_URL}/api/entityGroups/${entityType}`,
            { headers: this.headers }
        );
        return response.data; 
    }

    async deleteEntityGroup(groupId: string) {
        const response = await axios.delete(
            `${this.TB_URL}/api/entityGroup/${groupId}`,
            { headers: this.headers }
        );
        return response.data;
    }

    async deleteUser(userId: string) {
        const response = await axios.delete(
            `${this.TB_URL}/api/user/${userId}`,
            { headers: this.headers }
        );
        return response.data || { status: "OK", id: userId };
    }

    async getTenantUsers(params: any) {
        const response = await axios.get(
            `${this.TB_URL}/api/tenant/users`,
            { headers: this.headers, params }
        );
        return response.data;
    }

    /**
     * ThingsBoard's delete endpoint needs an assetId, not a name.
     * This resolves the name -> id first.
     */
    async getAssetByName(assetName: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/tenant/assets`,
            {
                headers: this.headers,
                params: { assetName }
            }
        );

        return response.data; // contains id.id
    }

    async deleteAsset(assetName: string) {
        const asset = await this.getAssetByName(assetName);

        if (!asset?.id?.id) {
            throw new Error(`Asset "${assetName}" not found.`);
        }

        const assetId = asset.id.id;

        const response = await axios.delete(
            `${this.TB_URL}/api/asset/${assetId}`,
            { headers: this.headers }
        );

        return {
            deletedAssetId: assetId,
            status: response.status
        };
    }

    async getActivationLink(userId: string) {
        const response = await axios.get(
            `${this.TB_URL}/api/user/${userId}/activationLink`,
            { 
                headers: this.headers, 
                responseType: 'text' 
            }
        );
        return response.data; 

    }

    // --- Emulator Methods ---

    /**
     * Searches or fetches device profile templates for emulator creation
     */
    async getEmulatorCatalog(pageSize = 100) {
        const response = await axios.get(
            `${this.TB_URL}/api/deviceProfiles`,
            { 
                headers: this.headers, 
                params: { pageSize, page: 0 } 
            }
        );
        return response.data;
    }

    /**
     * Provisions an emulator device entity in ThingsBoard
     */
    /**
     * Provisions an emulator device entity in ThingsBoard
     */
    async createEmulatorDevice(
        deviceName: string, 
        emulatorType: string = "smart-home-energy-hub", 
        scenario: string = "Typical Day", 
        telemetryRateSeconds: number = 5
    ) {
        try {
            const existing = await this.getDeviceByName(deviceName);
            if (existing) {
                // Update existing device to act as an emulator
                existing.type = emulatorType;
                existing.additionalInfo = {
                    ...(existing.additionalInfo ?? {}),
                    isEmulator: true,
                    emulatorScenario: scenario,
                    telemetryRate: telemetryRateSeconds
                };
                const deviceResponse = await axios.post(
                    `${this.TB_URL}/api/device`,
                    existing,
                    { headers: this.headers }
                );
                return {
                    device: deviceResponse.data,
                    emulatorType,
                    scenario,
                    telemetryRateSeconds,
                    status: "RUNNING"
                };
            }
        } catch (e) {
            // Ignore error and proceed to create
        }

        // Create standard device marked as EMULATOR in type/additionalInfo
        const deviceResponse = await axios.post(
            `${this.TB_URL}/api/device`,
            {
                name: deviceName,
                type: emulatorType,
                additionalInfo: {
                    isEmulator: true,
                    emulatorScenario: scenario,
                    telemetryRate: telemetryRateSeconds
                }
            },
            { headers: this.headers }
        );

        return {
            device: deviceResponse.data,
            emulatorType,
            scenario,
            telemetryRateSeconds,
            status: "RUNNING"
        };
    }
    async addEntitiesToGroup(groupId: string, entityIds: string[]) {
        const response = await axios.post(
            `${this.TB_URL}/api/entityGroup/${groupId}/addEntities`,
            entityIds,
            { headers: this.headers }
        );
        return response.data;
    }

    async removeEntitiesFromGroup(groupId: string, entityIds: string[]) {
        // FIX: The correct ThingsBoard endpoint for removing entities ends in /deleteEntities, not /removeEntities
        const response = await axios.post(
            `${this.TB_URL}/api/entityGroup/${groupId}/deleteEntities`,
            entityIds,
            { headers: this.headers }
        );
        return response.data;
    }
}
