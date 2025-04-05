import express from 'express';
import {
  getAllAgents,
  getAgentById,
  createAgent,
  updateAgent,
  deleteAgent,
  updateAgentStatus,
  getAgentStatus,
  updateAgentHeartbeat,
} from '../controllers/agentController';

const router = express.Router();

// GET /api/agents - Get all agents
router.get('/', getAllAgents);

// GET /api/agents/:id - Get agent by ID
router.get('/:id', getAgentById);

// POST /api/agents - Create new agent
router.post('/', createAgent);

// PUT /api/agents/:id - Update agent
router.put('/:id', updateAgent);

// DELETE /api/agents/:id - Delete agent
router.delete('/:id', deleteAgent);

// GET /api/agents/:id/status - Get agent status
router.get('/:id/status', getAgentStatus);

// PUT /api/agents/:id/status - Update agent status
router.put('/:id/status', updateAgentStatus);

// POST /api/agents/:id/heartbeat - Update agent heartbeat
router.post('/:id/heartbeat', updateAgentHeartbeat);

export default router;
