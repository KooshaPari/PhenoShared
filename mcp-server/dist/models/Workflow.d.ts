import mongoose, { Document } from 'mongoose';
export declare enum WorkflowStatus {
    DRAFT = "draft",
    ACTIVE = "active",
    PAUSED = "paused",
    COMPLETED = "completed",
    FAILED = "failed"
}
export declare enum StepStatus {
    PENDING = "pending",
    RUNNING = "running",
    COMPLETED = "completed",
    FAILED = "failed"
}
export interface IStep {
    id: string;
    name: string;
    description: string;
    status: StepStatus;
    agentId?: string;
    agentType?: string;
    inputs?: Record<string, any>;
    outputs?: Record<string, any>;
    nextSteps: string[];
    metadata?: Record<string, any>;
}
export interface IWorkflow extends Document {
    name: string;
    description: string;
    status: WorkflowStatus;
    steps: IStep[];
    created_at: Date;
    updated_at: Date;
    created_by: string;
}
declare const _default: mongoose.Model<IWorkflow, {}, {}, {}, mongoose.Document<unknown, {}, IWorkflow> & IWorkflow & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
export default _default;
