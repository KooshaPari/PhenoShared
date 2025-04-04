"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const router = express_1.default.Router();
// GET /api/workflows - Get all workflows
router.get('/', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: 'Get all workflows - Not implemented yet' });
});
// GET /api/workflows/:id - Get workflow by ID
router.get('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Get workflow ${req.params.id} - Not implemented yet` });
});
// POST /api/workflows - Create new workflow
router.post('/', auth_1.authenticate, (req, res) => {
    res.status(201).json({ message: 'Create workflow - Not implemented yet' });
});
// PUT /api/workflows/:id - Update workflow
router.put('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Update workflow ${req.params.id} - Not implemented yet` });
});
// DELETE /api/workflows/:id - Delete workflow
router.delete('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Delete workflow ${req.params.id} - Not implemented yet` });
});
// POST /api/workflows/:id/execute - Execute workflow
router.post('/:id/execute', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Execute workflow ${req.params.id} - Not implemented yet` });
});
// POST /api/workflows/:id/pause - Pause workflow
router.post('/:id/pause', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Pause workflow ${req.params.id} - Not implemented yet` });
});
// POST /api/workflows/:id/resume - Resume workflow
router.post('/:id/resume', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Resume workflow ${req.params.id} - Not implemented yet` });
});
// POST /api/workflows/:id/reset - Reset workflow
router.post('/:id/reset', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Reset workflow ${req.params.id} - Not implemented yet` });
});
exports.default = router;
//# sourceMappingURL=workflowRoutes.js.map