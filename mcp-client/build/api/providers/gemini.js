import { GoogleGenerativeAI } from "@google/generative-ai";
import { geminiDefaultModelId, geminiModels } from "../../shared/api"; // Adjusted path
import { convertAnthropicMessageToGemini } from "../transform/gemini-format"; // Adjusted path
import { BaseProvider } from "./base-provider"; // Adjusted path
const GEMINI_DEFAULT_TEMPERATURE = 0;
export class GeminiHandler extends BaseProvider {
    options;
    client;
    constructor(options) {
        super();
        this.options = options;
        // Use a default value if apiKey is missing, though it will likely fail API calls
        this.client = new GoogleGenerativeAI(options.geminiApiKey ?? "API_KEY_REQUIRED");
        if (!options.geminiApiKey) {
            console.error("Warning: Gemini API key is missing. API calls will likely fail.");
        }
    }
    async *createMessage(systemPrompt, messages) {
        const model = this.client.getGenerativeModel({
            model: this.getModel().id,
            systemInstruction: systemPrompt,
        }, {
            baseUrl: this.options.googleGeminiBaseUrl || undefined, // Allow overriding base URL
        });
        const result = await model.generateContentStream({
            contents: messages.map(convertAnthropicMessageToGemini),
            generationConfig: {
                // maxOutputTokens: this.getModel().info.maxTokens, // Max tokens might be handled differently
                temperature: this.options.modelTemperature ?? GEMINI_DEFAULT_TEMPERATURE,
            },
        });
        for await (const chunk of result.stream) {
            // TODO: Add error handling within the stream iteration
            yield {
                type: "text",
                text: chunk.text(),
            };
        }
        const response = await result.response;
        yield {
            type: "usage",
            inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
            // Gemini doesn't provide cache tokens
            cacheWriteTokens: undefined,
            cacheReadTokens: undefined,
        };
    }
    getModel() {
        const modelId = this.options.apiModelId;
        if (modelId && modelId in geminiModels) {
            const id = modelId;
            return { id, info: geminiModels[id] };
        }
        return { id: geminiDefaultModelId, info: geminiModels[geminiDefaultModelId] };
    }
    async completePrompt(prompt) {
        try {
            const model = this.client.getGenerativeModel({
                model: this.getModel().id,
            }, {
                baseUrl: this.options.googleGeminiBaseUrl || undefined,
            });
            const result = await model.generateContent({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: this.options.modelTemperature ?? GEMINI_DEFAULT_TEMPERATURE,
                },
            });
            return result.response.text();
        }
        catch (error) {
            if (error instanceof Error) {
                throw new Error(`Gemini completion error: ${error.message}`);
            }
            throw error;
        }
    }
}
