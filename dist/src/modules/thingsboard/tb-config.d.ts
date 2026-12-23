export interface TBConfig {
    tbUrl?: string;
    tbApiKey?: string;
    geminiApiKey?: string;
}
export declare class ThingsBoardConfig {
    private static configPath;
    static get(): TBConfig;
    private static normalizeApiKey;
    static save(config: TBConfig): void;
    static hasConfig(): boolean;
    static hasGeminiConfig(): boolean;
    static getUrl(): string;
    static getApiKey(): string;
    static getAuthHeaderValue(): string;
    static getGeminiApiKey(): string;
}
//# sourceMappingURL=tb-config.d.ts.map