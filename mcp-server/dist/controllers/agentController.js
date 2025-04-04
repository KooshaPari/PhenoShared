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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateAgentHeartbeat = exports.getAgentStatus = exports.updateAgentStatus = exports.deleteAgent = exports.updateAgent = exports.createAgent = exports.getAgentById = exports.getAllAgents = void 0;
const Agent_1 = __importStar(require("../models/Agent"));
const logger_1 = __importDefault(require("../utils/logger"));
// Get all agents
const getAllAgents = async (req, res, next) => {
    try {
        const agents = await Agent_1.default.find();
        res.status(200).json(agents);
    }
    catch (error) {
        logger_1.default.error(`Error getting agents: ${error}`);
        next(error);
    }
};
exports.getAllAgents = getAllAgents;
// Get agent by ID
const getAgentById = async (req, res, next) => {
    try {
        const agent = await Agent_1.default.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ message: 'Agent not found' });
        }
        res.status(200).json(agent);
    }
    catch (error) {
        logger_1.default.error(`Error getting agent: ${error}`);
        next(error);
    }
};
exports.getAgentById = getAgentById;
// Create new agent
const createAgent = async (req, res, next) => {
    try {
        const { name, type, capabilities, metadata } = req.body;
        const agent = new Agent_1.default({
            name,
            type,
            capabilities: capabilities || [],
            metadata: metadata || {},
            status: Agent_1.AgentStatus.OFFLINE,
        });
        await agent.save();
        logger_1.default.info(`Agent created: ${agent._id}`);
        res.status(201).json(agent);
    }
    catch (error) {
        logger_1.default.error(`Error creating agent: ${error}`);
        next(error);
    }
};
exports.createAgent = createAgent;
// Update agent
const updateAgent = async (req, res, next) => {
    try {
        const { name, type, capabilities, metadata } = req.body;
        const agent = await Agent_1.default.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ message: 'Agent not found' });
        }
        if (name)
            agent.name = name;
        if (type)
            agent.type = type;
        if (capabilities)
            agent.capabilities = capabilities;
        if (metadata)
            agent.metadata = metadata;
        await agent.save();
        logger_1.default.info(`Agent updated: ${agent._id}`);
        res.status(200).json(agent);
    }
    catch (error) {
        logger_1.default.error(`Error updating agent: ${error}`);
        next(error);
    }
};
exports.updateAgent = updateAgent;
// Delete agent
const deleteAgent = async (req, res, next) => {
    try {
        const agent = await Agent_1.default.findByIdAndDelete(req.params.id);
        if (!agent) {
            return res.status(404).json({ message: 'Agent not found' });
        }
        logger_1.default.info(`Agent deleted: ${req.params.id}`);
        res.status(200).json({ message: 'Agent deleted successfully' });
    }
    catch (error) {
        logger_1.default.error(`Error deleting agent: ${error}`);
        next(error);
    }
};
exports.deleteAgent = deleteAgent;
// Update agent status
const updateAgentStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!Object.values(Agent_1.AgentStatus).includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }
        const agent = await Agent_1.default.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ message: 'Agent not found' });
        }
        agent.status = status;
        agent.last_heartbeat = new Date();
        await agent.save();
        // Publish status update to NATS
        // This would be handled by a messaging service in a real implementation
        logger_1.default.info(`Agent status updated: ${agent._id} -> ${status}`);
        res.status(200).json(agent);
    }
    catch (error) {
        logger_1.default.error(`Error updating agent status: ${error}`);
        next(error);
    }
};
exports.updateAgentStatus = updateAgentStatus;
// Get agent status
const getAgentStatus = async (req, res, next) => {
    try {
        const agent = await Agent_1.default.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ message: 'Agent not found' });
        }
        res.status(200).json({
            id: agent._id,
            status: agent.status,
            last_heartbeat: agent.last_heartbeat,
            current_task: agent.current_task,
        });
    }
    catch (error) {
        logger_1.default.error(`Error getting agent status: ${error}`);
        next(error);
    }
};
exports.getAgentStatus = getAgentStatus;
// Update agent heartbeat
const updateAgentHeartbeat = async (req, res, next) => {
    try {
        const agent = await Agent_1.default.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ message: 'Agent not found' });
        }
        agent.last_heartbeat = new Date();
        await agent.save();
        res.status(200).json({
            id: agent._id,
            status: agent.status,
            last_heartbeat: agent.last_heartbeat,
        });
    }
    catch (error) {
        logger_1.default.error(`Error updating agent heartbeat: ${error}`);
        next(error);
    }
};
exports.updateAgentHeartbeat = updateAgentHeartbeat;
//# sourceMappingURL=agentController.js.map