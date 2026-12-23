// src/agents/planner/gemini.service.ts
import { GoogleGenAI } from "@google/genai";
import { ThingsBoardConfig } from "../../modules/thingsboard/tb-config.js";
export class GeminiService {
    async generate(prompt) {
        const apiKey = ThingsBoardConfig.getGeminiApiKey();
        if (!apiKey) {
            throw new Error("Gemini API key is not configured. Please use the 'configure_credentials' tool first to configure your Gemini API Key before creating or building anything.");
        }
        const ai = new GoogleGenAI({ apiKey });
        const models = [
            "gemini-2.5-flash",
            "gemini-2.0-flash",
            "gemini-flash-latest"
        ];
        let lastError = "";
        for (const model of models) {
            try {
                const response = await ai.models.generateContent({
                    model,
                    contents: prompt
                });
                if (response.text) {
                    return response.text;
                }
            }
            catch (err) {
                lastError = err?.message ?? String(err);
                console.error(`${model} failed: ${lastError}`);
            }
        }
        throw new Error(`All Gemini models failed. Last error: ${lastError}`);
    }
}
//# sourceMappingURL=gemini.service.js.map