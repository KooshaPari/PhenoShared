"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.modelInfoMap = void 0;
exports.calculateCost = calculateCost;
// Define model information for various models
exports.modelInfoMap = {
    "claude-3-5-sonnet-20241022": {
        maxTokens: 8192,
        contextWindow: 200000,
        supportsImages: true,
        supportsPromptCache: true,
        inputPrice: 3.0,
        outputPrice: 15.0,
        cacheWritesPrice: 3.75,
        cacheReadsPrice: 0.3,
    },
    "claude-3-5-haiku-20241022": {
        maxTokens: 8192,
        contextWindow: 200000,
        supportsImages: false,
        supportsPromptCache: true,
        inputPrice: 1.0,
        outputPrice: 5.0,
        cacheWritesPrice: 1.25,
        cacheReadsPrice: 0.1,
    },
    "claude-3-opus-20240229": {
        maxTokens: 4096,
        contextWindow: 200000,
        supportsImages: true,
        supportsPromptCache: true,
        inputPrice: 15.0,
        outputPrice: 75.0,
        cacheWritesPrice: 18.75,
        cacheReadsPrice: 1.5,
    },
    "claude-3-haiku-20240307": {
        maxTokens: 4096,
        contextWindow: 200000,
        supportsImages: true,
        supportsPromptCache: true,
        inputPrice: 0.25,
        outputPrice: 1.25,
        cacheWritesPrice: 0.3,
        cacheReadsPrice: 0.03,
    },
    "gpt-4o": {
        maxTokens: 4096,
        contextWindow: 128000,
        supportsImages: true,
        supportsPromptCache: false,
        inputPrice: 5.0,
        outputPrice: 15.0,
    },
    "gpt-4-turbo": {
        maxTokens: 4096,
        contextWindow: 128000,
        supportsImages: true,
        supportsPromptCache: false,
        inputPrice: 10.0,
        outputPrice: 30.0,
    },
    "gpt-3.5-turbo": {
        maxTokens: 4096,
        contextWindow: 16000,
        supportsImages: true,
        supportsPromptCache: false,
        inputPrice: 0.5,
        outputPrice: 1.5,
    },
    "gemini-1.5-pro": {
        maxTokens: 8192,
        contextWindow: 1000000,
        supportsImages: true,
        supportsPromptCache: false,
        inputPrice: 3.5,
        outputPrice: 10.0,
    },
    "gemini-1.5-flash": {
        maxTokens: 8192,
        contextWindow: 1000000,
        supportsImages: true,
        supportsPromptCache: false,
        inputPrice: 0.35,
        outputPrice: 1.05,
    },
    "mistral-large": {
        maxTokens: 32000,
        contextWindow: 32000,
        supportsImages: false,
        supportsPromptCache: false,
        inputPrice: 8.0,
        outputPrice: 24.0,
    },
    "mistral-medium": {
        maxTokens: 32000,
        contextWindow: 32000,
        supportsImages: false,
        supportsPromptCache: false,
        inputPrice: 2.7,
        outputPrice: 8.1,
    },
    "mistral-small": {
        maxTokens: 32000,
        contextWindow: 32000,
        supportsImages: false,
        supportsPromptCache: false,
        inputPrice: 0.2,
        outputPrice: 0.6,
    },
};
// Calculate cost function
function calculateCost(modelInfo, tokensIn, tokensOut, cacheWrites = 0, cacheReads = 0) {
    const inputCost = ((modelInfo.inputPrice || 0) / 1000000) * tokensIn;
    const outputCost = ((modelInfo.outputPrice || 0) / 1000000) * tokensOut;
    const cacheWritesCost = ((modelInfo.cacheWritesPrice || 0) / 1000000) * cacheWrites;
    const cacheReadsCost = ((modelInfo.cacheReadsPrice || 0) / 1000000) * cacheReads;
    return inputCost + outputCost + cacheWritesCost + cacheReadsCost;
}
//# sourceMappingURL=api.js.map