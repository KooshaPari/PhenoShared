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
import { registerAgentResources } from './resources/agents.js';
import { registerCollaborationPrompts } from './prompts/collaboration.js';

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

// Register communication tools
registerCommunicationTools(server);

// Register collaboration tools
registerCollaborationTools(server);

// Register agent resources
registerAgentResources(server);

// Register collaboration prompts
registerCollaborationPrompts(server);

// Register the current agent
console.error(`Registering agent: ${agentId} (${agentType})`);

// Use stdio transport by default for Claude Desktop and Roocode CLI integration
const transport = new StdioServerTransport();
await server.connect(transport);

// Log successful initialization
console.error(`Cross-Agent MCP Server initialized successfully`);
console.error(`Ready to handle requests from ${agentType} agent: ${agentId}`);
