// Model information interface
export interface ModelInfo {
  maxTokens?: number;
  contextWindow?: number;
  supportsImages?: boolean;
  supportsComputerUse?: boolean;
  supportsPromptCache: boolean;
  inputPrice?: number;
  outputPrice?: number;
  cacheWritesPrice?: number;
  cacheReadsPrice?: number;
  description?: string;
}

// Define model information for various models
export const modelInfoMap: Record<string, ModelInfo> = {
  "claude-3-5-sonnet-20241022": {
    maxTokens: 8192,
    contextWindow: 200_000,
    supportsImages: true,
    supportsPromptCache: true,
    inputPrice: 3.0,
    outputPrice: 15.0,
    cacheWritesPrice: 3.75,
    cacheReadsPrice: 0.3,
  },
  "claude-3-5-haiku-20241022": {
    maxTokens: 8192,
    contextWindow: 200_000,
    supportsImages: false,
    supportsPromptCache: true,
    inputPrice: 1.0,
    outputPrice: 5.0,
    cacheWritesPrice: 1.25,
    cacheReadsPrice: 0.1,
  },
  "claude-3-opus-20240229": {
    maxTokens: 4096,
    contextWindow: 200_000,
    supportsImages: true,
    supportsPromptCache: true,
    inputPrice: 15.0,
    outputPrice: 75.0,
    cacheWritesPrice: 18.75,
    cacheReadsPrice: 1.5,
  },
  "claude-3-haiku-20240307": {
    maxTokens: 4096,
    contextWindow: 200_000,
    supportsImages: true,
    supportsPromptCache: true,
    inputPrice: 0.25,
    outputPrice: 1.25,
    cacheWritesPrice: 0.3,
    cacheReadsPrice: 0.03,
  },
  "gpt-4o": {
    maxTokens: 4096,
    contextWindow: 128_000,
    supportsImages: true,
    supportsPromptCache: false,
    inputPrice: 5.0,
    outputPrice: 15.0,
  },
  "gpt-4-turbo": {
    maxTokens: 4096,
    contextWindow: 128_000,
    supportsImages: true,
    supportsPromptCache: false,
    inputPrice: 10.0,
    outputPrice: 30.0,
  },
  "gpt-3.5-turbo": {
    maxTokens: 4096,
    contextWindow: 16_000,
    supportsImages: true,
    supportsPromptCache: false,
    inputPrice: 0.5,
    outputPrice: 1.5,
  },
  "gemini-1.5-pro": {
    maxTokens: 8192,
    contextWindow: 1_000_000,
    supportsImages: true,
    supportsPromptCache: false,
    inputPrice: 3.5,
    outputPrice: 10.0,
  },
  "gemini-1.5-flash": {
    maxTokens: 8192,
    contextWindow: 1_000_000,
    supportsImages: true,
    supportsPromptCache: false,
    inputPrice: 0.35,
    outputPrice: 1.05,
  },
  "mistral-large": {
    maxTokens: 32_000,
    contextWindow: 32_000,
    supportsImages: false,
    supportsPromptCache: false,
    inputPrice: 8.0,
    outputPrice: 24.0,
  },
  "mistral-medium": {
    maxTokens: 32_000,
    contextWindow: 32_000,
    supportsImages: false,
    supportsPromptCache: false,
    inputPrice: 2.7,
    outputPrice: 8.1,
  },
  "mistral-small": {
    maxTokens: 32_000,
    contextWindow: 32_000,
    supportsImages: false,
    supportsPromptCache: false,
    inputPrice: 0.2,
    outputPrice: 0.6,
  },
};

// Token usage interface
export interface TokenUsage {
  totalTokensIn: number;
  totalTokensOut: number;
  totalCacheWrites?: number;
  totalCacheReads?: number;
  totalCost: number;
  contextTokens: number;
}

// API metrics interface
export interface ApiMetrics {
  tokensIn: number;
  tokensOut: number;
  cacheWrites?: number;
  cacheReads?: number;
  cost: number;
}

// Usage summary interface
export interface UsageSummary {
  totalTokensIn: number;
  totalTokensOut: number;
  totalCacheWrites: number;
  totalCacheReads: number;
  totalContextTokens: number;
  totalCost: number;
  totalApiCalls: number;
  totalTasks: number;
  avgTaskDuration: number;
  uniqueAgentCount: number;
  uniqueModelCount: number;
  uniqueProjectCount: number;
}

// Time series data point interface
export interface TimeSeriesDataPoint {
  timestamp: Date;
  value: number;
}

// Top consumer interface
export interface TopConsumer {
  id: string;
  name?: string;
  value: number;
  count: number;
}

// Cost projection interface
export interface CostProjection {
  projectedCost: number;
  breakdown?: {
    inputCost: number;
    outputCost: number;
    cacheWritesCost: number;
    cacheReadsCost: number;
  };
}

// Usage metrics filter interface
export interface UsageMetricsFilter {
  startDate?: Date;
  endDate?: Date;
  metricType?: string;
  dimensions?: Record<string, string>;
  groupBy?: string[];
  limit?: number;
  skip?: number;
}

// Time series filter interface
export interface TimeSeriesFilter {
  metricName: string;
  startDate: Date;
  endDate: Date;
  interval?: 'hour' | 'day' | 'week' | 'month';
  dimensions?: Record<string, string>;
}

// Top consumers filter interface
export interface TopConsumersFilter {
  dimension: string;
  metricName?: string;
  startDate: Date;
  endDate: Date;
  limit?: number;
}

// Cost projection request interface
export interface CostProjectionRequest {
  modelId: string;
  estimatedTokensIn: number;
  estimatedTokensOut: number;
  estimatedCacheWrites?: number;
  estimatedCacheReads?: number;
}

// Calculate cost function
export function calculateCost(
  modelInfo: ModelInfo,
  tokensIn: number,
  tokensOut: number,
  cacheWrites: number = 0,
  cacheReads: number = 0
): number {
  const inputCost = ((modelInfo.inputPrice || 0) / 1_000_000) * tokensIn;
  const outputCost = ((modelInfo.outputPrice || 0) / 1_000_000) * tokensOut;
  const cacheWritesCost = ((modelInfo.cacheWritesPrice || 0) / 1_000_000) * cacheWrites;
  const cacheReadsCost = ((modelInfo.cacheReadsPrice || 0) / 1_000_000) * cacheReads;
  
  return inputCost + outputCost + cacheWritesCost + cacheReadsCost;
}
