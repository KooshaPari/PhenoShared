"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const User_1 = require("../models/User");
const clientController_1 = require("../controllers/clientController");
const router = express_1.default.Router();
// Get all clients
router.get('/', auth_1.authenticate, clientController_1.getAllClients);
// Get client by ID
router.get('/:id', auth_1.authenticate, clientController_1.getClientById);
// Register a new client
router.post('/', auth_1.authenticate, (0, auth_1.authorize)([User_1.UserRole.ADMIN]), clientController_1.registerClient);
// Start a client
router.post('/:id/start', auth_1.authenticate, (0, auth_1.authorize)([User_1.UserRole.ADMIN]), clientController_1.startClient);
// Stop a client
router.post('/:id/stop', auth_1.authenticate, (0, auth_1.authorize)([User_1.UserRole.ADMIN]), clientController_1.stopClient);
// Restart a client
router.post('/:id/restart', auth_1.authenticate, (0, auth_1.authorize)([User_1.UserRole.ADMIN]), clientController_1.restartClient);
// Remove a client
router.delete('/:id', auth_1.authenticate, (0, auth_1.authorize)([User_1.UserRole.ADMIN]), clientController_1.removeClient);
// Get client status
router.get('/:id/status', auth_1.authenticate, clientController_1.getClientStatus);
// Update client heartbeat
router.post('/:id/heartbeat', auth_1.authenticate, clientController_1.updateClientHeartbeat);
// Launch a client with specific type
router.post('/launch', auth_1.authenticate, (0, auth_1.authorize)([User_1.UserRole.ADMIN]), clientController_1.launchClient);
exports.default = router;
//# sourceMappingURL=clientRoutes.js.map