import mongoose, { Document, Schema } from 'mongoose';

// Workflow status enum
export enum WorkflowStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

// Step status enum
export enum StepStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

// Step interface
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

// Workflow interface
export interface IWorkflow extends Document {
  name: string;
  description: string;
  status: WorkflowStatus;
  steps: IStep[];
  created_at: Date;
  updated_at: Date;
  created_by: string;
}

// Step schema
const StepSchema: Schema = new Schema(
  {
    id: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(StepStatus),
      default: StepStatus.PENDING,
    },
    agentId: {
      type: String,
    },
    agentType: {
      type: String,
    },
    inputs: {
      type: Schema.Types.Mixed,
      default: {},
    },
    outputs: {
      type: Schema.Types.Mixed,
      default: {},
    },
    nextSteps: {
      type: [String],
      default: [],
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: false }
);

// Workflow schema
const WorkflowSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(WorkflowStatus),
      default: WorkflowStatus.DRAFT,
    },
    steps: {
      type: [StepSchema],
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

// Create and export Workflow model
export default mongoose.model<IWorkflow>('Workflow', WorkflowSchema);
