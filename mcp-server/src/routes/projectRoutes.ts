import express from 'express';
import { authenticate } from '../middleware/auth';

const router = express.Router();

// GET /api/projects - Get all projects
router.get('/', authenticate, (req, res) => {
  res.status(200).json({ message: 'Get all projects - Not implemented yet' });
});

// GET /api/projects/:id - Get project by ID
router.get('/:id', authenticate, (req, res) => {
  res.status(200).json({ message: `Get project ${req.params.id} - Not implemented yet` });
});

// POST /api/projects - Create new project
router.post('/', authenticate, (req, res) => {
  res.status(201).json({ message: 'Create project - Not implemented yet' });
});

// PUT /api/projects/:id - Update project
router.put('/:id', authenticate, (req, res) => {
  res.status(200).json({ message: `Update project ${req.params.id} - Not implemented yet` });
});

// DELETE /api/projects/:id - Delete project
router.delete('/:id', authenticate, (req, res) => {
  res.status(200).json({ message: `Delete project ${req.params.id} - Not implemented yet` });
});

// GET /api/projects/:id/tasks - Get tasks for project
router.get('/:id/tasks', authenticate, (req, res) => {
  res.status(200).json({ message: `Get tasks for project ${req.params.id} - Not implemented yet` });
});

// POST /api/projects/:id/tasks - Add task to project
router.post('/:id/tasks', authenticate, (req, res) => {
  res.status(201).json({ message: `Add task to project ${req.params.id} - Not implemented yet` });
});

export default router;
