// src/agents/planner/planner.service.ts

import { GeminiService } from "./gemini.service.js";
import { SYSTEM_PROMPT } from "./planner.prompt.js";
import { TwinSpecification, TwinSpecificationSchema } from "./planner.schema.js";

export class PlannerService {

    private gemini = new GeminiService();

    async analyze(userPrompt: string): Promise<TwinSpecification> {

        const prompt = `
${SYSTEM_PROMPT}

User Request:

${userPrompt}
`;

        console.error("========== GEMINI PLANNER ==========");
        console.error(prompt);

        const response = await this.gemini.generate(prompt);
        let cleaned = response
            .replace(/```json/gi, "")
            .replace(/```/g, "")
            .trim();

        const firstBrace = cleaned.indexOf("{");
        const lastBrace = cleaned.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
            cleaned = cleaned.substring(firstBrace, lastBrace + 1);
        }

        return TwinSpecificationSchema.parse(
            JSON.parse(cleaned)
        );
    }
}
