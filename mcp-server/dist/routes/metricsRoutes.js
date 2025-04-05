"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const UsageMetricsService_1 = __importDefault(require("../services/UsageMetricsService"));
const UsageMetric_1 = require("../models/UsageMetric");
const logger_1 = __importDefault(require("../utils/logger"));
const api_1 = require("../shared/api");
const router = express_1.default.Router();
// GET /api/metrics/summary - Get usage metrics summary
router.get("/summary", auth_1.authenticate, async (req, res) => {
    try {
        const startDate = req.query.startDate
            ? new Date(req.query.startDate)
            : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default to last 30 days
        const endDate = req.query.endDate
            ? new Date(req.query.endDate)
            : new Date();
        // Parse dimensions from query params
        const dimensions = {};
        if (req.query.projectId)
            dimensions.projectId = req.query.projectId;
        if (req.query.agentId)
            dimensions.agentId = req.query.agentId;
        if (req.query.modelId)
            dimensions.modelId = req.query.modelId;
        if (req.query.userId)
            dimensions.userId = req.query.userId;
        if (req.query.organizationId)
            dimensions.organizationId = req.query.organizationId;
        const summary = await UsageMetricsService_1.default.getUsageSummary({
            startDate,
            endDate,
            dimensions: Object.keys(dimensions).length > 0 ? dimensions : undefined,
        });
        res.status(200).json(summary);
    }
    catch (error) {
        logger_1.default.error(`Error getting metrics summary: ${error}`);
        res.status(500).json({ error: "Failed to retrieve metrics summary" });
    }
});
// GET /api/metrics/timeseries - Get time series data for a specific metric
router.get("/timeseries", auth_1.authenticate, async (req, res) => {
    try {
        const { metricName, interval } = req.query;
        if (!metricName) {
            return res.status(400).json({ error: "metricName is required" });
        }
        const startDate = req.query.startDate
            ? new Date(req.query.startDate)
            : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default to last 30 days
        const endDate = req.query.endDate
            ? new Date(req.query.endDate)
            : new Date();
        // Parse dimensions from query params
        const dimensions = {};
        if (req.query.projectId)
            dimensions.projectId = req.query.projectId;
        if (req.query.agentId)
            dimensions.agentId = req.query.agentId;
        if (req.query.modelId)
            dimensions.modelId = req.query.modelId;
        if (req.query.userId)
            dimensions.userId = req.query.userId;
        if (req.query.organizationId)
            dimensions.organizationId = req.query.organizationId;
        const data = await UsageMetricsService_1.default.getTimeSeriesData({
            metricName: metricName,
            startDate,
            endDate,
            interval: interval || "day",
            dimensions: Object.keys(dimensions).length > 0 ? dimensions : undefined,
        });
        res.status(200).json(data);
    }
    catch (error) {
        logger_1.default.error(`Error getting time series data: ${error}`);
        res.status(500).json({ error: "Failed to retrieve time series data" });
    }
});
// GET /api/metrics/top-consumers - Get top consumers by a specific dimension
router.get("/top-consumers", auth_1.authenticate, async (req, res) => {
    try {
        const { dimension, metricName, limit } = req.query;
        if (!dimension) {
            return res.status(400).json({ error: "dimension is required" });
        }
        // Validate dimension
        if (!Object.values(UsageMetric_1.DimensionType).includes(dimension)) {
            return res.status(400).json({
                error: `Invalid dimension. Must be one of: ${Object.values(UsageMetric_1.DimensionType).join(", ")}`,
            });
        }
        const startDate = req.query.startDate
            ? new Date(req.query.startDate)
            : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default to last 30 days
        const endDate = req.query.endDate
            ? new Date(req.query.endDate)
            : new Date();
        const data = await UsageMetricsService_1.default.getTopConsumers({
            dimension: dimension,
            metricName: metricName || "cost",
            startDate,
            endDate,
            limit: limit ? parseInt(limit, 10) : 10,
        });
        res.status(200).json(data);
    }
    catch (error) {
        logger_1.default.error(`Error getting top consumers: ${error}`);
        res.status(500).json({ error: "Failed to retrieve top consumers" });
    }
});
// GET /api/metrics/detailed - Get detailed metrics with filtering and pagination
router.get("/detailed", auth_1.authenticate, async (req, res) => {
    try {
        const { metricType, groupBy, limit, skip } = req.query;
        const startDate = req.query.startDate
            ? new Date(req.query.startDate)
            : undefined;
        const endDate = req.query.endDate
            ? new Date(req.query.endDate)
            : undefined;
        // Parse dimensions from query params
        const dimensions = {};
        if (req.query.projectId)
            dimensions.projectId = req.query.projectId;
        if (req.query.agentId)
            dimensions.agentId = req.query.agentId;
        if (req.query.modelId)
            dimensions.modelId = req.query.modelId;
        if (req.query.userId)
            dimensions.userId = req.query.userId;
        if (req.query.organizationId)
            dimensions.organizationId = req.query.organizationId;
        if (req.query.workflowId)
            dimensions.workflowId = req.query.workflowId;
        if (req.query.threadId)
            dimensions.threadId = req.query.threadId;
        // Parse groupBy fields
        let groupByFields;
        if (groupBy) {
            groupByFields = groupBy.split(",");
        }
        const data = await UsageMetricsService_1.default.getMetrics({
            startDate,
            endDate,
            metricType: metricType,
            dimensions: Object.keys(dimensions).length > 0 ? dimensions : undefined,
            groupBy: groupByFields,
            limit: limit ? parseInt(limit, 10) : 100,
            skip: skip ? parseInt(skip, 10) : 0,
        });
        res.status(200).json(data);
    }
    catch (error) {
        logger_1.default.error(`Error getting detailed metrics: ${error}`);
        res.status(500).json({ error: "Failed to retrieve detailed metrics" });
    }
});
// POST /api/metrics/token-usage - Record token usage metrics
router.post("/token-usage", auth_1.authenticate, async (req, res) => {
    try {
        const { tokensIn, tokensOut, cacheWrites, cacheReads, contextTokens, cost, dimensions, metadata, } = req.body;
        if (tokensIn === undefined ||
            tokensOut === undefined ||
            cost === undefined) {
            return res.status(400).json({
                error: "tokensIn, tokensOut, and cost are required fields",
            });
        }
        const metric = await UsageMetricsService_1.default.recordTokenUsage({
            tokensIn,
            tokensOut,
            cacheWrites,
            cacheReads,
            contextTokens,
            cost,
            dimensions,
            metadata,
        });
        res.status(201).json(metric);
    }
    catch (error) {
        logger_1.default.error(`Error recording token usage: ${error}`);
        res.status(500).json({ error: "Failed to record token usage" });
    }
});
// POST /api/metrics/api-call - Record API call metrics
router.post("/api-call", auth_1.authenticate, async (req, res) => {
    try {
        const { endpoint, statusCode, duration, errorMessage, dimensions, metadata, } = req.body;
        if (!endpoint || duration === undefined) {
            return res.status(400).json({
                error: "endpoint and duration are required fields",
            });
        }
        const metric = await UsageMetricsService_1.default.recordApiCall({
            endpoint,
            statusCode,
            duration,
            errorMessage,
            dimensions,
            metadata,
        });
        res.status(201).json(metric);
    }
    catch (error) {
        logger_1.default.error(`Error recording API call: ${error}`);
        res.status(500).json({ error: "Failed to record API call" });
    }
});
// POST /api/metrics/task-execution - Record task execution metrics
router.post("/task-execution", auth_1.authenticate, async (req, res) => {
    try {
        const { startTime, endTime, duration, tokensIn, tokensOut, cacheWrites, cacheReads, contextTokens, cost, dimensions, metadata, } = req.body;
        if (!startTime || !endTime) {
            return res.status(400).json({
                error: "startTime and endTime are required fields",
            });
        }
        const metric = await UsageMetricsService_1.default.recordTaskExecution({
            startTime: new Date(startTime),
            endTime: new Date(endTime),
            duration,
            tokensIn,
            tokensOut,
            cacheWrites,
            cacheReads,
            contextTokens,
            cost,
            dimensions,
            metadata,
        });
        res.status(201).json(metric);
    }
    catch (error) {
        logger_1.default.error(`Error recording task execution: ${error}`);
        res.status(500).json({ error: "Failed to record task execution" });
    }
});
// GET /api/metrics/cost-projection - Project cost for a task
router.get("/cost-projection", auth_1.authenticate, async (req, res) => {
    try {
        const { modelId, estimatedTokensIn, estimatedTokensOut, estimatedCacheWrites, estimatedCacheReads, } = req.query;
        if (!modelId || !estimatedTokensIn || !estimatedTokensOut) {
            return res.status(400).json({
                error: "modelId, estimatedTokensIn, and estimatedTokensOut are required fields",
            });
        }
        // Get model info from our shared model info map
        const modelInfo = api_1.modelInfoMap[modelId] || {
            supportsPromptCache: true,
            inputPrice: 3.0, // $3 per million tokens (default if model not found)
            outputPrice: 15.0, // $15 per million tokens
            cacheWritesPrice: 3.75, // $3.75 per million tokens
            cacheReadsPrice: 0.3, // $0.30 per million tokens
        };
        const projectedCost = UsageMetricsService_1.default.projectCost(modelInfo, parseInt(estimatedTokensIn, 10), parseInt(estimatedTokensOut, 10), estimatedCacheWrites ? parseInt(estimatedCacheWrites, 10) : 0, estimatedCacheReads ? parseInt(estimatedCacheReads, 10) : 0);
        res.status(200).json({ projectedCost });
    }
    catch (error) {
        logger_1.default.error(`Error projecting cost: ${error}`);
        res.status(500).json({ error: "Failed to project cost" });
    }
});
exports.default = router;
//# sourceMappingURL=metricsRoutes.js.map