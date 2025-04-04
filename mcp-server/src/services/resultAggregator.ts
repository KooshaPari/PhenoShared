import { v4 as uuidv4 } from 'uuid';
import { RedisClientType } from 'redis';
import logger from '../utils/logger';

// Result types
export enum ResultType {
  TEXT = 'text',
  CODE = 'code',
  JSON = 'json',
  IMAGE = 'image',
  AUDIO = 'audio',
  VIDEO = 'video',
  FILE = 'file',
  ERROR = 'error',
}

// Result interface
export interface Result {
  id: string;
  task_id: string;
  agent_id: string;
  type: ResultType;
  content: any;
  metadata?: Record<string, any>;
  created_at: string;
}

// Aggregated result interface
export interface AggregatedResult {
  id: string;
  task_ids: string[];
  agent_ids: string[];
  results: Result[];
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

// Result Aggregator class
export class ResultAggregator {
  private redisClient: RedisClientType;
  
  constructor(redisClient: RedisClientType) {
    this.redisClient = redisClient;
    logger.info('Result Aggregator initialized');
  }
  
  // Store a result
  public async storeResult(result: Partial<Result>): Promise<Result> {
    const resultId = result.id || `result-${uuidv4()}`;
    const now = new Date().toISOString();
    
    const completeResult: Result = {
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
    
    logger.info(`Result stored: ${resultId} for task ${completeResult.task_id}`);
    return completeResult;
  }
  
  // Get a result by ID
  public async getResult(resultId: string): Promise<Result | null> {
    const result = await this.redisClient.hGetAll(`result:${resultId}`);
    
    if (!result || Object.keys(result).length === 0) {
      return null;
    }
    
    // Parse JSON fields
    if (result.content) {
      result.content = JSON.parse(result.content as string);
    }
    
    if (result.metadata) {
      result.metadata = JSON.parse(result.metadata as string);
    }
    
    return result as unknown as Result;
  }
  
  // Get results for a task
  public async getResultsForTask(taskId: string): Promise<Result[]> {
    const resultIds = await this.redisClient.sMembers(`task:${taskId}:results`);
    const results: Result[] = [];
    
    for (const resultId of resultIds) {
      const result = await this.getResult(resultId);
      if (result) {
        results.push(result);
      }
    }
    
    return results;
  }
  
  // Get results for an agent
  public async getResultsForAgent(agentId: string): Promise<Result[]> {
    const resultIds = await this.redisClient.sMembers(`agent:${agentId}:results`);
    const results: Result[] = [];
    
    for (const resultId of resultIds) {
      const result = await this.getResult(resultId);
      if (result) {
        results.push(result);
      }
    }
    
    return results;
  }
  
  // Create an aggregated result
  public async createAggregatedResult(taskIds: string[], metadata?: Record<string, any>): Promise<AggregatedResult> {
    const aggregatedId = `aggregated-${uuidv4()}`;
    const now = new Date().toISOString();
    
    // Get results for all tasks
    const allResults: Result[] = [];
    const agentIds = new Set<string>();
    
    for (const taskId of taskIds) {
      const taskResults = await this.getResultsForTask(taskId);
      allResults.push(...taskResults);
      
      // Collect agent IDs
      taskResults.forEach(result => agentIds.add(result.agent_id));
    }
    
    const aggregatedResult: AggregatedResult = {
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
    
    logger.info(`Aggregated result created: ${aggregatedId} for ${taskIds.length} tasks`);
    return aggregatedResult;
  }
  
  // Get an aggregated result by ID
  public async getAggregatedResult(aggregatedId: string): Promise<AggregatedResult | null> {
    const aggregated = await this.redisClient.hGetAll(`aggregated:${aggregatedId}`);
    
    if (!aggregated || Object.keys(aggregated).length === 0) {
      return null;
    }
    
    // Parse JSON fields
    const taskIds = JSON.parse(aggregated.task_ids as string);
    const agentIds = JSON.parse(aggregated.agent_ids as string);
    const resultIds = JSON.parse(aggregated.result_ids as string);
    const metadata = JSON.parse(aggregated.metadata as string);
    
    // Get all results
    const results: Result[] = [];
    
    for (const resultId of resultIds) {
      const result = await this.getResult(resultId);
      if (result) {
        results.push(result);
      }
    }
    
    return {
      id: aggregated.id as string,
      task_ids: taskIds,
      agent_ids: agentIds,
      results: results,
      metadata: metadata,
      created_at: aggregated.created_at as string,
      updated_at: aggregated.updated_at as string,
    };
  }
  
  // Update an aggregated result
  public async updateAggregatedResult(
    aggregatedId: string,
    updates: { taskIds?: string[], metadata?: Record<string, any> }
  ): Promise<AggregatedResult | null> {
    const aggregated = await this.getAggregatedResult(aggregatedId);
    
    if (!aggregated) {
      return null;
    }
    
    const now = new Date().toISOString();
    const updatedTaskIds = updates.taskIds || aggregated.task_ids;
    const updatedMetadata = updates.metadata || aggregated.metadata;
    
    // Get results for all tasks
    const allResults: Result[] = [];
    const agentIds = new Set<string>();
    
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
    
    logger.info(`Aggregated result updated: ${aggregatedId}`);
    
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
  public async deleteResult(resultId: string): Promise<boolean> {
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
    
    logger.info(`Result deleted: ${resultId}`);
    return true;
  }
  
  // Delete an aggregated result
  public async deleteAggregatedResult(aggregatedId: string): Promise<boolean> {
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
    
    logger.info(`Aggregated result deleted: ${aggregatedId}`);
    return true;
  }
}

// Export singleton instance
export const createResultAggregator = (redisClient: RedisClientType): ResultAggregator => {
  return new ResultAggregator(redisClient);
};
