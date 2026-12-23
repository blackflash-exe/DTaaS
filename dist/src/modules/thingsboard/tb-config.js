import * as fs from "fs";
import * as path from "path";
export class ThingsBoardConfig {
    static configPath = path.resolve("scratch/thingsboard_config.json");
    static get() {
        try {
            if (fs.existsSync(this.configPath)) {
                const raw = fs.readFileSync(this.configPath, "utf8");
                return JSON.parse(raw);
            }
        }
        catch (e) {
            console.error("Failed to read user thingsboard config:", e);
        }
        return {};
    }
    static normalizeApiKey(rawKey) {
        return rawKey
            .trim()
            .replace(/^Bearer\s+/i, "")
            .replace(/^ApiKey\s+/i, "")
            .trim();
    }
    static save(config) {
        const dir = path.dirname(this.configPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        // Preserve existing fields when partial updates pass undefined values
        const existing = this.get();
        const definedUpdates = {};
        if (config.tbUrl !== undefined)
            definedUpdates.tbUrl = config.tbUrl.trim();
        if (config.tbApiKey !== undefined)
            definedUpdates.tbApiKey = this.normalizeApiKey(config.tbApiKey);
        if (config.geminiApiKey !== undefined)
            definedUpdates.geminiApiKey = config.geminiApiKey.trim();
        const merged = { ...existing, ...definedUpdates };
        fs.writeFileSync(this.configPath, JSON.stringify(merged, null, 2), "utf8");
    }
    static hasConfig() {
        return !!(this.getUrl() && this.getApiKey());
    }
    static hasGeminiConfig() {
        const config = this.get();
        return !!(config.geminiApiKey || process.env.GEMINI_API_KEY);
    }
    static getUrl() {
        const config = this.get();
        return config.tbUrl || process.env.TB_URL || process.env.TB_BASE_URL || "https://thingsboard.cloud";
    }
    static getApiKey() {
        const config = this.get();
        const raw = config.tbApiKey || process.env.TB_API_KEY || "";
        return raw ? this.normalizeApiKey(raw) : "";
    }
    static getAuthHeaderValue() {
        const key = this.getApiKey();
        if (key.startsWith("eyJ")) {
            return `Bearer ${key}`;
        }
        return `ApiKey ${key}`;
    }
    static getGeminiApiKey() {
        const config = this.get();
        return config.geminiApiKey || process.env.GEMINI_API_KEY || "";
    }
}
//# sourceMappingURL=tb-config.js.map