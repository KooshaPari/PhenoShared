"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const router = express_1.default.Router();
// GET /api/threads - Get all threads
router.get('/', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: 'Get all threads - Not implemented yet' });
});
// GET /api/threads/:id - Get thread by ID
router.get('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Get thread ${req.params.id} - Not implemented yet` });
});
// POST /api/threads - Create new thread
router.post('/', auth_1.authenticate, (req, res) => {
    res.status(201).json({ message: 'Create thread - Not implemented yet' });
});
// PUT /api/threads/:id - Update thread
router.put('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Update thread ${req.params.id} - Not implemented yet` });
});
// DELETE /api/threads/:id - Delete thread
router.delete('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Delete thread ${req.params.id} - Not implemented yet` });
});
// POST /api/threads/:id/messages - Add message to thread
router.post('/:id/messages', auth_1.authenticate, (req, res) => {
    res.status(201).json({ message: `Add message to thread ${req.params.id} - Not implemented yet` });
});
// GET /api/threads/:id/messages - Get messages from thread
router.get('/:id/messages', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Get messages from thread ${req.params.id} - Not implemented yet` });
});
exports.default = router;
//# sourceMappingURL=threadRoutes.js.map