import { IUsageMetric, MetricType, DimensionType } from '../models/UsageMetric';
import { ModelInfo } from '../shared/api';
/**
 * Service for recording and retrieving usage metrics
 */
declare class UsageMetricsService {
    /**
     * Record token usage metrics
     */
    recordTokenUsage({ tokensIn, tokensOut, cacheWrites, cacheReads, contextTokens, cost, dimensions, metadata, }: {
        tokensIn: number;
        tokensOut: number;
        cacheWrites?: number;
        cacheReads?: number;
        contextTokens?: number;
        cost: number;
        dimensions: {
            projectId?: string;
            sessionId?: string;
            agentId?: string;
            modelId?: string;
            modelName?: string;
            roleId?: string;
            userId?: string;
            organizationId?: string;
            workflowId?: string;
            threadId?: string;
        };
        metadata?: Record<string, any>;
    }): Promise<IUsageMetric>;
    /**
     * Record API call metrics
     */
    recordApiCall({ endpoint, statusCode, duration, errorMessage, dimensions, metadata, }: {
        endpoint: string;
        statusCode?: number;
        duration: number;
        errorMessage?: string;
        dimensions: {
            projectId?: string;
            sessionId?: string;
            agentId?: string;
            modelId?: string;
            modelName?: string;
            roleId?: string;
            userId?: string;
            organizationId?: string;
            workflowId?: string;
            threadId?: string;
        };
        metadata?: Record<string, any>;
    }): Promise<IUsageMetric>;
    /**
     * Record task execution metrics
     */
    recordTaskExecution({ startTime, endTime, duration, tokensIn, tokensOut, cacheWrites, cacheReads, contextTokens, cost, dimensions, metadata, }: {
        startTime: Date;
        endTime: Date;
        duration?: number;
        tokensIn?: number;
        tokensOut?: number;
        cacheWrites?: number;
        cacheReads?: number;
        contextTokens?: number;
        cost?: number;
        dimensions: {
            projectId?: string;
            sessionId?: string;
            agentId?: string;
            modelId?: string;
            modelName?: string;
            roleId?: string;
            userId?: string;
            organizationId?: string;
            workflowId?: string;
            threadId?: string;
        };
        metadata?: Record<string, any>;
    }): Promise<IUsageMetric>;
    /**
     * Calculate estimated cost based on model info and token counts
     */
    calculateCost(modelInfo: ModelInfo, tokensIn: number, tokensOut: number, cacheWrites?: number, cacheReads?: number): number;
    /**
     * Project cost for a given task based on model and estimated tokens
     */
    projectCost(modelInfo: ModelInfo, estimatedTokensIn: number, estimatedTokensOut: number, estimatedCacheWrites?: number, estimatedCacheReads?: number): number;
    /**
     * Get usage metrics with filtering and aggregation
     */
    getMetrics({ startDate, endDate, metricType, dimensions, groupBy, limit, skip, }: {
        startDate?: Date;
        endDate?: Date;
        metricType?: MetricType;
        dimensions?: Record<string, string>;
        groupBy?: string[];
        limit?: number;
        skip?: number;
    }): Promise<any>;
    /**
     * Get usage summary for a specific time period
     */
    getUsageSummary({ startDate, endDate, dimensions, }: {
        startDate: Date;
        endDate: Date;
        dimensions?: Record<string, string>;
    }): Promise<any>;
    /**
     * Get time series data for a specific metric
     */
    getTimeSeriesData({ metricName, startDate, endDate, interval, dimensions, }: {
        metricName: string;
        startDate: Date;
        endDate: Date;
        interval?: 'hour' | 'day' | 'week' | 'month';
        dimensions?: Record<string, string>;
    }): Promise<any[]>;
    /**
     * Get top consumers by a specific dimension
     */
    getTopConsumers({ dimension, metricName, startDate, endDate, limit, }: {
        dimension: DimensionType;
        metricName?: string;
        startDate: Date;
        endDate: Date;
        limit?: number;
    }): Promise<any[]>;
}
declare const _default: UsageMetricsService;
export default _default;
