import mongoose, { Document } from 'mongoose';
export declare enum MetricType {
    TOKEN_USAGE = "token_usage",
    API_CALL = "api_call",
    TASK_EXECUTION = "task_execution",
    AGENT_ACTIVITY = "agent_activity",
    WORKFLOW_EXECUTION = "workflow_execution"
}
export declare enum DimensionType {
    PROJECT = "project",
    SESSION = "session",
    AGENT = "agent",
    MODEL = "model",
    ROLE = "role",
    USER = "user",
    ORGANIZATION = "organization",
    WORKFLOW = "workflow",
    THREAD = "thread"
}
export interface IUsageMetric extends Document {
    timestamp: Date;
    metricType: MetricType;
    tokensIn?: number;
    tokensOut?: number;
    cacheWrites?: number;
    cacheReads?: number;
    contextTokens?: number;
    cost?: number;
    estimatedCost?: number;
    duration?: number;
    startTime?: Date;
    endTime?: Date;
    endpoint?: string;
    statusCode?: number;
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
    created_at: Date;
    updated_at: Date;
}
declare const _default: mongoose.Model<IUsageMetric, {}, {}, {}, mongoose.Document<unknown, {}, IUsageMetric> & IUsageMetric & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
export default _default;
