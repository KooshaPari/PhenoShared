import { LiteMCP } from 'litemcp';
import { z } from 'zod';
import winston from 'winston';
import dotenv from 'dotenv';

// Import tool modules
import { registerCommunicationTools } from './tools/communication';
import { registerKnowledgeGraphTools } from './tools/knowledgeGraph';
import { registerOrchestrationTools } from './tools/orchestration';
import { registerAgentManagementTools } from './tools/agentManagement';
import { registerFileManagementTools } from './tools/fileManagement';
import { registerWorkflowTools } from './tools/workflow';

// Configure environment variables
dotenv.config();

// Configure Winston logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new winston.transports.File({ 
      filename: 'error.log', 
      level: 'error' 
    }),
    new winston.transports.File({ 
      filename: 'combined.log' 
    })
  ]
});

// Server configuration
const SERVER_NAME = process.env.SERVER_NAME || 'mcp-server';
const SERVER_VERSION = process.env.SERVER_VERSION || '1.0.0';

logger.info(`Starting ${SERVER_NAME} v${SERVER_VERSION}`);

// Create LiteMCP server instance
const server = new LiteMCP(SERVER_NAME, SERVER_VERSION, {
  logger: {
    debug: (message) => logger.debug(message),
    info: (message) => logger.info(message),
    warn: (message) => logger.warn(message),
    error: (message) => logger.error(message)
  }
});

// Register all tool modules
logger.info('Registering communication tools...');
registerCommunicationTools(server);

logger.info('Registering knowledge graph tools...');
registerKnowledgeGraphTools(server);

logger.info('Registering orchestration tools...');
registerOrchestrationTools(server);

logger.info('Registering agent management tools...');
registerAgentManagementTools(server);

logger.info('Registering file management tools...');
registerFileManagementTools(server);

logger.info('Registering workflow tools...');
registerWorkflowTools(server);

// Add a simple health check tool
server.addTool({
  name: 'health_check',
  description: 'Check the health status of the MCP server',
  parameters: z.object({}),
  execute: async () => {
    logger.debug('Health check performed');
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      serverName: SERVER_NAME,
      serverVersion: SERVER_VERSION
    };
  }
});

// Start the server
server.start();

logger.info(`${SERVER_NAME} v${SERVER_VERSION} started successfully`);

// Handle graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down server...');
  // Perform any cleanup operations here
  process.exit(0);
});

export default server;
