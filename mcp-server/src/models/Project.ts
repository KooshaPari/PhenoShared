import mongoose, { Document, Schema } from 'mongoose';

// Project status enum
export enum ProjectStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  ON_HOLD = 'on_hold',
  ARCHIVED = 'archived',
}

// Task status enum
export enum TaskStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  BLOCKED = 'blocked',
}

// Task interface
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

// Project interface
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

// Task schema
const TaskSchema: Schema = new Schema(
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
      enum: Object.values(TaskStatus),
      default: TaskStatus.NOT_STARTED,
    },
    assignedAgents: {
      type: [String],
      default: [],
    },
    dependencies: {
      type: [String],
      default: [],
    },
    duration: {
      type: Number,
      required: true,
      min: 0,
    },
    startDate: {
      type: Date,
    },
    endDate: {
      type: Date,
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: false }
);

// Project schema
const ProjectSchema: Schema = new Schema(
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
      enum: Object.values(ProjectStatus),
      default: ProjectStatus.DRAFT,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    team: {
      type: [String],
      required: true,
    },
    tasks: {
      type: [TaskSchema],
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

// Create and export Project model
export default mongoose.model<IProject>('Project', ProjectSchema);
