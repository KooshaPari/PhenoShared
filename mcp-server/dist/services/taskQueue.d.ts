import { RedisClientType } from 'redis';
export declare enum TaskPriority {
    HIGH = "high",
    MEDIUM = "medium",
    LOW = "low"
}
export declare enum TaskStatus {
    PENDING = "pending",
    IN_PROGRESS = "in_progress",
    COMPLETED = "completed",
    FAILED = "failed",
    CANCELED = "canceled"
}
export interface Task {
    id: string;
    title: string;
    description: string;
    priority: TaskPriority;
    status: TaskStatus;
    assignee_id?: string;
    creator_id: string;
    created_at: string;
    updated_at: string;
    dependencies?: string[];
    required_capabilities?: string[];
    deadline?: string;
    result?: any;
    error?: string;
}
export declare class TaskQueue {
    private redisClient;
    constructor(redisClient: RedisClientType);
    createTask(taskData: Partial<Task>): Promise<Task>;
    getTask(taskId: string): Promise<Task | null>;
    updateTask(taskId: string, updates: Partial<Task>): Promise<Task | null>;
    assignTask(taskId: string, agentId: string): Promise<Task | null>;
    completeTask(taskId: string, result?: any): Promise<Task | null>;
    failTask(taskId: string, error: string): Promise<Task | null>;
    getNextTask(priority?: TaskPriority): Promise<Task | null>;
    getTasksByStatus(status: TaskStatus): Promise<Task[]>;
    getTasksAssignedToAgent(agentId: string): Promise<Task[]>;
    cancelTask(taskId: string): Promise<Task | null>;
}
export declare const createTaskQueue: (redisClient: RedisClientType) => TaskQueue;
