"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DimensionType = exports.MetricType = void 0;
const mongoose_1 = __importStar(require("mongoose"));
// Define metric types
var MetricType;
(function (MetricType) {
    MetricType["TOKEN_USAGE"] = "token_usage";
    MetricType["API_CALL"] = "api_call";
    MetricType["TASK_EXECUTION"] = "task_execution";
    MetricType["AGENT_ACTIVITY"] = "agent_activity";
    MetricType["WORKFLOW_EXECUTION"] = "workflow_execution";
})(MetricType || (exports.MetricType = MetricType = {}));
// Define dimension types for grouping and filtering
var DimensionType;
(function (DimensionType) {
    DimensionType["PROJECT"] = "project";
    DimensionType["SESSION"] = "session";
    DimensionType["AGENT"] = "agent";
    DimensionType["MODEL"] = "model";
    DimensionType["ROLE"] = "role";
    DimensionType["USER"] = "user";
    DimensionType["ORGANIZATION"] = "organization";
    DimensionType["WORKFLOW"] = "workflow";
    DimensionType["THREAD"] = "thread";
})(DimensionType || (exports.DimensionType = DimensionType = {}));
// Schema for usage metrics
const UsageMetricSchema = new mongoose_1.Schema({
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
        type: mongoose_1.Schema.Types.Mixed,
        default: {},
    },
}, {
    timestamps: {
        createdAt: 'created_at',
        updatedAt: 'updated_at',
    },
});
// Create indexes for common query patterns
UsageMetricSchema.index({ timestamp: -1 });
UsageMetricSchema.index({ metricType: 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.projectId': 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.agentId': 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.modelId': 1, timestamp: -1 });
UsageMetricSchema.index({ 'dimensions.organizationId': 1, timestamp: -1 });
// Create and export UsageMetric model
exports.default = mongoose_1.default.model('UsageMetric', UsageMetricSchema);
//# sourceMappingURL=UsageMetric.js.map