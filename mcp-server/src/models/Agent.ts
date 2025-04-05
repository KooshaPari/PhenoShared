import mongoose, { Document, Schema } from 'mongoose';

// Agent status enum
export enum AgentStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  BUSY = 'busy',
  ERROR = 'error',
}

// Agent interface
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

// Agent schema
const AgentSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(AgentStatus),
      default: AgentStatus.OFFLINE,
    },
    capabilities: {
      type: [String],
      default: [],
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    current_task: {
      type: String,
      default: null,
    },
    last_heartbeat: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  }
);

// Create and export Agent model
export default mongoose.model<IAgent>('Agent', AgentSchema);
