/**
 * @fileoverview Main entry point for the Cross-Agent MCP Server.
 * Initializes the server, registers tools and resources, connects transport,
 * and sets up periodic cleanup tasks for inactive agents and old threads.
 */
#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import express from 'express';
import { z } from 'zod';
import { createServer } from 'http';

// Import our custom tools and resources
import { registerCommunicationTools } from './tools/communication.js';
import { registerCollaborationTools } from './tools/collaboration.js';
import { registerWorkflowTools } from './tools/workflows.js'; // Added workflow tools
import { registerKnowledgeProxyTools } from './tools/knowledge_proxy.js'; 
import { registerRoleTools } from './tools/roles.js'; // Added role tools
import { registerFileLockingTools } from './tools/file_locking.js'; // <-- Import new tools
import { registerAntiJamTools } from './tools/anti_jam.js'; // <-- Import anti-jam tools
import { registerProjectManagementTools } from './tools/project_management.js'; // <-- Import project tools
import { registerAgentResources } from './resources/agents.js';
import { registerCollaborationPrompts } from './prompts/collaboration.js';
import { cleanupInactiveAgents, cleanupOldThreads } from './dbUtils.js'; // <-- Import cleanup utils

// Get environment variables
const agentId = process.env.AGENT_ID || `agent-${Date.now()}`;
const agentType = process.env.AGENT_TYPE || 'unknown';
const serverPort = process.env.SERVER_PORT ? parseInt(process.env.SERVER_PORT) : 3000;
/** Threshold for agent inactivity in seconds (e.g., 15 minutes). */
const AGENT_INACTIVITY_THRESHOLD_SECONDS = 15 * 60;
/** Threshold for thread age in seconds (e.g., 1 hour). */
const THREAD_AGE_THRESHOLD_SECONDS = 60 * 60;
/** Interval for running cleanup tasks in milliseconds (e.g., 5 minutes). */
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
console.log(`Starting Cross-Agent MCP Server`); // Use console.log for info
console.log(`Agent ID: ${agentId}`);
console.log(`Agent Type: ${agentType}`);
/**
 * Create and configure the MCP server
 */
const server = new McpServer({
  name: 'CrossAgentServer',
  version: '1.0.0',
  description: 'MCP server for cross-agent communication and collaboration'
});

// Register all components
console.log("Registering Communication Tools...");
registerCommunicationTools(server);
console.log("Registering Collaboration Tools...");
registerCollaborationTools(server);
console.log("Registering Agent Resources & Tools...");
registerAgentResources(server); 
console.log("Registering Workflow Tools..."); // Added log
registerWorkflowTools(server); // Register workflow tools
console.log("Registering Knowledge Proxy Tools..."); 
registerKnowledgeProxyTools(server); 
console.log("Registering Role Tools..."); // Added log
registerRoleTools(server); // Register role tools
console.log("Registering File Locking Tools..."); // <-- Add log
registerFileLockingTools(server); // <-- Register new tools
console.log("Registering Anti-Jam Tools..."); // <-- Add log
registerAntiJamTools(server); // <-- Register anti-jam tools
console.log("Registering Project Management Tools..."); // <-- Add log
registerProjectManagementTools(server); // <-- Register project tools
console.log("Registering Collaboration Prompts...");
registerCollaborationPrompts(server);

// Note: Agent registration should happen via the 'register_agent' tool by the agent itself,
// not automatically within the server startup logic unless this server represents a specific agent.
// console.log(`Registering agent: ${agentId} (${agentType})`); // Commented out automatic registration

// Use stdio transport by default for Claude Desktop and Roocode CLI integration
const transport = new StdioServerTransport();
await server.connect(transport);

/**
 * Performs periodic cleanup tasks:
 * 1. Removes inactive agents based on `AGENT_INACTIVITY_THRESHOLD_SECONDS`.
 * 2. Removes old threads based on `THREAD_AGE_THRESHOLD_SECONDS`.
 */
async function periodicCleanup() {
	console.log(
		`[${new Date().toISOString()}] Running periodic cleanup (inactive agents, old threads)...`
	);
	try {
		// Cleanup inactive agents
		const deletedAgents = await cleanupInactiveAgents(
			AGENT_INACTIVITY_THRESHOLD_SECONDS
		);
		if (deletedAgents.length > 0) {
			console.log(`Periodic cleanup: Removed ${deletedAgents.length} inactive agent(s).`);
		}

		// Cleanup old threads
		const deletedThreads = await cleanupOldThreads(THREAD_AGE_THRESHOLD_SECONDS);
		if (deletedThreads.length > 0) {
			console.log(`Periodic cleanup: Removed ${deletedThreads.length} old thread(s).`);
		}

        if (deletedAgents.length === 0 && deletedThreads.length === 0) {
            console.log("Periodic cleanup finished, no changes needed.");
        }

	} catch (error) {
		console.error("Error during periodic cleanup:", error); // Keep error logging as console.error
	}
}

// Run cleanup immediately and then periodically
periodicCleanup(); 
const cleanupIntervalId = setInterval(periodicCleanup, CLEANUP_INTERVAL_MS);

// Log successful initialization
console.log(`Cross-Agent MCP Server initialized successfully`); // Use console.log
console.log(`Periodic cleanup (agents/threads) scheduled every ${CLEANUP_INTERVAL_MS / 1000} seconds.`);
console.log(`Ready to handle requests from ${agentType} agent: ${agentId}`);

// Graceful shutdown for interval
process.on('SIGINT', async () => {
 console.log("Stopping periodic cleanup interval..."); // Use console.log
 clearInterval(cleanupIntervalId);
 // Existing shutdown logic...
 await server.close();
 console.log("MCP Server closed."); // Use console.log
 process.exit(0);
});
