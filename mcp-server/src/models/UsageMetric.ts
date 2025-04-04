import mongoose, { Document, Schema } from 'mongoose';

// Define metric types
export enum MetricType {
  TOKEN_USAGE = 'token_usage',
  API_CALL = 'api_call',
  TASK_EXECUTION = 'task_execution',
  AGENT_ACTIVITY = 'agent_activity',
  WORKFLOW_EXECUTION = 'workflow_execution',
}

// Define dimension types for grouping and filtering
export enum DimensionType {
  PROJECT = 'project',
  SESSION = 'session',
  AGENT = 'agent',
  MODEL = 'model',
  ROLE = 'role',
  USER = 'user',
  ORGANIZATION = 'organization',
  WORKFLOW = 'workflow',
  THREAD = 'thread',
}

// Interface for usage metrics
export interface IUsageMetric extends Document {
  timestamp: Date;
  metricType: MetricType;
  
  // Token usage metrics
  tokensIn?: number;
  tokensOut?: number;
  cacheWrites?: number;
  cacheReads?: number;
  contextTokens?: number;
  
  // Cost metrics
  cost?: number;
  estimatedCost?: number;
  
  // Time metrics
  duration?: number; // in milliseconds
  startTime?: Date;
  endTime?: Date;
  
  // API call metrics
  endpoint?: string;
  statusCode?: number;
  errorMessage?: string;
  
  // Dimensions for grouping and filtering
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
  
  // Additional metadata
  metadata?: Record<string, any>;
  
  created_at: Date;
  updated_at: Date;
}

// Schema for usage metrics
const UsageMetricSchema: Schema = new Schema(
  {
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    metricType: {
      type: String,
      enum: Object.values(MetricType),
      required: true,
    },
    
    // Token usage metrics
    tokensIn: {
      type: Number,
      min: 0,
    },
    tokensOut: {
      type: Number,
      min: 0,
    },
    cacheWrites: {
      type: Number,
      min: 0,
    },
    cacheReads: {
      type: Number,
      min: 0,
    },
    contextTokens: {
      type: Number,
      min: 0,
    },
    
    // Cost metrics
    cost: {
      type: Number,
      min: 0,
    },
    estimatedCost: {
      type: Number,
      min: 0,
    },
    
    // Time metrics
    duration: {
      type: Number,
      min: 0,
    },
    startTime: {
      type: Date,
    },
    endTime: {
      type: Date,
    },
    
    // API call metrics
    endpoint: {
      type: String,
    },
    statusCode: {
      type: Number,
    },
    errorMessage: {
      type: String,
    },
    
    // Dimensions for grouping and filtering
    dimensions: {
      projectId: {
        type: String,
        index: true,
      },
      sessionId: {
        type: String,
        index: true,
      },
      agentId: {
        type: String,
        index: true,
      },
      modelId: {
        type: String,
        index: true,
      },
      modelName: {
        type: String,
        index: true,
      },
      roleId: {
        type: String,
        index: true,
      },
      userId: {
        type: String,
        index: true,
      },
      organizationId: {
        type: String,
        index: true,
      },
      workflowId: {
        type: String,
        index: true,
      },
      threadId: {
        type: String,
        index: true,
      },
    },
    
    // Additional metadata
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  }
);

// Create indexes for common query patterns
UsageMetricSchema.index({ timestamp: -1 });
UsageMetricSchema.index({ metricType: 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.projectId': 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.agentId': 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.modelId': 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.organizationId': 1, timestamp: -1 });

// Create and export UsageMetric model
export default mongoose.model<IUsageMetric>('UsageMetric', UsageMetricSchema);
