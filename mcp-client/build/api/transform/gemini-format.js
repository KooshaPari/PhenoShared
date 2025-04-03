export function convertAnthropicContentToGemini(content) {
    if (typeof content === "string") {
        return [{ text: content }];
    }
    return content.flatMap((block) => {
        switch (block.type) {
            case "text":
                return { text: block.text };
            case "image":
                if (block.source.type !== "base64") {
                    console.warn("Unsupported image source type for Gemini:", block.source.type);
                    return []; // Skip unsupported image types
                }
                return {
                    inlineData: {
                        data: block.source.data,
                        mimeType: block.source.media_type,
                    },
                };
            default:
                console.warn(`Unsupported content block type for Gemini: ${block.type}`);
                return []; // Skip unsupported block types
        }
    });
}
export function convertAnthropicMessageToGemini(message) {
    return {
        role: message.role === "assistant" ? "model" : "user",
        parts: convertAnthropicContentToGemini(message.content),
    };
}
/*
It looks like gemini likes to double escape certain characters when writing file contents: https://discuss.ai.google.dev/t/function-call-string-property-is-double-escaped/37867
*/
export function unescapeGeminiContent(content) {
    return content.replace(/\\n/g, "\n").replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\r/g, "\r").replace(/\\t/g, "\t");
}
// This function might not be needed if the client directly consumes the Gemini stream format
export function convertGeminiResponseToAnthropic(response) {
    const content = [];
    // Add the main text response
    const text = response.text();
    if (text) {
        content.push({ type: "text", text }); // Removed citations: null as it's not standard Anthropic type
    }
    // Determine stop reason
    let stop_reason = null;
    const finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason) {
        switch (finishReason) {
            case "STOP":
                stop_reason = "end_turn";
                break;
            case "MAX_TOKENS":
                stop_reason = "max_tokens";
                break;
            case "SAFETY":
            case "RECITATION":
            case "OTHER":
                stop_reason = "stop_sequence"; // Mapping other reasons to stop_sequence
                break;
            // Add more cases if needed
        }
    }
    return {
        id: `msg_${Date.now()}`, // Generate a unique ID
        type: "message",
        role: "assistant",
        content,
        model: "", // Model info might not be available directly here
        stop_reason,
        stop_sequence: null, // Gemini doesn't provide this information
        usage: {
            input_tokens: response.usageMetadata?.promptTokenCount ?? 0,
            output_tokens: response.usageMetadata?.candidatesTokenCount ?? 0,
            // cache_creation_input_tokens: null, // Not available from Gemini
            // cache_read_input_tokens: null, // Not available from Gemini
        },
    };
}
