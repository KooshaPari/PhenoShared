import express from "express";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import mongoose from "mongoose";
// Import RedisClientType explicitly from 'redis'
import { createClient, RedisClientType } from "redis";
import { connect as natsConnect, NatsConnection } from "nats"; // Import NatsConnection type

import { setupWebSocketServer } from "./websocket"; // Import WebSocket handler
import logger from "./utils/logger"; // Import logger

// Import new services
import { TaskQueue } from './services/taskQueue';
import { CapabilityRegistry } from './services/capabilityRegistry';
import { ResultAggregator } from './services/resultAggregator';
// Assuming TaskDistributor runs independently or is initialized elsewhere

// Import routes (ensure no duplicates)
import agentRoutes from "./routes/agentRoutes";
import threadRoutes from "./routes/threadRoutes";
import projectRoutes from "./routes/projectRoutes";
import workflowRoutes from "./routes/workflowRoutes";
import analyticsRoutes from "./routes/analyticsRoutes";
import settingsRoutes from "./routes/settingsRoutes";
import authRoutes from "./routes/authRoutes";
import clientRoutes from "./routes/clientRoutes";

dotenv.config(); // Load environment variables

// Create Express app
const app = express();
const server = http.createServer(app);

// Create Socket.IO server
const io = new SocketIOServer(server, {
	cors: {
		origin: process.env.CORS_ORIGIN || "*",
		methods: ["GET", "POST"],
	},
});

// Middleware
app.use(
	cors({
		origin: process.env.CORS_ORIGIN || "*",
		methods: ["GET", "POST", "PUT", "DELETE"],
		allowedHeaders: ["Content-Type", "Authorization"],
	})
);
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes
app.use("/api/agents", agentRoutes);
app.use("/api/threads", threadRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/workflows", workflowRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/clients", clientRoutes);

// Health check route
app.get("/health", (_req, res) => {
	res.status(200).json({ status: "ok" });
});

// Error handling middleware
app.use(
	(
		err: any,
		_req: express.Request,
		res: express.Response,
		_next: express.NextFunction
	) => {
		logger.error(`Error: ${err.message}`);
		res.status(err.status || 500).json({
			message: err.message || "Internal Server Error",
			stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
		});
	}
);

// Connect to MongoDB
const connectMongoDB = async () => {
	try {
		const mongoURI =
			process.env.MONGODB_URI ||
			"mongodb+srv://kooshapari:a7VRsXdykyAui16A@cluster0.6xrsumj.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0";
		await mongoose.connect(mongoURI);
		logger.info("MongoDB connected");
	} catch (error) {
		logger.error(`MongoDB connection error: ${error}`);
		process.exit(1);
	}
};

// Connect to Redis
const connectRedis = async (): Promise<RedisClientType> => { // Ensure return type is explicit
	try {
		const redisClient = createClient({
			url: process.env.REDIS_URI || "redis://localhost:6379",
		});

		redisClient.on("error", (err) => {
			logger.error(`Redis error: ${err}`);
		});

		await redisClient.connect();
		logger.info("Redis connected");

		// Cast here before returning if necessary, or ensure the receiving type matches
		return redisClient as RedisClientType;
	} catch (error) {
		logger.error(`Redis connection error: ${error}`);
		process.exit(1);
        // Add a throw or return a specific error object to satisfy the return type
        throw new Error("Failed to connect to Redis");
	}
};

// Connect to NATS
const connectNATS = async (): Promise<NatsConnection> => { // Ensure return type is explicit
	try {
		const natsClient = await natsConnect({
			servers: process.env.NATS_URI || "nats://localhost:4222",
		});

		logger.info(`NATS connected to ${natsClient.getServer()}`);
		return natsClient;
	} catch (error) {
		logger.error(`NATS connection error: ${error}`);
		process.exit(1);
        // Add a throw or return a specific error object to satisfy the return type
        throw new Error("Failed to connect to NATS");
	}
};

// Start server
const PORT = process.env.PORT || 3001;

// Graceful shutdown logic needs access to clients or they need to be stored globally/passed
let redisClientInstance: RedisClientType | null = null;
let natsClientInstance: NatsConnection | null = null;

// Modify startServer to store clients
const startServerAndStoreClients = async () => {
	try {
		await connectMongoDB();
		redisClientInstance = await connectRedis(); // Store instance
		natsClientInstance = await connectNATS(); // Store instance

        // Initialize new services
        const taskQueue = new TaskQueue(redisClientInstance);
        const capabilityRegistry = new CapabilityRegistry(redisClientInstance);
        const resultAggregator = new ResultAggregator(redisClientInstance);
        // const taskDistributor = new TaskDistributor(redisClientInstance, taskQueue, capabilityRegistry);

		// Setup WebSocket server, passing the new services (using 'as any' for Redis temporarily)
		setupWebSocketServer(io, redisClientInstance as any, natsClientInstance, taskQueue, capabilityRegistry, resultAggregator);

		// Start HTTP server
		server.listen(PORT, () => {
			logger.info(`Server running on port ${PORT}`);
		});
	} catch (error) {
		logger.error(`Server startup error: ${error}`);
		process.exit(1);
	}
};


// Handle graceful shutdown
process.on("SIGINT", () => {
	logger.info("SIGINT received. Shutting down gracefully");
	server.close(async () => { // Make callback async
		logger.info("HTTP server closed");
		try {
            if (natsClientInstance && !natsClientInstance.isClosed()) {
                await natsClientInstance.close();
                logger.info("NATS connection closed");
            }
            if (redisClientInstance && redisClientInstance.isOpen) {
                await redisClientInstance.disconnect();
                logger.info("Redis connection closed");
            }
			await mongoose.connection.close();
			logger.info("MongoDB connection closed");
		} catch (err) {
			logger.error("Error during graceful shutdown:", err);
		} finally {
            process.exit(0);
        }
	});
});

process.on("SIGTERM", () => {
	logger.info("SIGTERM received. Shutting down gracefully");
	server.close(async () => { // Make callback async
		logger.info("HTTP server closed");
		try {
            if (natsClientInstance && !natsClientInstance.isClosed()) {
                await natsClientInstance.close();
                logger.info("NATS connection closed");
            }
            if (redisClientInstance && redisClientInstance.isOpen) {
                await redisClientInstance.disconnect();
                logger.info("Redis connection closed");
            }
			await mongoose.connection.close();
			logger.info("MongoDB connection closed");
		} catch (err) {
			logger.error("Error during graceful shutdown:", err);
		} finally {
            process.exit(0);
        }
	});
});


// Start the server using the modified function
		try {
			if (natsClientInstance && !natsClientInstance.isClosed()) {
				await natsClientInstance.close();
				logger.info("NATS connection closed");
			}
			if (redisClientInstance && redisClientInstance.isOpen) {
				await redisClientInstance.disconnect();
				logger.info("Redis connection closed");
			}
			await mongoose.connection.close();
			logger.info("MongoDB connection closed");
		} catch (err) {
			logger.error("Error during graceful shutdown:", err);
		} finally {
			process.exit(0);
		}
	});
});

process.on("SIGTERM", () => {
	logger.info("SIGTERM received. Shutting down gracefully");
	server.close(async () => {
		// Make callback async
		logger.info("HTTP server closed");
		try {
			if (natsClientInstance && !natsClientInstance.isClosed()) {
				await natsClientInstance.close();
				logger.info("NATS connection closed");
			}
			if (redisClientInstance && redisClientInstance.isOpen) {
				await redisClientInstance.disconnect();
				logger.info("Redis connection closed");
			}
			await mongoose.connection.close();
			logger.info("MongoDB connection closed");
		} catch (err) {
			logger.error("Error during graceful shutdown:", err);
		} finally {
			process.exit(0);
		}
	});
});

// Start the server using the modified function
startServerAndStoreClients();
