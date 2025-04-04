"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createResultAggregator = exports.ResultAggregator = exports.ResultType = void 0;
const uuid_1 = require("uuid");
const logger_1 = __importDefault(require("../utils/logger"));
// Result types
var ResultType;
(function (ResultType) {
    ResultType["TEXT"] = "text";
    ResultType["CODE"] = "code";
    ResultType["JSON"] = "json";
    ResultType["IMAGE"] = "image";
    ResultType["AUDIO"] = "audio";
    ResultType["VIDEO"] = "video";
    ResultType["FILE"] = "file";
    ResultType["ERROR"] = "error";
})(ResultType || (exports.ResultType = ResultType = {}));
// Result Aggregator class
class ResultAggregator {
    constructor(redisClient) {
        this.redisClient = redisClient;
        logger_1.default.info('Result Aggregator initialized');
    }
    // Store a result
    async storeResult(result) {
        const resultId = result.id || `result-${(0, uuid_1.v4)()}`;
        const now = new Date().toISOString();
        const completeResult = {
            id: resultId,
            task_id: result.task_id || 'unknown',
            agent_id: result.agent_id || 'unknown',
            type: result.type || ResultType.TEXT,
            content: result.content,
            metadata: result.metadata || {},
            created_at: now,
        };
        // Store result in Redis
        await this.redisClient.hSet(`result:${resultId}`, {
            ...completeResult,
            content: JSON.stringify(completeResult.content),
            metadata: JSON.stringify(completeResult.metadata),
        });
        // Add result to task's result set
        await this.redisClient.sAdd(`task:${completeResult.task_id}:results`, resultId);
        // Add result to agent's result set
        await this.redisClient.sAdd(`agent:${completeResult.agent_id}:results`, resultId);
        logger_1.default.info(`Result stored: ${resultId} for task ${completeResult.task_id}`);
        return completeResult;
    }
    // Get a result by ID
    async getResult(resultId) {
        const result = await this.redisClient.hGetAll(`result:${resultId}`);
        if (!result || Object.keys(result).length === 0) {
            return null;
        }
        // Parse JSON fields
        if (result.content) {
            result.content = JSON.parse(result.content);
        }
        if (result.metadata) {
            result.metadata = JSON.parse(result.metadata);
        }
        return result;
    }
    // Get results for a task
    async getResultsForTask(taskId) {
        const resultIds = await this.redisClient.sMembers(`task:${taskId}:results`);
        const results = [];
        for (const resultId of resultIds) {
            const result = await this.getResult(resultId);
            if (result) {
                results.push(result);
            }
        }
        return results;
    }
    // Get results for an agent
    async getResultsForAgent(agentId) {
        const resultIds = await this.redisClient.sMembers(`agent:${agentId}:results`);
        const results = [];
        for (const resultId of resultIds) {
            const result = await this.getResult(resultId);
            if (result) {
                results.push(result);
            }
        }
        return results;
    }
    // Create an aggregated result
    async createAggregatedResult(taskIds, metadata) {
        const aggregatedId = `aggregated-${(0, uuid_1.v4)()}`;
        const now = new Date().toISOString();
        // Get results for all tasks
        const allResults = [];
        const agentIds = new Set();
        for (const taskId of taskIds) {
            const taskResults = await this.getResultsForTask(taskId);
            allResults.push(...taskResults);
            // Collect agent IDs
            taskResults.forEach(result => agentIds.add(result.agent_id));
        }
        const aggregatedResult = {
            id: aggregatedId,
            task_ids: taskIds,
            agent_ids: Array.from(agentIds),
            results: allResults,
            metadata: metadata || {},
            created_at: now,
            updated_at: now,
        };
        // Store aggregated result in Redis
        await this.redisClient.hSet(`aggregated:${aggregatedId}`, {
            id: aggregatedId,
            task_ids: JSON.stringify(taskIds),
            agent_ids: JSON.stringify(Array.from(agentIds)),
            result_ids: JSON.stringify(allResults.map(r => r.id)),
            metadata: JSON.stringify(metadata || {}),
            created_at: now,
            updated_at: now,
        });
        // Add aggregated result to each task's aggregated set
        for (const taskId of taskIds) {
            await this.redisClient.sAdd(`task:${taskId}:aggregated`, aggregatedId);
        }
        logger_1.default.info(`Aggregated result created: ${aggregatedId} for ${taskIds.length} tasks`);
        return aggregatedResult;
    }
    // Get an aggregated result by ID
    async getAggregatedResult(aggregatedId) {
        const aggregated = await this.redisClient.hGetAll(`aggregated:${aggregatedId}`);
        if (!aggregated || Object.keys(aggregated).length === 0) {
            return null;
        }
        // Parse JSON fields
        const taskIds = JSON.parse(aggregated.task_ids);
        const agentIds = JSON.parse(aggregated.agent_ids);
        const resultIds = JSON.parse(aggregated.result_ids);
        const metadata = JSON.parse(aggregated.metadata);
        // Get all results
        const results = [];
        for (const resultId of resultIds) {
            const result = await this.getResult(resultId);
            if (result) {
                results.push(result);
            }
        }
        return {
            id: aggregated.id,
            task_ids: taskIds,
            agent_ids: agentIds,
            results: results,
            metadata: metadata,
            created_at: aggregated.created_at,
            updated_at: aggregated.updated_at,
        };
    }
    // Update an aggregated result
    async updateAggregatedResult(aggregatedId, updates) {
        const aggregated = await this.getAggregatedResult(aggregatedId);
        if (!aggregated) {
            return null;
        }
        const now = new Date().toISOString();
        const updatedTaskIds = updates.taskIds || aggregated.task_ids;
        const updatedMetadata = updates.metadata || aggregated.metadata;
        // Get results for all tasks
        const allResults = [];
        const agentIds = new Set();
        for (const taskId of updatedTaskIds) {
            const taskResults = await this.getResultsForTask(taskId);
            allResults.push(...taskResults);
            // Collect agent IDs
            taskResults.forEach(result => agentIds.add(result.agent_id));
        }
        // Update aggregated result in Redis
        await this.redisClient.hSet(`aggregated:${aggregatedId}`, {
            task_ids: JSON.stringify(updatedTaskIds),
            agent_ids: JSON.stringify(Array.from(agentIds)),
            result_ids: JSON.stringify(allResults.map(r => r.id)),
            metadata: JSON.stringify(updatedMetadata),
            updated_at: now,
        });
        // Update task associations
        // Remove from old tasks that are no longer included
        const removedTaskIds = aggregated.task_ids.filter(id => !updatedTaskIds.includes(id));
        for (const taskId of removedTaskIds) {
            await this.redisClient.sRem(`task:${taskId}:aggregated`, aggregatedId);
        }
        // Add to new tasks
        const addedTaskIds = updatedTaskIds.filter(id => !aggregated.task_ids.includes(id));
        for (const taskId of addedTaskIds) {
            await this.redisClient.sAdd(`task:${taskId}:aggregated`, aggregatedId);
        }
        logger_1.default.info(`Aggregated result updated: ${aggregatedId}`);
        return {
            ...aggregated,
            task_ids: updatedTaskIds,
            agent_ids: Array.from(agentIds),
            results: allResults,
            metadata: updatedMetadata,
            updated_at: now,
        };
    }
    // Delete a result
    async deleteResult(resultId) {
        const result = await this.getResult(resultId);
        if (!result) {
            return false;
        }
        // Remove result from Redis
        await this.redisClient.del(`result:${resultId}`);
        // Remove result from task's result set
        await this.redisClient.sRem(`task:${result.task_id}:results`, resultId);
        // Remove result from agent's result set
        await this.redisClient.sRem(`agent:${result.agent_id}:results`, resultId);
        logger_1.default.info(`Result deleted: ${resultId}`);
        return true;
    }
    // Delete an aggregated result
    async deleteAggregatedResult(aggregatedId) {
        const aggregated = await this.getAggregatedResult(aggregatedId);
        if (!aggregated) {
            return false;
        }
        // Remove aggregated result from Redis
        await this.redisClient.del(`aggregated:${aggregatedId}`);
        // Remove aggregated result from each task's aggregated set
        for (const taskId of aggregated.task_ids) {
            await this.redisClient.sRem(`task:${taskId}:aggregated`, aggregatedId);
        }
        logger_1.default.info(`Aggregated result deleted: ${aggregatedId}`);
        return true;
    }
}
exports.ResultAggregator = ResultAggregator;
// Export singleton instance
const createResultAggregator = (redisClient) => {
    return new ResultAggregator(redisClient);
};
exports.createResultAggregator = createResultAggregator;
//# sourceMappingURL=resultAggregator.js.map