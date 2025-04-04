import mongoose, { Document } from 'mongoose';
export declare enum ProjectStatus {
    DRAFT = "draft",
    ACTIVE = "active",
    COMPLETED = "completed",
    ON_HOLD = "on_hold",
    ARCHIVED = "archived"
}
export declare enum TaskStatus {
    NOT_STARTED = "not_started",
    IN_PROGRESS = "in_progress",
    COMPLETED = "completed",
    BLOCKED = "blocked"
}
export interface ITask {
    id: string;
    name: string;
    description: string;
    status: TaskStatus;
    assignedAgents: string[];
    dependencies: string[];
    duration: number;
    startDate?: Date;
    endDate?: Date;
    progress: number;
    metadata?: Record<string, any>;
}
export interface IProject extends Document {
    name: string;
    description: string;
    status: ProjectStatus;
    startDate: Date;
    endDate: Date;
    team: string[];
    tasks: ITask[];
    created_at: Date;
    updated_at: Date;
    created_by: string;
}
declare const _default: mongoose.Model<IProject, {}, {}, {}, mongoose.Document<unknown, {}, IProject> & IProject & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
export default _default;
