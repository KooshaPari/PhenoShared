#!/usr/bin/env node
// Use standard imports, letting NodeNext resolution handle the paths
import { Server } from '@modelcontextprotocol/sdk/server';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio';
import { McpError, ErrorCode } from '@modelcontextprotocol/sdk/types'; // Assuming errors are part of types
import type {
  CallToolRequest,
  ListToolsResponse,
  CallToolResponse,
  ListToolsRequest,
  ToolDefinition
} from '@modelcontextprotocol/sdk/types';

// Schemas are typically exported from the main entry or a dedicated subpath
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ToolCallContentPartSchema // Assuming this is also in types or schemas subpath
} from '@modelcontextprotocol/sdk/schemas'; // Or potentially just '@modelcontextprotocol/sdk' if exported directly

import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import path from 'path';
import express from 'express'; 
import http from 'http';
import { fileURLToPath } from 'url';

// --- Configuration ---
const TEAM_COMMS_DB_PATH = '/Users/kooshapari/temp-PRODVERCEL/mcp_official-2/db.json';
const MAX_MESSAGES_PER_THREAD = 20;
const WEB_SERVER_PORT = process.env.PORT || 3000; // Port for the web dashboard

// --- Database Setup ---
// (Interfaces Agent, Message, Thread, DbSchema remain the same)
interface Agent {
    id: string; name: string; role: string; model_type: string; model_version: string;
    capabilities: string[]; last_seen: string; status?: 'online' | 'offline' | 'busy' | 'idle';
    current_task?: string | null;
}
interface Message {
    id: string; sender_id: string; recipient_id?: string; thread_id?: string;
    content: string; timestamp: string; urgent?: boolean;
}
interface Thread {
    id: string; title: string; creator_id: string; participants: string[]; created_at: string;
}
interface DbSchema { agents: Agent[]; messages: Message[]; threads: Thread[]; }

const defaultData: DbSchema = { agents: [], messages: [], threads: [] };
const adapter = new JSONFile<DbSchema>(TEAM_COMMS_DB_PATH);
const db = new Low<DbSchema>(adapter, defaultData);

// --- Server Implementation ---
class AgentDashboardServer {
    private mcpServer: Server;
    private expressApp: express.Express;
    private httpServer: http.Server | null = null;

    // Helper to get directory name in ES modules
    private __dirname = path.dirname(fileURLToPath(import.meta.url));
    private publicDir = path.join(this.__dirname, '..', 'public'); // Adjusted path to public

    constructor() {
        // 1. Initialize MCP Server
        this.mcpServer = new Server(
            { name: 'agent-dashboard-server', version: '0.1.0' },
            { capabilities: { resources: {}, tools: {} } }
        );
        this.setupMcpToolHandlers();
        this.mcpServer.onerror = (error) => console.error('[Dashboard MCP Error]', error);

        // 2. Initialize Express App
        this.expressApp = express();
        this.setupExpressRoutes();
    }

    private async readDb(): Promise<DbSchema> {
        try {
            await db.read();
            db.data ||= { agents: [], messages: [], threads: [] };
            db.data.agents ||= [];
            db.data.messages ||= [];
            db.data.threads ||= [];
            return db.data;
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                console.error(`Error: Team communications database file not found at ${TEAM_COMMS_DB_PATH}. Returning empty data.`);
                return { agents: [], messages: [], threads: [] };
            }
            console.error(`Error reading database file: ${error.message}`);
            // Don't throw McpError here, let the HTTP handler return a 500
            throw new Error(`Failed to read team communications data: ${error.message}`);
        }
    }

    // --- MCP Tool Handlers ---
    private setupMcpToolHandlers() {
        this.mcpServer.setRequestHandler(ListToolsRequestSchema, async () => ({
            tools: [
                // get_dashboard_data might be less useful now with the API, but keep it for agent-to-agent interaction
                {
                    name: 'get_dashboard_data',
                    description: 'Retrieves structured data for the agent monitoring dashboard (agent statuses, recent messages).',
                    inputSchema: { /* ... same as before ... */ },
                },
                {
                    name: 'prepare_orchestrated_message',
                    description: 'Prepares the arguments needed to send a broadcast message via the team-communications server.',
                    inputSchema: { /* ... same as before ... */ },
                },
            ],
        }));

        this.mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
            if (request.params.name === 'get_dashboard_data') {
                return this.handleGetDashboardData(request.params.arguments);
            }
            if (request.params.name === 'prepare_orchestrated_message') {
                return this.handlePrepareOrchestratedMessage(request.params.arguments);
            }
            throw new McpError(ErrorCode.MethodNotFound, `Unknown MCP tool: ${request.params.name}`);
        });
    }

    // Extracted logic for MCP tool 'get_dashboard_data'
    private async handleGetDashboardData(args: any) {
        const data = await this.readDb(); // Read DB inside handler
        const maxMessages = args?.max_messages as number ?? MAX_MESSAGES_PER_THREAD;
        const agents = data.agents || [];
        const threadsData: { [key: string]: any } = {};
        const allMessages = (data.messages || []).sort((a, b) => b.timestamp.localeCompare(a.timestamp));

        for (const thread of data.threads || []) {
            const threadMessages = allMessages
                .filter(m => m.thread_id === thread.id)
                .slice(0, maxMessages)
                .map(m => ({ id: m.id, sender_id: m.sender_id, content: m.content, timestamp: m.timestamp, urgent: m.urgent }));
            threadsData[thread.id] = { title: thread.title, participants: thread.participants, created_at: thread.created_at, messages: threadMessages.reverse() };
        }

        return {
            content: [{
                type: 'json',
                data: {
                    agents: agents.map(a => ({ id: a.id, name: a.name, role: a.role, status: a.status, current_task: a.current_task, last_seen: a.last_seen })),
                    threads: threadsData,
                },
            }],
        };
    }

     // Extracted logic for MCP tool 'prepare_orchestrated_message'
    private handlePrepareOrchestratedMessage(args: any) {
        if (!args || typeof args !== 'object' || !args.sender_id || !args.recipient_ids || !args.content) {
            throw new McpError(ErrorCode.InvalidParams, 'Missing required arguments for prepare_orchestrated_message');
        }
        return {
            content: [
                {
                    type: 'json',
                    data: {
                        server_name: "team-communications",
                        tool_name: "broadcast_message",
                        arguments: {
                            sender_id: args.sender_id,
                            recipient_ids: args.recipient_ids,
                            content: args.content,
                            urgent: args.urgent ?? false,
                        }
                    }
                },
                {
                    type: 'text',
                    text: "Use the returned JSON data with the `use_mcp_tool` to send the broadcast message via the 'team-communications' server."
                }
            ]
        };
    }


    // --- Express Route Handlers ---
    private setupExpressRoutes() {
        this.expressApp.use(express.json()); // Middleware to parse JSON bodies
        this.expressApp.use(express.static(this.publicDir)); // Serve static files

        // API endpoint to get dashboard data
        this.expressApp.get('/api/dashboard-data', async (req, res) => {
            try {
                // Reuse the logic from the MCP tool handler, but format for HTTP response
                const mcpResponse = await this.handleGetDashboardData({}); // Use default max messages
                const jsonData = mcpResponse.content.find(c => c.type === 'json')?.data;
                if (jsonData) {
                    res.json(jsonData);
                } else {
                    res.status(500).json({ error: 'Failed to format dashboard data' });
                }
            } catch (error: any) {
                console.error("Error in /api/dashboard-data:", error);
                res.status(500).json({ error: error.message || 'Internal Server Error' });
            }
        });

        // API endpoint to trigger broadcast preparation
        this.expressApp.post('/api/broadcast', async (req, res) => {
            try {
                // Call the *local* MCP tool preparation logic
                const mcpResponse = this.handlePrepareOrchestratedMessage(req.body);
                const toolCallData = mcpResponse.content.find(c => c.type === 'json')?.data;

                if (toolCallData) {
                    // Instead of returning the command, we might try to execute it directly here
                    // For now, just return success, assuming the frontend doesn't need the command back
                     console.log("Prepared broadcast command:", JSON.stringify(toolCallData, null, 2));
                     // NOTE: Actually *sending* the message requires calling use_mcp_tool
                     // This endpoint currently only prepares it and logs it server-side.
                     // A more advanced version could proxy the use_mcp_tool call.
                    res.json({ success: true, message: "Broadcast prepared (server needs to execute it)." });
                } else {
                     res.status(500).json({ error: 'Failed to prepare broadcast message' });
                }

            } catch (error: any) {
                console.error("Error in /api/broadcast:", error);
                if (error instanceof McpError && error.code === ErrorCode.InvalidParams) {
                    res.status(400).json({ error: error.message });
                } else {
                    res.status(500).json({ error: error.message || 'Internal Server Error' });
                }
            }
        });

        // Serve the main dashboard HTML for the root path
        this.expressApp.get('/', (req, res) => {
            res.sendFile(path.join(this.publicDir, 'dashboard.html'));
        });
    }

    // --- Server Startup ---
    async run() {
        // Start MCP Server on stdio
        const transport = new StdioServerTransport();
        await this.mcpServer.connect(transport);
        console.error('Agent Dashboard MCP server running on stdio');

        // Start Express HTTP Server
        this.httpServer = this.expressApp.listen(WEB_SERVER_PORT, () => {
            console.error(`Agent Dashboard web interface running at http://localhost:${WEB_SERVER_PORT}`);
        });

        // Graceful shutdown
        process.on('SIGINT', async () => {
            console.error("Shutting down servers...");
            await this.mcpServer.close();
            this.httpServer?.close(() => {
                console.error("HTTP server closed.");
                process.exit(0);
            });
            // Force exit if HTTP server doesn't close quickly
            setTimeout(() => process.exit(1), 2000);
        });
    }
}

const server = new AgentDashboardServer();
server.run().catch(console.error);
