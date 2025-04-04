import mongoose, { Document, Schema } from 'mongoose';

// Thread status enum
export enum ThreadStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  ARCHIVED = 'archived',
}

// Message interface
export interface IMessage {
  sender_id: string;
  content: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

// Thread interface
export interface IThread extends Document {
  title: string;
  status: ThreadStatus;
  participants: string[];
  messages: IMessage[];
  created_at: Date;
  updated_at: Date;
  created_by: string;
}

// Message schema
const MessageSchema: Schema = new Schema(
  {
    sender_id: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: true }
);

// Thread schema
const ThreadSchema: Schema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(ThreadStatus),
      default: ThreadStatus.ACTIVE,
    },
    participants: {
      type: [String],
      required: true,
    },
    messages: {
      type: [MessageSchema],
      default: [],
    },
    created_by: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  }
);

// Create and export Thread model
export default mongoose.model<IThread>('Thread', ThreadSchema);
