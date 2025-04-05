"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const UsageMetric_1 = __importStar(require("../models/UsageMetric"));
const logger_1 = __importDefault(require("../utils/logger"));
const api_1 = require("../shared/api");
/**
 * Service for recording and retrieving usage metrics
 */
class UsageMetricsService {
    /**
     * Record token usage metrics
     */
    async recordTokenUsage({ tokensIn, tokensOut, cacheWrites, cacheReads, contextTokens, cost, dimensions, metadata, }) {
        try {
            const metric = new UsageMetric_1.default({
                timestamp: new Date(),
                metricType: UsageMetric_1.MetricType.TOKEN_USAGE,
                tokensIn,
                tokensOut,
                cacheWrites,
                cacheReads,
                contextTokens,
                cost,
                dimensions,
                metadata,
            });
            await metric.save();
            return metric;
        }
        catch (error) {
            logger_1.default.error(`Error recording token usage: ${error}`);
            throw error;
        }
    }
    /**
     * Record API call metrics
     */
    async recordApiCall({ endpoint, statusCode, duration, errorMessage, dimensions, metadata, }) {
        try {
            const metric = new UsageMetric_1.default({
                timestamp: new Date(),
                metricType: UsageMetric_1.MetricType.API_CALL,
                endpoint,
                statusCode,
                duration,
                errorMessage,
                dimensions,
                metadata,
            });
            await metric.save();
            return metric;
        }
        catch (error) {
            logger_1.default.error(`Error recording API call: ${error}`);
            throw error;
        }
    }
    /**
     * Record task execution metrics
     */
    async recordTaskExecution({ startTime, endTime, duration, tokensIn, tokensOut, cacheWrites, cacheReads, contextTokens, cost, dimensions, metadata, }) {
        try {
            // Calculate duration if not provided
            const calculatedDuration = duration || endTime.getTime() - startTime.getTime();
            const metric = new UsageMetric_1.default({
                timestamp: endTime,
                metricType: UsageMetric_1.MetricType.TASK_EXECUTION,
                startTime,
                endTime,
                duration: calculatedDuration,
                tokensIn,
                tokensOut,
                cacheWrites,
                cacheReads,
                contextTokens,
                cost,
                dimensions,
                metadata,
            });
            await metric.save();
            return metric;
        }
        catch (error) {
            logger_1.default.error(`Error recording task execution: ${error}`);
            throw error;
        }
    }
    /**
     * Calculate estimated cost based on model info and token counts
     */
    calculateCost(modelInfo, tokensIn, tokensOut, cacheWrites = 0, cacheReads = 0) {
        return (0, api_1.calculateCost)(modelInfo, tokensIn, tokensOut, cacheWrites, cacheReads);
    }
    /**
     * Project cost for a given task based on model and estimated tokens
     */
    projectCost(modelInfo, estimatedTokensIn, estimatedTokensOut, estimatedCacheWrites = 0, estimatedCacheReads = 0) {
        return this.calculateCost(modelInfo, estimatedTokensIn, estimatedTokensOut, estimatedCacheWrites, estimatedCacheReads);
    }
    /**
     * Get usage metrics with filtering and aggregation
     */
    async getMetrics({ startDate, endDate, metricType, dimensions, groupBy, limit = 100, skip = 0, }) {
        try {
            // Build query
            const query = {};
            if (startDate || endDate) {
                query.timestamp = {};
                if (startDate)
                    query.timestamp.$gte = startDate;
                if (endDate)
                    query.timestamp.$lte = endDate;
            }
            if (metricType) {
                query.metricType = metricType;
            }
            // Add dimension filters
            if (dimensions) {
                for (const [key, value] of Object.entries(dimensions)) {
                    query[`dimensions.${key}`] = value;
                }
            }
            // If groupBy is provided, use aggregation
            if (groupBy && groupBy.length > 0) {
                const groupByFields = {};
                // Add groupBy fields to the group stage
                for (const field of groupBy) {
                    if (field.startsWith("dimensions.")) {
                        groupByFields[field.replace("dimensions.", "")] = `$${field}`;
                    }
                    else {
                        groupByFields[field] = `$${field}`;
                    }
                }
                // Add time period if needed
                if (groupBy.includes("day")) {
                    groupByFields.day = { $dayOfMonth: "$timestamp" };
                    groupByFields.month = { $month: "$timestamp" };
                    groupByFields.year = { $year: "$timestamp" };
                }
                else if (groupBy.includes("month")) {
                    groupByFields.month = { $month: "$timestamp" };
                    groupByFields.year = { $year: "$timestamp" };
                }
                else if (groupBy.includes("hour")) {
                    groupByFields.hour = { $hour: "$timestamp" };
                    groupByFields.day = { $dayOfMonth: "$timestamp" };
                    groupByFields.month = { $month: "$timestamp" };
                    groupByFields.year = { $year: "$timestamp" };
                }
                // Build aggregation pipeline
                const pipeline = [
                    { $match: query },
                    {
                        $group: {
                            _id: groupByFields,
                            count: { $sum: 1 },
                            totalTokensIn: { $sum: "$tokensIn" },
                            totalTokensOut: { $sum: "$tokensOut" },
                            totalCacheWrites: { $sum: "$cacheWrites" },
                            totalCacheReads: { $sum: "$cacheReads" },
                            totalContextTokens: { $sum: "$contextTokens" },
                            totalCost: { $sum: "$cost" },
                            avgDuration: { $avg: "$duration" },
                            minDuration: { $min: "$duration" },
                            maxDuration: { $max: "$duration" },
                            firstTimestamp: { $min: "$timestamp" },
                            lastTimestamp: { $max: "$timestamp" },
                        },
                    },
                    { $sort: { lastTimestamp: -1 } }, // Explicitly type -1
                    { $skip: skip },
                    { $limit: limit },
                ];
                return await UsageMetric_1.default.aggregate(pipeline);
            }
            else {
                // Simple find query with pagination
                return await UsageMetric_1.default.find(query)
                    .sort({ timestamp: -1 })
                    .skip(skip)
                    .limit(limit);
            }
        }
        catch (error) {
            logger_1.default.error(`Error retrieving metrics: ${error}`);
            throw error;
        }
    }
    /**
     * Get usage summary for a specific time period
     */
    async getUsageSummary({ startDate, endDate, dimensions, }) {
        try {
            const query = {
                timestamp: {
                    $gte: startDate,
                    $lte: endDate,
                },
            };
            // Add dimension filters
            if (dimensions) {
                for (const [key, value] of Object.entries(dimensions)) {
                    query[`dimensions.${key}`] = value;
                }
            }
            const pipeline = [
                { $match: query },
                {
                    $group: {
                        _id: null,
                        totalTokensIn: { $sum: "$tokensIn" },
                        totalTokensOut: { $sum: "$tokensOut" },
                        totalCacheWrites: { $sum: "$cacheWrites" },
                        totalCacheReads: { $sum: "$cacheReads" },
                        totalContextTokens: { $sum: "$contextTokens" },
                        totalCost: { $sum: "$cost" },
                        totalApiCalls: {
                            $sum: {
                                $cond: [{ $eq: ["$metricType", UsageMetric_1.MetricType.API_CALL] }, 1, 0],
                            },
                        },
                        totalTasks: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$metricType", UsageMetric_1.MetricType.TASK_EXECUTION] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        avgTaskDuration: {
                            $avg: {
                                $cond: [
                                    { $eq: ["$metricType", UsageMetric_1.MetricType.TASK_EXECUTION] },
                                    "$duration",
                                    null,
                                ],
                            },
                        },
                        uniqueAgents: { $addToSet: "$dimensions.agentId" },
                        uniqueModels: { $addToSet: "$dimensions.modelId" },
                        uniqueProjects: { $addToSet: "$dimensions.projectId" },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        totalTokensIn: 1,
                        totalTokensOut: 1,
                        totalCacheWrites: 1,
                        totalCacheReads: 1,
                        totalContextTokens: 1,
                        totalCost: 1,
                        totalApiCalls: 1,
                        totalTasks: 1,
                        avgTaskDuration: 1,
                        uniqueAgentCount: { $size: "$uniqueAgents" },
                        uniqueModelCount: { $size: "$uniqueModels" },
                        uniqueProjectCount: { $size: "$uniqueProjects" },
                    },
                },
            ];
            const results = await UsageMetric_1.default.aggregate(pipeline);
            return (results[0] || {
                totalTokensIn: 0,
                totalTokensOut: 0,
                totalCacheWrites: 0,
                totalCacheReads: 0,
                totalContextTokens: 0,
                totalCost: 0,
                totalApiCalls: 0,
                totalTasks: 0,
                avgTaskDuration: 0,
                uniqueAgentCount: 0,
                uniqueModelCount: 0,
                uniqueProjectCount: 0,
            });
        }
        catch (error) {
            logger_1.default.error(`Error retrieving usage summary: ${error}`);
            throw error;
        }
    }
    /**
     * Get time series data for a specific metric
     */
    async getTimeSeriesData({ metricName, startDate, endDate, interval = "day", dimensions, }) {
        try {
            const query = {
                timestamp: {
                    $gte: startDate,
                    $lte: endDate,
                },
            };
            // Add dimension filters
            if (dimensions) {
                for (const [key, value] of Object.entries(dimensions)) {
                    query[`dimensions.${key}`] = value;
                }
            }
            // Define date grouping based on interval
            let dateGroup = {};
            switch (interval) {
                case "hour":
                    dateGroup = {
                        year: { $year: "$timestamp" },
                        month: { $month: "$timestamp" },
                        day: { $dayOfMonth: "$timestamp" },
                        hour: { $hour: "$timestamp" },
                    };
                    break;
                case "day":
                    dateGroup = {
                        year: { $year: "$timestamp" },
                        month: { $month: "$timestamp" },
                        day: { $dayOfMonth: "$timestamp" },
                    };
                    break;
                case "week":
                    dateGroup = {
                        year: { $year: "$timestamp" },
                        week: { $week: "$timestamp" },
                    };
                    break;
                case "month":
                    dateGroup = {
                        year: { $year: "$timestamp" },
                        month: { $month: "$timestamp" },
                    };
                    break;
            }
            // Define metric aggregation
            let metricAggregation = {};
            switch (metricName) {
                case "tokensIn":
                case "tokensOut":
                case "cacheWrites":
                case "cacheReads":
                case "contextTokens":
                case "cost":
                    metricAggregation = { $sum: `$${metricName}` };
                    break;
                case "duration":
                    metricAggregation = { $avg: "$duration" };
                    break;
                case "apiCalls":
                    metricAggregation = {
                        $sum: {
                            $cond: [{ $eq: ["$metricType", UsageMetric_1.MetricType.API_CALL] }, 1, 0],
                        },
                    };
                    break;
                case "tasks":
                    metricAggregation = {
                        $sum: {
                            $cond: [
                                { $eq: ["$metricType", UsageMetric_1.MetricType.TASK_EXECUTION] },
                                1,
                                0,
                            ],
                        },
                    };
                    break;
                default:
                    metricAggregation = { $sum: 1 }; // Default to count
            }
            const pipeline = [
                { $match: query },
                {
                    $group: {
                        _id: dateGroup,
                        value: metricAggregation,
                        timestamp: { $min: "$timestamp" },
                    },
                },
                { $sort: { timestamp: 1 } }, // Explicitly type 1
                {
                    $project: {
                        _id: 0,
                        timestamp: 1,
                        value: 1,
                    },
                },
            ];
            return await UsageMetric_1.default.aggregate(pipeline);
        }
        catch (error) {
            logger_1.default.error(`Error retrieving time series data: ${error}`);
            throw error;
        }
    }
    /**
     * Get top consumers by a specific dimension
     */
    async getTopConsumers({ dimension, metricName = "cost", startDate, endDate, limit = 10, }) {
        try {
            const query = {
                timestamp: {
                    $gte: startDate,
                    $lte: endDate,
                },
            };
            // Ensure the dimension exists
            query[`dimensions.${dimension}Id`] = { $exists: true };
            // Define metric aggregation
            let metricAggregation = {};
            switch (metricName) {
                case "tokensIn":
                case "tokensOut":
                case "cacheWrites":
                case "cacheReads":
                case "contextTokens":
                case "cost":
                    metricAggregation = { $sum: `$${metricName}` };
                    break;
                case "duration":
                    metricAggregation = { $avg: "$duration" };
                    break;
                case "apiCalls":
                    metricAggregation = {
                        $sum: {
                            $cond: [{ $eq: ["$metricType", UsageMetric_1.MetricType.API_CALL] }, 1, 0],
                        },
                    };
                    break;
                case "tasks":
                    metricAggregation = {
                        $sum: {
                            $cond: [
                                { $eq: ["$metricType", UsageMetric_1.MetricType.TASK_EXECUTION] },
                                1,
                                0,
                            ],
                        },
                    };
                    break;
                default:
                    metricAggregation = { $sum: 1 }; // Default to count
            }
            const pipeline = [
                { $match: query },
                {
                    $group: {
                        _id: `$dimensions.${dimension}Id`,
                        name: { $first: `$dimensions.${dimension}Name` },
                        value: metricAggregation,
                        count: { $sum: 1 },
                    },
                },
                { $sort: { value: -1 } }, // Explicitly type -1
                { $limit: limit },
                {
                    $project: {
                        _id: 0,
                        id: "$_id",
                        name: 1,
                        value: 1,
                        count: 1,
                    },
                },
            ];
            return await UsageMetric_1.default.aggregate(pipeline);
        }
        catch (error) {
            logger_1.default.error(`Error retrieving top consumers: ${error}`);
            throw error;
        }
    }
}
exports.default = new UsageMetricsService();
//# sourceMappingURL=UsageMetricsService.js.map