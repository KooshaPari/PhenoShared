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
export declare const modelInfoMap: Record<string, ModelInfo>;
export interface TokenUsage {
    totalTokensIn: number;
    totalTokensOut: number;
    totalCacheWrites?: number;
    totalCacheReads?: number;
    totalCost: number;
    contextTokens: number;
}
export interface ApiMetrics {
    tokensIn: number;
    tokensOut: number;
    cacheWrites?: number;
    cacheReads?: number;
    cost: number;
}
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
export interface TimeSeriesDataPoint {
    timestamp: Date;
    value: number;
}
export interface TopConsumer {
    id: string;
    name?: string;
    value: number;
    count: number;
}
export interface CostProjection {
    projectedCost: number;
    breakdown?: {
        inputCost: number;
        outputCost: number;
        cacheWritesCost: number;
        cacheReadsCost: number;
    };
}
export interface UsageMetricsFilter {
    startDate?: Date;
    endDate?: Date;
    metricType?: string;
    dimensions?: Record<string, string>;
    groupBy?: string[];
    limit?: number;
    skip?: number;
}
export interface TimeSeriesFilter {
    metricName: string;
    startDate: Date;
    endDate: Date;
    interval?: 'hour' | 'day' | 'week' | 'month';
    dimensions?: Record<string, string>;
}
export interface TopConsumersFilter {
    dimension: string;
    metricName?: string;
    startDate: Date;
    endDate: Date;
    limit?: number;
}
export interface CostProjectionRequest {
    modelId: string;
    estimatedTokensIn: number;
    estimatedTokensOut: number;
    estimatedCacheWrites?: number;
    estimatedCacheReads?: number;
}
export declare function calculateCost(modelInfo: ModelInfo, tokensIn: number, tokensOut: number, cacheWrites?: number, cacheReads?: number): number;
