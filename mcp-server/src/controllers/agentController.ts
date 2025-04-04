import { Request, Response, NextFunction } from 'express';
import Agent, { AgentStatus } from '../models/Agent';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

// Get all agents
export const getAllAgents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agents = await Agent.find();
    res.status(200).json(agents);
  } catch (error) {
    logger.error(`Error getting agents: ${error}`);
    next(error);
  }
};

// Get agent by ID
export const getAgentById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agent = await Agent.findById(req.params.id);
    
    if (!agent) {
      return res.status(404).json({ message: 'Agent not found' });
    }
    
    res.status(200).json(agent);
  } catch (error) {
    logger.error(`Error getting agent: ${error}`);
    next(error);
  }
};

// Create new agent
export const createAgent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, type, capabilities, metadata } = req.body;
    
    const agent = new Agent({
      name,
      type,
      capabilities: capabilities || [],
      metadata: metadata || {},
      status: AgentStatus.OFFLINE,
    });
    
    await agent.save();
    
    logger.info(`Agent created: ${agent._id}`);
    res.status(201).json(agent);
  } catch (error) {
    logger.error(`Error creating agent: ${error}`);
    next(error);
  }
};

// Update agent
export const updateAgent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, type, capabilities, metadata } = req.body;
    
    const agent = await Agent.findById(req.params.id);
    
    if (!agent) {
      return res.status(404).json({ message: 'Agent not found' });
    }
    
    if (name) agent.name = name;
    if (type) agent.type = type;
    if (capabilities) agent.capabilities = capabilities;
    if (metadata) agent.metadata = metadata;
    
    await agent.save();
    
    logger.info(`Agent updated: ${agent._id}`);
    res.status(200).json(agent);
  } catch (error) {
    logger.error(`Error updating agent: ${error}`);
    next(error);
  }
};

// Delete agent
export const deleteAgent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agent = await Agent.findByIdAndDelete(req.params.id);
    
    if (!agent) {
      return res.status(404).json({ message: 'Agent not found' });
    }
    
    logger.info(`Agent deleted: ${req.params.id}`);
    res.status(200).json({ message: 'Agent deleted successfully' });
  } catch (error) {
    logger.error(`Error deleting agent: ${error}`);
    next(error);
  }
};

// Update agent status
export const updateAgentStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = req.body;
    
    if (!Object.values(AgentStatus).includes(status as AgentStatus)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    const agent = await Agent.findById(req.params.id);
    
    if (!agent) {
      return res.status(404).json({ message: 'Agent not found' });
    }
    
    agent.status = status as AgentStatus;
    agent.last_heartbeat = new Date();
    
    await agent.save();
    
    // Publish status update to NATS
    // This would be handled by a messaging service in a real implementation
    
    logger.info(`Agent status updated: ${agent._id} -> ${status}`);
    res.status(200).json(agent);
  } catch (error) {
    logger.error(`Error updating agent status: ${error}`);
    next(error);
  }
};

// Get agent status
export const getAgentStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agent = await Agent.findById(req.params.id);
    
    if (!agent) {
      return res.status(404).json({ message: 'Agent not found' });
    }
    
    res.status(200).json({
      id: agent._id,
      status: agent.status,
      last_heartbeat: agent.last_heartbeat,
      current_task: agent.current_task,
    });
  } catch (error) {
    logger.error(`Error getting agent status: ${error}`);
    next(error);
  }
};

// Update agent heartbeat
export const updateAgentHeartbeat = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agent = await Agent.findById(req.params.id);
    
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
  } catch (error) {
    logger.error(`Error updating agent heartbeat: ${error}`);
    next(error);
  }
};
