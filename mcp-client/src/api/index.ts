import { Anthropic } from "@anthropic-ai/sdk"; // Keep for types used in ApiHandler interface
import { ApiConfiguration, ModelInfo } from "../shared/api"; // Adjusted path
import { GeminiHandler } from "./providers/gemini";
import { ApiStream, ApiStreamUsageChunk } from "./transform/stream"; // Adjusted path

export interface ApiHandler {
	createMessage(systemPrompt: string, messages: Anthropic.Messages.MessageParam[]): ApiStream;
	getModel(): { id: string; info: ModelInfo };
	getApiStreamUsage?(): Promise<ApiStreamUsageChunk | undefined>;
}

export interface SingleCompletionHandler {
	completePrompt(prompt: string): Promise<string>;
}

export function buildApiHandler(configuration: ApiConfiguration): ApiHandler {
	const { apiProvider, ...options } = configuration;
	if (apiProvider === "gemini") {
		return new GeminiHandler(options);
	} else {
		// Throw an error or handle the case where the provider is not Gemini
		throw new Error(`Unsupported API provider for standalone client: ${apiProvider}. Only 'gemini' is supported.`);
		// Alternatively, could default to Gemini if apiProvider is undefined/null
		// if (!apiProvider) {
		//     console.warn("No API provider specified, defaulting to Gemini.");
		//     return new GeminiHandler(options);
		// }
	}
}
