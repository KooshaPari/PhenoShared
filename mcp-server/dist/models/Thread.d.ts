import mongoose, { Document } from 'mongoose';
export declare enum ThreadStatus {
    ACTIVE = "active",
    INACTIVE = "inactive",
    ARCHIVED = "archived"
}
export interface IMessage {
    sender_id: string;
    content: string;
    timestamp: Date;
    metadata?: Record<string, any>;
}
export interface IThread extends Document {
    title: string;
    status: ThreadStatus;
    participants: string[];
    messages: IMessage[];
    created_at: Date;
    updated_at: Date;
    created_by: string;
}
declare const _default: mongoose.Model<IThread, {}, {}, {}, mongoose.Document<unknown, {}, IThread> & IThread & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
export default _default;
