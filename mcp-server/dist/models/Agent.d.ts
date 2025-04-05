import mongoose, { Document } from 'mongoose';
export declare enum AgentStatus {
    ONLINE = "online",
    OFFLINE = "offline",
    BUSY = "busy",
    ERROR = "error"
}
export interface IAgent extends Document {
    name: string;
    type: string;
    status: AgentStatus;
    capabilities: string[];
    metadata: Record<string, any>;
    current_task?: string;
    last_heartbeat: Date;
    created_at: Date;
    updated_at: Date;
}
declare const _default: mongoose.Model<IAgent, {}, {}, {}, mongoose.Document<unknown, {}, IAgent> & IAgent & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
export default _default;
