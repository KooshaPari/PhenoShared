"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logout = exports.getCurrentUser = exports.login = exports.register = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importStar(require("../models/User"));
const logger_1 = __importDefault(require("../utils/logger"));
// JWT secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
// Register new user
const register = async (req, res, next) => {
    try {
        const { username, email, password, role } = req.body;
        // Check if user already exists
        const existingUser = await User_1.default.findOne({
            $or: [{ username }, { email }],
        });
        if (existingUser) {
            return res.status(400).json({
                message: 'User already exists',
            });
        }
        // Create new user
        const user = new User_1.default({
            username,
            email,
            password,
            role: role || User_1.UserRole.USER,
        });
        await user.save();
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({ id: user._id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
        logger_1.default.info(`User registered: ${user._id}`);
        // Return user data and token
        res.status(201).json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                createdAt: user.created_at,
            },
        });
    }
    catch (error) {
        logger_1.default.error(`Error registering user: ${error}`);
        next(error);
    }
};
exports.register = register;
// Login user
const login = async (req, res, next) => {
    try {
        const { username, password } = req.body;
        // Find user by username
        const user = await User_1.default.findOne({ username });
        if (!user) {
            return res.status(401).json({
                message: 'Invalid credentials',
            });
        }
        // Check password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid credentials',
            });
        }
        // Update last login
        user.last_login = new Date();
        await user.save();
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({ id: user._id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
        logger_1.default.info(`User logged in: ${user._id}`);
        // Return user data and token
        res.status(200).json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                createdAt: user.created_at,
            },
        });
    }
    catch (error) {
        logger_1.default.error(`Error logging in user: ${error}`);
        next(error);
    }
};
exports.login = login;
// Get current user
const getCurrentUser = async (req, res, next) => {
    try {
        // User should be attached to request by auth middleware
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                message: 'Not authenticated',
            });
        }
        res.status(200).json(user);
    }
    catch (error) {
        logger_1.default.error(`Error getting current user: ${error}`);
        next(error);
    }
};
exports.getCurrentUser = getCurrentUser;
// Logout user
const logout = async (req, res, next) => {
    try {
        // In a stateless JWT authentication system, there's no server-side logout
        // The client should remove the token from storage
        res.status(200).json({
            message: 'Logged out successfully',
        });
    }
    catch (error) {
        logger_1.default.error(`Error logging out user: ${error}`);
        next(error);
    }
};
exports.logout = logout;
//# sourceMappingURL=authController.js.map