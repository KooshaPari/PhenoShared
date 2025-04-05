import { RedisClientType } from 'redis';
export declare enum ResultType {
    TEXT = "text",
    CODE = "code",
    JSON = "json",
    IMAGE = "image",
    AUDIO = "audio",
    VIDEO = "video",
    FILE = "file",
    ERROR = "error"
}
export interface Result {
    id: string;
    task_id: string;
    agent_id: string;
    type: ResultType;
    content: any;
    metadata?: Record<string, any>;
    created_at: string;
}
export interface AggregatedResult {
    id: string;
    task_ids: string[];
    agent_ids: string[];
    results: Result[];
    metadata?: Record<string, any>;
    created_at: string;
    updated_at: string;
}
export declare class ResultAggregator {
    private redisClient;
    constructor(redisClient: RedisClientType);
    storeResult(result: Partial<Result>): Promise<Result>;
    getResult(resultId: string): Promise<Result | null>;
    getResultsForTask(taskId: string): Promise<Result[]>;
    getResultsForAgent(agentId: string): Promise<Result[]>;
    createAggregatedResult(taskIds: string[], metadata?: Record<string, any>): Promise<AggregatedResult>;
    getAggregatedResult(aggregatedId: string): Promise<AggregatedResult | null>;
    updateAggregatedResult(aggregatedId: string, updates: {
        taskIds?: string[];
        metadata?: Record<string, any>;
    }): Promise<AggregatedResult | null>;
    deleteResult(resultId: string): Promise<boolean>;
    deleteAggregatedResult(aggregatedId: string): Promise<boolean>;
}
export declare const createResultAggregator: (redisClient: RedisClientType) => ResultAggregator;
