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
import { registerAgentResources } from './resources/agents.js';
import { registerCollaborationPrompts } from './prompts/collaboration.js';
import { readDb, writeDb } from './dbUtils.js'; // <-- Import DB utils

// Get environment variables
const agentId = process.env.AGENT_ID || `agent-${Date.now()}`;
const agentType = process.env.AGENT_TYPE || 'unknown';
const serverPort = process.env.SERVER_PORT ? parseInt(process.env.SERVER_PORT) : 3000;
console.error(`Starting Cross-Agent MCP Server`);
console.error(`Agent ID: ${agentId}`);
console.error(`Agent Type: ${agentType}`);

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
console.log("Registering Collaboration Prompts...");
registerCollaborationPrompts(server);

// Note: Agent registration should happen via the 'register_agent' tool by the agent itself,
// not automatically within the server startup logic unless this server represents a specific agent.
// console.error(`Registering agent: ${agentId} (${agentType})`); // Commented out automatic registration

// Use stdio transport by default for Claude Desktop and Roocode CLI integration
const transport = new StdioServerTransport();
await server.connect(transport);

// Log successful initialization
console.error(`Cross-Agent MCP Server initialized successfully`);
console.error(`Ready to handle requests from ${agentType} agent: ${agentId}`);
