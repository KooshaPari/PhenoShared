import express from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { UserRole } from '../models/User';
import {
  getAllClients,
  getClientById,
  registerClient,
  startClient,
  stopClient,
  restartClient,
  removeClient,
  getClientStatus,
  updateClientHeartbeat,
  launchClient
} from '../controllers/clientController';

const router = express.Router();

// Get all clients
router.get('/', authenticate, getAllClients);

// Get client by ID
router.get('/:id', authenticate, getClientById);

// Register a new client
router.post('/', authenticate, authorize([UserRole.ADMIN]), registerClient);

// Start a client
router.post('/:id/start', authenticate, authorize([UserRole.ADMIN]), startClient);

// Stop a client
router.post('/:id/stop', authenticate, authorize([UserRole.ADMIN]), stopClient);

// Restart a client
router.post('/:id/restart', authenticate, authorize([UserRole.ADMIN]), restartClient);

// Remove a client
router.delete('/:id', authenticate, authorize([UserRole.ADMIN]), removeClient);

// Get client status
router.get('/:id/status', authenticate, getClientStatus);

// Update client heartbeat
router.post('/:id/heartbeat', authenticate, updateClientHeartbeat);

// Launch a client with specific type
router.post('/launch', authenticate, authorize([UserRole.ADMIN]), launchClient);

export default router;
