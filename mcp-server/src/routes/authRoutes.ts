import express from 'express';
import {
  register,
  login,
  getCurrentUser,
  logout,
} from '../controllers/authController';
import { authenticate } from '../middleware/auth';

const router = express.Router();

// POST /api/auth/register - Register new user
router.post('/register', register);

// POST /api/auth/login - Login user
router.post('/login', login);

// GET /api/auth/me - Get current user
router.get('/me', authenticate, getCurrentUser);

// POST /api/auth/logout - Logout user
router.post('/logout', authenticate, logout);

export default router;
