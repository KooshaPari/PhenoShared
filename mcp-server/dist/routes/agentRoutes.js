"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const agentController_1 = require("../controllers/agentController");
const router = express_1.default.Router();
// GET /api/agents - Get all agents
router.get('/', agentController_1.getAllAgents);
// GET /api/agents/:id - Get agent by ID
router.get('/:id', agentController_1.getAgentById);
// POST /api/agents - Create new agent
router.post('/', agentController_1.createAgent);
// PUT /api/agents/:id - Update agent
router.put('/:id', agentController_1.updateAgent);
// DELETE /api/agents/:id - Delete agent
router.delete('/:id', agentController_1.deleteAgent);
// GET /api/agents/:id/status - Get agent status
router.get('/:id/status', agentController_1.getAgentStatus);
// PUT /api/agents/:id/status - Update agent status
router.put('/:id/status', agentController_1.updateAgentStatus);
// POST /api/agents/:id/heartbeat - Update agent heartbeat
router.post('/:id/heartbeat', agentController_1.updateAgentHeartbeat);
exports.default = router;
//# sourceMappingURL=agentRoutes.js.map