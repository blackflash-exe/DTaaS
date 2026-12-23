import { Injectable } from "@nitrostack/core";
import { z } from "zod";
import { ThingsBoardConfig } from "../thingsboard/tb-config.js";
import { BuildRuleChainInput, RuleChainService } from "./rule-chain.service.js";

const BlueprintSchema = z.object({
    name: z.string().min(1),
    debugMode: z.boolean().optional(),
    firstNode: z.string().optional(),
    nodes: z.array(z.object({
        name: z.string().min(1),
        component: z.string().min(1),
        componentType: z.string().optional(),
        configuration: z.record(z.any()).optional(),
        debugMode: z.boolean().optional(),
    })).min(1),
    connections: z.array(z.object({
        fromNode: z.string().min(1),
        toNode: z.string().min(1),
        relation: z.string().optional(),
    })).default([]),
});

const SYSTEM_PROMPT = `You are a ThingsBoard Rule Engine architect.
Given a user's natural-language requirement and the live ThingsBoard rule node component catalog, design a complete, working ThingsBoard Rule Chain JSON blueprint.

Return ONLY valid JSON (no markdown fences, no prose) matching this schema:
{
  "name": string,
  "debugMode": boolean,
  "firstNode": string,
  "nodes": [
    {
      "name": string,
      "component": string,
      "componentType": "ENRICHMENT" | "FILTER" | "TRANSFORMATION" | "ACTION" | "EXTERNAL" | "FLOW",
      "configuration": object
    }
  ],
  "connections": [
    {
      "fromNode": string,
      "toNode": string,
      "relation": string
    }
  ]
}

STRICT RULES:
1. Every node's "component" MUST be an exact "clazz" from the provided live ThingsBoard component catalog.
2. Every node's "name" must be unique and descriptive (e.g., "Message Type Switch", "High Temp Filter", "Create High Temp Alarm").
3. Fill in EVERY node's "configuration" completely based on its "defaultConfiguration" in the catalog:
   - For JS/TBEL script nodes (e.g. TbJsFilterNode, TbJsTransformNode, TbJsSwitchNode), set "scriptLang": "JS" and provide a valid "jsScript" function body (returning boolean for filter, object {msg, metadata, msgType} for transform, string/array for switch).
   - For alarm nodes (TbCreateAlarmNode, TbClearAlarmNode), fill in "alarmType", "severity" (CRITICAL|MAJOR|MINOR|WARNING|INDETERMINATE), etc.
   - For telemetry/attribute save nodes, include defaults like "defaultTTL": 0.
   - Keep existing keys from "defaultConfiguration" and customize the values needed by the requirement.
4. "firstNode" must be the name of the node that receives messages from Input.
5. Every connection's "relation" MUST match one of the source node's "relationTypes" from the catalog (unless "customRelations" is true).
   - Never use "Success" on a FILTER node (use "True" or "False") or on TbMsgTypeSwitchNode (use "Post telemetry", "Post attributes", etc.).
   - Use "Input" -> firstNode only in "firstNode" (or via fromNode: "Input").
6. Include any relevant existing rule chains if the requirement asks to route to another rule chain.`;

@Injectable()
export class RuleChainAgentService {
    private readonly ruleChainService: RuleChainService;

    constructor(ruleChainService?: RuleChainService) {
        this.ruleChainService = ruleChainService ?? new RuleChainService();
    }

    async designRuleChain(
        requirement: string,
        options?: {
            name?: string;
            debugMode?: boolean;
        }
    ): Promise<BuildRuleChainInput> {
        const apiKey = ThingsBoardConfig.getGeminiApiKey();
        if (!apiKey) {
            throw new Error(
                "Gemini API key is not configured. Configure it using 'configure_credentials' (geminiApiKey), or inspect components with 'get_rule_node_catalog' / 'get_rule_node_details' and build the chain directly with 'build_rule_chain'."
            );
        }

        const components = await this.ruleChainService.getAllComponentsDetailed();
        let existingRuleChains: Array<{ id: string; name: string }> = [];
        try {
            const rcRes = await this.ruleChainService.listRuleChains(50, 0);
            existingRuleChains = (rcRes.data ?? []).map((rc: any) => ({
                id: rc.id?.id,
                name: rc.name,
            }));
        } catch {
            // Optional context
        }

        const compactCatalog = components.map(c => ({
            clazz: c.clazz,
            name: c.name,
            type: c.type,
            description: c.description,
            relationTypes: c.relationTypes,
            customRelations: c.customRelations,
            defaultConfiguration: c.defaultConfiguration,
        }));

        const userPrompt = [
            `Requirement: ${requirement}`,
            options?.name ? `Preferred Rule Chain Name: ${options.name}` : "",
            `Debug Mode: ${options?.debugMode ?? false}`,
            existingRuleChains.length > 0
                ? `Existing Rule Chains (can be used as targetRuleChain in connections): ${JSON.stringify(existingRuleChains)}`
                : "",
            `Live ThingsBoard Component Catalog (${compactCatalog.length} nodes):\n${JSON.stringify(compactCatalog)}`
        ].filter(Boolean).join("\n\n");

        const models = [
            "gemini-2.5-flash",
            "gemini-2.0-flash",
            "gemini-flash-latest"
        ];

        let response: Response | null = null;
        let lastErrorText = "";
        let lastModel = "";

        for (const model of models) {
            lastModel = model;
            try {
                response = await this.callGemini(model, apiKey, userPrompt);
                if (response.ok) {
                    break;
                }
                lastErrorText = await response.text().catch(() => "Unknown error");
                console.warn(`Gemini model ${model} returned ${response.status}: ${lastErrorText}`);
            } catch (err: any) {
                lastErrorText = err.message;
                console.warn(`Gemini model ${model} failed: ${err.message}`);
            }
        }

        if (!response || !response.ok) {
            throw new Error(`All Gemini models failed. Last attempted ${lastModel}: ${lastErrorText}`);
        }

        const data = await response.json() as any;
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
            throw new Error(`Invalid response from Gemini (${lastModel}): missing candidate text.`);
        }

        let cleanText = text.trim();
        if (cleanText.startsWith("```")) {
            cleanText = cleanText.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
        }
        const firstBrace = cleanText.indexOf("{");
        const lastBrace = cleanText.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
            cleanText = cleanText.substring(firstBrace, lastBrace + 1);
        }

        let parsed: any;
        try {
            parsed = JSON.parse(cleanText);
        } catch (err: any) {
            throw new Error(`Failed to parse generated rule chain JSON: ${err.message}`);
        }

        const validated = BlueprintSchema.parse(parsed);
        return {
            name: options?.name ?? validated.name,
            debugMode: options?.debugMode ?? validated.debugMode ?? false,
            firstNode: validated.firstNode,
            nodes: validated.nodes,
            connections: validated.connections,
        };
    }

    private async callGemini(modelName: string, apiKey: string, userMessage: string): Promise<Response> {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
                contents: [{ parts: [{ text: userMessage }] }],
                generationConfig: {
                    responseMimeType: "application/json",
                    temperature: 0.2
                }
            })
        });
    }
}
