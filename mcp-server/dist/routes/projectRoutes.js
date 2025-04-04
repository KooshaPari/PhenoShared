"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const router = express_1.default.Router();
// GET /api/projects - Get all projects
router.get('/', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: 'Get all projects - Not implemented yet' });
});
// GET /api/projects/:id - Get project by ID
router.get('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Get project ${req.params.id} - Not implemented yet` });
});
// POST /api/projects - Create new project
router.post('/', auth_1.authenticate, (req, res) => {
    res.status(201).json({ message: 'Create project - Not implemented yet' });
});
// PUT /api/projects/:id - Update project
router.put('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Update project ${req.params.id} - Not implemented yet` });
});
// DELETE /api/projects/:id - Delete project
router.delete('/:id', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Delete project ${req.params.id} - Not implemented yet` });
});
// GET /api/projects/:id/tasks - Get tasks for project
router.get('/:id/tasks', auth_1.authenticate, (req, res) => {
    res.status(200).json({ message: `Get tasks for project ${req.params.id} - Not implemented yet` });
});
// POST /api/projects/:id/tasks - Add task to project
router.post('/:id/tasks', auth_1.authenticate, (req, res) => {
    res.status(201).json({ message: `Add task to project ${req.params.id} - Not implemented yet` });
});
exports.default = router;
//# sourceMappingURL=projectRoutes.js.map