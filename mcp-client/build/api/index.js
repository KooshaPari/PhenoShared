import { GeminiHandler } from "./providers/gemini";
export function buildApiHandler(configuration) {
    const { apiProvider, ...options } = configuration;
    if (apiProvider === "gemini") {
        return new GeminiHandler(options);
    }
    else {
        // Throw an error or handle the case where the provider is not Gemini
        throw new Error(`Unsupported API provider for standalone client: ${apiProvider}. Only 'gemini' is supported.`);
        // Alternatively, could default to Gemini if apiProvider is undefined/null
        // if (!apiProvider) {
        //     console.warn("No API provider specified, defaulting to Gemini.");
        //     return new GeminiHandler(options);
        // }
    }
}
