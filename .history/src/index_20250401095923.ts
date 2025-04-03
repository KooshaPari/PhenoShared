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
import { readDb, writeDb } from './dbUtils.js'; // <-- Import DB utils

// Get environment variables
const agentId = process.env.AGENT_ID || `agent-${Date.now()}`;
const agentType = process.env.AGENT_TYPE || 'unknown';
const serverPort = process.env.SERVER_PORT ? parseInt(process.env.SERVER_PORT) : 3000;
const AGENT_INACTIVITY_THRESHOLD_SECONDS = 15 * 60; // 15 minutes
const THREAD_AGE_THRESHOLD_SECONDS = 24 * 60 * 60; // 24 hours 
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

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
console.log("Registering Project Management Tools..."); // <-- Add log
registerProjectManagementTools(server); // <-- Register project tools
console.log("Registering Collaboration Prompts...");
registerCollaborationPrompts(server);

// Note: Agent registration should happen via the 'register_agent' tool by the agent itself,
// not automatically within the server startup logic unless this server represents a specific agent.
// console.error(`Registering agent: ${agentId} (${agentType})`); // Commented out automatic registration

// Use stdio transport by default for Claude Desktop and Roocode CLI integration
const transport = new StdioServerTransport();
await server.connect(transport);

// --- Periodic Cleanup for Inactive Agents and Old Threads ---
async function periodicCleanup() { // Renamed function
    console.log(`[${new Date().toISOString()}] Running periodic cleanup (inactive agents, old threads)...`);
    try {
        const db = await readDb();
        const now = Date.now();
        let agentChangesMade = false;
        let threadChangesMade = false;
        const agentsToDelete: string[] = []; 
        const threadsToDelete: string[] = []; // Keep track of threads to delete

        for (const agentId in db.registered_agents) {
            const agent = db.registered_agents[agentId];
            // Check last_heartbeat regardless of current status, as an 'offline' agent might have reconnected without re-registering
            if (agent.last_heartbeat) { 
                const lastHeartbeatTime = new Date(agent.last_heartbeat).getTime();
                const timeDiffSeconds = (now - lastHeartbeatTime) / 1000;

                if (timeDiffSeconds > AGENT_INACTIVITY_THRESHOLD_SECONDS) {
                    console.warn(`Deleting agent ${agentId} due to inactivity (last heartbeat ${timeDiffSeconds.toFixed(0)}s ago).`);
                    agentsToDelete.push(agentId); // Mark for deletion
                    agentChangesMade = true; // Correct variable name
                }
            } else {
                 // Handle agents with no heartbeat (shouldn't happen if registered correctly, but good practice)
                 console.warn(`Agent ${agentId} has no last_heartbeat timestamp. Consider removing manually if stale.`);
            }
        }
        
        // Delete marked agents
        agentsToDelete.forEach(agentId => {
            delete db.registered_agents[agentId];
            // Optionally: Clean up related data like unread messages
            if (db.unread && db.unread[agentId]) {
                delete db.unread[agentId];
                console.log(`Cleared unread messages for deleted agent ${agentId}.`);
            }
             // Optionally: Remove from threads? This might be complex or undesirable.
             // db.threads.forEach(thread => {
             //    thread.participants = thread.participants.filter(p => p !== agentId);
             // });
            agentChangesMade = true; // Mark changes if any agent was deleted
        });

        // --- Thread Cleanup ---
        const threadAgeThresholdMillis = THREAD_AGE_THRESHOLD_SECONDS * 1000;
        const originalThreadCount = db.threads.length;

        db.threads = db.threads.filter(thread => {
            if (thread.created_at) {
                const threadCreatedTime = new Date(thread.created_at).getTime();
                const ageMillis = now - threadCreatedTime;
                if (ageMillis > threadAgeThresholdMillis) {
                    console.warn(`Deleting old thread ${thread.id} (created ${thread.created_at}).`);
                    threadsToDelete.push(thread.id);
                    // Consider deleting associated messages here if desired, but could be slow/complex
                    // db.messages = db.messages.filter(msg => msg.thread_id !== thread.id);
                    return false; // Filter out this old thread
                }
            } else {
                console.warn(`Thread ${thread.id} has no created_at timestamp. Skipping cleanup for this thread.`);
            }
            return true; // Keep thread
        });

        if (threadsToDelete.length > 0) {
            threadChangesMade = true;
        }

        // --- Save Changes ---
        if (agentChangesMade || threadChangesMade) {
            await writeDb(db);
            let logMessage = "Periodic cleanup finished.";
            if (agentChangesMade) logMessage += ` Deleted ${agentsToDelete.length} agent(s): ${agentsToDelete.join(', ')}.`;
            if (threadChangesMade) logMessage += ` Deleted ${threadsToDelete.length} old thread(s).`;
            console.log(logMessage);
        } else {
             console.log("Periodic cleanup finished, no changes needed.");
        }
    } catch (error) {
        console.error("Error during periodic cleanup:", error);
    }
}

// Run cleanup immediately and then periodically
periodicCleanup(); 
const cleanupIntervalId = setInterval(periodicCleanup, CLEANUP_INTERVAL_MS);

// Log successful initialization
console.error(`Cross-Agent MCP Server initialized successfully`);
console.error(`Periodic cleanup (agents/threads) scheduled every ${CLEANUP_INTERVAL_MS / 1000} seconds.`);
console.error(`Ready to handle requests from ${agentType} agent: ${agentId}`);

// Graceful shutdown for interval
process.on('SIGINT', async () => {
    console.error("Stopping periodic cleanup interval...");
    clearInterval(cleanupIntervalId);
    // Existing shutdown logic...
    await server.close();
    console.error("MCP Server closed.");
    process.exit(0);
});
