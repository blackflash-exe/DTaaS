import * as fs from "fs";
import * as path from "path";

export interface TBConfig {
    tbUrl?: string;
    tbApiKey?: string;
    geminiApiKey?: string;
}

export class ThingsBoardConfig {
    private static configPath = path.resolve("scratch/thingsboard_config.json");

    static get(): TBConfig {
        try {
            if (fs.existsSync(this.configPath)) {
                const raw = fs.readFileSync(this.configPath, "utf8");
                return JSON.parse(raw);
            }
        } catch (e) {
            console.error("Failed to read user thingsboard config:", e);
        }
        return {};
    }

    private static normalizeApiKey(rawKey: string): string {
        return rawKey
            .trim()
            .replace(/^Bearer\s+/i, "")
            .replace(/^ApiKey\s+/i, "")
            .trim();
    }

    static save(config: TBConfig): void {
        const dir = path.dirname(this.configPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        // Preserve existing fields when partial updates pass undefined values
        const existing = this.get();
        const definedUpdates: TBConfig = {};
        if (config.tbUrl !== undefined) definedUpdates.tbUrl = config.tbUrl.trim();
        if (config.tbApiKey !== undefined) definedUpdates.tbApiKey = this.normalizeApiKey(config.tbApiKey);
        if (config.geminiApiKey !== undefined) definedUpdates.geminiApiKey = config.geminiApiKey.trim();
        const merged = { ...existing, ...definedUpdates };
        fs.writeFileSync(this.configPath, JSON.stringify(merged, null, 2), "utf8");
    }

    static hasConfig(): boolean {
        return !!(this.getUrl() && this.getApiKey());
    }

    static hasGeminiConfig(): boolean {
        const config = this.get();
        return !!(config.geminiApiKey || process.env.GEMINI_API_KEY);
    }

    static getUrl(): string {
        const config = this.get();
        return config.tbUrl || process.env.TB_URL || process.env.TB_BASE_URL || "https://thingsboard.cloud";
    }

    static getApiKey(): string {
        const config = this.get();
        const raw = config.tbApiKey || process.env.TB_API_KEY || "";
        return raw ? this.normalizeApiKey(raw) : "";
    }

    static getAuthHeaderValue(): string {
        const key = this.getApiKey();
        if (key.startsWith("eyJ")) {
            return `Bearer ${key}`;
        }
        return `ApiKey ${key}`;
    }

    static getGeminiApiKey(): string {
        const config = this.get();
        return config.geminiApiKey || process.env.GEMINI_API_KEY || "";
    }
}
