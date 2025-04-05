#!/usr/bin/env node
// Use standard imports with corrected subpaths
import { Server } from "@modelcontextprotocol/sdk/server/index.js"; // Import Server from server module
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"; // Import Transport from stdio module
import {
	McpError,
	ErrorCode,
	CallToolRequestSchema,
	ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js"; // Import errors and needed schemas/types

import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import path from "path";
import express, { Request, Response } from "express"; // Import Request and Response types
import http from "http";
import { fileURLToPath } from "url";
// Removed child_process imports

// --- Configuration ---
const TEAM_COMMS_DB_PATH =
	"/Users/kooshapari/temp-PRODVERCEL/mcp_official-2/db.json";
const MAX_MESSAGES_PER_THREAD = 20;
const WEB_SERVER_PORT = process.env.PORT || 3000; // Port for the web dashboard

// Helper to get directory name in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Database Setup ---
// Align Agent interface with AgentInfo from team-communications/src/dbUtils.ts
interface Agent {
	id: string;
	name: string;
	role: string;
	model_type: string;
	model_version: string;
	capabilities: string[];
	status: "online" | "offline" | "busy" | "idle"; // Make status non-optional
	current_task: string | null;
	registered_at: string; // Add registered_at
	last_heartbeat: string; // Change last_seen to last_heartbeat
	group?: string; // Add group
	progress_metric?: number; // Add progress_metric
	error_info?: string; // Add error_info
	current_plan_summary?: string | null;
}

// NEW: Define Interaction structure for graph edges
interface Interaction {
	source: string; // Agent ID
	target: string; // Agent ID
	type: "message" | "task" | "other"; // Type of interaction
	timestamp: string; // Time of last interaction
	count: number; // Number of interactions (e.g., messages)
}

interface Message {
	id: string;
	sender_id: string;
	recipient_id?: string;
	thread_id?: string;
	content: string;
	timestamp: string;
	urgent?: boolean;
}
interface Thread {
	id: string;
	title: string;
	creator_id: string;
	participants: string[];
	created_at: string;
}
interface DbSchema {
	agents: Agent[]; // Keep this for the return type, but it's derived
	messages: Message[];
	threads: Thread[];
	workflows?: { [workflowId: string]: any };
	// Add registered_agents (object) and file_locks (object) to the schema the dashboard reads
	registered_agents?: { [agentId: string]: Agent };
	file_locks?: { [filePath: string]: any };
	// Add projects and goals
	projects?: { [projectId: string]: any };
	goals?: { [goalId: string]: any };
	// NEW: Add interactions to the schema
	interactions?: Interaction[];
}

// Default data structure should align with the file structure
const defaultData: Omit<DbSchema, "agents" | "interactions"> & {
	// Omit interactions here too
	registered_agents?: { [agentId: string]: Agent };
} = {
	// Omit 'agents' here
	messages: [],
	threads: [],
	workflows: {},
	registered_agents: {},
	file_locks: {},
	projects: {},
	goals: {},
};
const adapter = new JSONFile<typeof defaultData>(TEAM_COMMS_DB_PATH); // Use the type without 'agents'
const db = new Low(adapter, defaultData);

// --- Server Implementation ---
class AgentDashboardServer {
	private readonly mcpServer: Server; // Added readonly
	private readonly expressApp: express.Express; // Added readonly
	private httpServer: http.Server | null = null;
	private readonly publicDir = path.join(__dirname, "..", "public"); // Added readonly

	constructor() {
		// 1. Initialize MCP Server
		this.mcpServer = new Server(
			{ name: "agent-dashboard-server", version: "0.1.0" },
			{ capabilities: { resources: {}, tools: {} } } // No MCP tools exposed by dashboard for now
		);
		// Removed MCP tool handler setup as dashboard doesn't expose tools currently
		this.mcpServer.onerror = (error) =>
			console.error("[Dashboard MCP Error]", error);

		// 2. Initialize Express App
		this.expressApp = express();
		// Bind methods
		this.readDb = this.readDb.bind(this);
		this.handleGetDashboardData = this.handleGetDashboardData.bind(this);
		this.setupExpressRoutes = this.setupExpressRoutes.bind(this);
		this.start = this.start.bind(this);

		this.setupExpressRoutes(); // Setup Express routes
	}

	// Corrected readDb function
	private async readDb(): Promise<DbSchema> {
		console.log(`[${new Date().toISOString()}] Entering readDb function.`);
		try {
			console.log(
				`[${new Date().toISOString()}] Attempting db.read() on ${TEAM_COMMS_DB_PATH}`
			);
			await db.read();
			console.log(`[${new Date().toISOString()}] db.read() completed.`);

			// Initialize structure if empty/missing
			db.data ||= { ...defaultData };
			db.data.messages ||= [];
			db.data.threads ||= [];
			db.data.workflows ||= {};
			db.data.registered_agents ||= {};
			db.data.file_locks ||= {};
			db.data.projects ||= {};
			db.data.goals ||= {};

			// Derive agents array safely
			const agentsArray: Agent[] = Object.values(
				db.data.registered_agents || {}
			).map((agent) => ({ ...agent }));

			console.log(
				`[${new Date().toISOString()}] Derived agents array. Count: ${
					agentsArray.length
				}`
			);

			// Ensure threads is an array (handle potential object format from old data)
			let threadsArray: Thread[] = [];
			if (
				typeof db.data.threads === "object" &&
				db.data.threads !== null &&
				!Array.isArray(db.data.threads)
			) {
				console.warn(
					`[${new Date().toISOString()}] Warning: db.data.threads is an object, converting to array.`
				);
				threadsArray = Object.entries(db.data.threads).map(
					([id, threadData]: [string, any]) => ({
						id: id,
						title: threadData?.title || "Untitled Thread",
						creator_id: threadData?.creator_id || "unknown",
						participants: Array.isArray(threadData?.participants)
							? threadData.participants
							: [],
						created_at: threadData?.created_at || new Date().toISOString(),
					})
				);
			} else if (Array.isArray(db.data.threads)) {
				threadsArray = db.data.threads;
			} else {
				console.warn(
					`[${new Date().toISOString()}] Warning: db.data.threads is not an array or object. Initializing as empty array.`
				);
				threadsArray = [];
			}

			// Return the processed data structure
			return {
				messages: db.data.messages,
				threads: threadsArray, // Return as array
				workflows: db.data.workflows,
				registered_agents: db.data.registered_agents, // Keep original if needed elsewhere
				file_locks: db.data.file_locks,
				projects: db.data.projects,
				goals: db.data.goals,
				agents: agentsArray, // derived array
                // NEW: Calculate interactions based on messages and threads
                interactions: this.calculateInteractions(db.data.messages || [], threadsArray, agentsArray), // Pass derived threadsArray
			};
		} catch (error: any) {
			console.error(
				`[${new Date().toISOString()}] Error during db.read() or processing in readDb:`,
				error
			);
			if (error.code === "ENOENT") {
				console.error(
					`[${new Date().toISOString()}] Database file not found at ${TEAM_COMMS_DB_PATH}. Returning default data.`
				);
				return { ...defaultData, agents: [], interactions: [] }; // Use default with empty arrays
			}
			// Handle other potential errors like JSON parsing errors
			console.error(
				`[${new Date().toISOString()}] Unhandled error in readDb. Returning default data.`
			);
			return { ...defaultData, agents: [], interactions: [] }; // Return default on other errors
		}
	}

    // NEW: Helper function to calculate interactions
    private calculateInteractions(messages: Message[], threads: Thread[], agents: Agent[]): Interaction[] {
        const interactionMap: { [key: string]: Interaction } = {};
        const agentIds = new Set(agents.map(a => a.id));

        messages.forEach(msg => {
            if (!agentIds.has(msg.sender_id)) return; // Skip messages from unknown senders

            let targets: string[] = [];

            if (msg.recipient_id && agentIds.has(msg.recipient_id)) {
                // Direct message
                targets.push(msg.recipient_id);
            } else if (msg.thread_id) {
                // Thread message
                // Ensure threads is an array before finding
                const safeThreads = Array.isArray(threads) ? threads : [];
                const thread = safeThreads.find(t => t.id === msg.thread_id);
                if (thread && thread.participants) {
                    thread.participants.forEach(pId => {
                        if (pId !== msg.sender_id && agentIds.has(pId)) {
                            targets.push(pId);
                        }
                    });
                }
            }

            targets.forEach(targetId => {
                const key = [msg.sender_id, targetId].sort().join('-'); // Unique key for interaction pair
                if (!interactionMap[key]) {
                    interactionMap[key] = {
                        source: msg.sender_id,
                        target: targetId,
                        type: 'message',
                        timestamp: msg.timestamp,
                        count: 0
                    };
                }
                interactionMap[key].count++;
                // Update timestamp if this message is newer
                if (msg.timestamp > interactionMap[key].timestamp) {
                    interactionMap[key].timestamp = msg.timestamp;
                }
            });
        });

        return Object.values(interactionMap);
    }


	// Corrected handleGetDashboardData function
	private async handleGetDashboardData(args: any) {
		console.log(
			`[${new Date().toISOString()}] Handling GET /api/dashboard-data request.`
		);
		const data = await this.readDb(); // readDb now returns the correct structure
		const maxMessages =
			(args?.max_messages as number) ?? MAX_MESSAGES_PER_THREAD;

		// Ensure agents is always an array (already handled by readDb, but good practice)
		const agents = Array.isArray(data.agents) ? data.agents : [];
		const threadsArray = Array.isArray(data.threads) ? data.threads : [];

		// Add messages to threads array
		const allMessages = (data.messages || []).sort((a, b) =>
			b.timestamp.localeCompare(a.timestamp)
		);

		const threadsWithMessages = threadsArray
			.map((thread) => {
				if (!thread || typeof thread.id === "undefined") {
					console.warn(
						"Warning: Skipping invalid thread object during message mapping:",
						thread
					);
					return null;
				}
				const threadMessages = allMessages
					.filter((m) => m.thread_id === thread.id)
					.slice(0, maxMessages)
					.map((m) => ({
						id: m.id,
						sender_id: m.sender_id,
						content: m.content,
						timestamp: m.timestamp,
						urgent: m.urgent,
					}));
				return {
					...thread,
					messages: threadMessages.reverse(),
				};
			})
			.filter((thread) => thread !== null); // Filter out any potentially invalid threads

		return {
			agents: agents.map((a) => ({
				// Map necessary agent fields
				id: a.id,
				name: a.name,
				role: a.role,
				status: a.status,
				current_task: a.current_task,
				last_heartbeat: a.last_heartbeat,
				group: a.group,
				capabilities: a.capabilities,
				progress_metric: a.progress_metric,
				error_info: a.error_info,
				current_plan_summary: a.current_plan_summary,
			})),
			threads: threadsWithMessages, // Use the processed array
			workflows: data.workflows || {},
			projects: data.projects || {},
			goals: data.goals || {},
            interactions: data.interactions || [], // NEW: Include interactions
		};
	}

	// Removed MCP tool handlers as this server doesn't expose tools

	// --- Express Route Handlers ---
	private setupExpressRoutes() {
		this.expressApp.use(express.json()); // Middleware to parse JSON bodies
		this.expressApp.use(express.static(this.publicDir)); // Serve static files

		// API endpoint to get dashboard data
		this.expressApp.get(
			"/api/dashboard-data",
			async (req: Request, res: Response) => {
				console.log(
					`[${new Date().toISOString()}] GET /api/dashboard-data request received.`
				);
				try {
					const data = await this.handleGetDashboardData({}); // Call the corrected handler
					res.json(data); // Send the structured data
				} catch (error: any) {
					console.error(
						`[${new Date().toISOString()}] Error in /api/dashboard-data route:`,
						error
					);
					res.status(503).json({
						error: `Service temporarily unavailable: ${
							error?.message || "Failed to retrieve dashboard data."
						}`,
					});
				}
			}
		);

		// NEW: API endpoint to prepare the 'create_project' command
		// Needs to be async to call readDb if validation is added, but okay for now
		const handleStartProject = (req: Request, res: Response) => {
			console.log(
				`[${new Date().toISOString()}] POST /api/start-project request received.`
			);
			try {
				const { name, description, methodology, team_structure } = req.body;

				if (!name || !description) {
					return res
						.status(400)
						.json({ error: "Project Name and Description are required." });
				}

				const toolArgs = {
					name: name,
					description: description,
					...(methodology && { methodology: methodology }),
					...(team_structure && { team_structure: team_structure }),
				};

				const mcpCommand = {
					server_name: "team-communications",
					tool_name: "create_project",
					arguments: toolArgs,
				};

				console.log(
					`[${new Date().toISOString()}] Prepared create_project command for project: ${name}`
				);

				return res.json({
					success: true,
					message:
						"Project creation command prepared. Copy the command below and ask an agent (like Cline) to execute it using use_mcp_tool:",
					mcpCommand: mcpCommand,
				});
			} catch (error: any) {
				console.error(
					`[${new Date().toISOString()}] Error in /api/start-project:`,
					error
				);
				if (!res.headersSent) {
					return res.status(500).json({
						error:
							error.message ||
							"Internal Server Error preparing project command",
					});
				}
			}
		};
		this.expressApp.post("/api/start-project", handleStartProject);

		// API endpoint to trigger broadcast preparation
		this.expressApp.post(
			"/api/broadcast",
			async (req: Request, res: Response) => {
				// This endpoint now ONLY prepares the command, doesn't execute it.
				try {
					const {
						sender_id = "dashboard-broadcaster",
						recipient_ids,
						content,
						urgent = false,
					} = req.body;
					if (!content || (!recipient_ids && !req.body.broadcast_all)) {
						// Assuming broadcast_all might be a flag later
						throw new McpError(
							ErrorCode.InvalidParams,
							"Missing content or recipients/broadcast flag."
						);
					}

					let targetRecipients = recipient_ids;
					// If broadcasting to all, get all agent IDs (excluding self if applicable)
					if (req.body.broadcast_all) {
						const dbData = await this.readDb();
						targetRecipients = (dbData.agents || [])
							.map((a) => a.id)
							.filter((id) => id !== sender_id);
					}

					if (!targetRecipients || targetRecipients.length === 0) {
						throw new McpError(
							ErrorCode.InvalidParams,
							"No recipients specified or found for broadcast."
						);
					}

					// Prepare the command structure
					const mcpCommand = {
						server_name: "team-communications", // Target server
						tool_name: "broadcast_message", // Target tool
						arguments: {
							// Arguments for the tool
							sender_id: sender_id,
							recipient_ids: targetRecipients,
							content: content,
							urgent: urgent,
						},
					};

					res.json({
						success: true,
						message:
							"Broadcast prepared. Copy the command below and ask an agent (like me) to execute it using use_mcp_tool:",
						mcpCommand: mcpCommand,
					});
				} catch (error: any) {
					console.error("Error in /api/broadcast:", error);
					if (
						error instanceof McpError &&
						error.code === ErrorCode.InvalidParams
					) {
						res.status(400).json({ error: error.message });
					} else {
						res
							.status(500)
							.json({ error: error.message || "Internal Server Error" });
					}
				}
			}
		);

		// Serve the main dashboard HTML for the root path
		this.expressApp.get("/", (req, res) => {
			res.sendFile(path.join(this.publicDir, "dashboard.html"));
		});
	}

	// --- Server Startup ---
	async start() {
		// Renamed from run to start
		console.error(
			`[${new Date().toISOString()}] AgentDashboardServer start() method started.`
		);

		// Connect MCP Server (assuming SDK handles reconnection/errors internally)
		try {
			const transport = new StdioServerTransport();
			await this.mcpServer.connect(transport);
			console.error("Agent Dashboard MCP server running on stdio");
		} catch (mcpError) {
			console.error("Fatal: Failed to connect MCP server on stdio", mcpError);
			// Decide if the HTTP server should still start or if the process should exit
			// process.exit(1); // Option: Exit if MCP connection fails
		}

		// Start Express HTTP Server
		this.httpServer = this.expressApp.listen(WEB_SERVER_PORT, () => {
			console.error(
				`Agent Dashboard web interface running at http://localhost:${WEB_SERVER_PORT}`
			);
		});

		this.httpServer.on("error", (error) => {
			console.error(`HTTP Server Error: ${error.message}`);
			// Handle specific listen errors like EADDRINUSE
			if ((error as NodeJS.ErrnoException).code === "EADDRINUSE") {
				console.error(`Port ${WEB_SERVER_PORT} is already in use.`);
				process.exit(1);
			}
		});

		// Graceful shutdown
		process.on("SIGINT", async () => {
			console.error("Shutting down servers...");
			await this.mcpServer
				.close()
				.catch((e) => console.error("Error closing MCP server:", e));
			this.httpServer?.close((err) => {
				if (err) {
					console.error("Error closing HTTP server:", err);
					process.exit(1); // Exit with error if server doesn't close
				} else {
					console.error("HTTP server closed.");
					process.exit(0); // Exit cleanly
				}
			});
			// Force exit if servers don't close quickly
			setTimeout(() => {
				console.error("Forcing shutdown after timeout.");
				process.exit(1);
			}, 3000); // Reduced timeout
		});
		process.on("SIGTERM", () => {
			// Handle SIGTERM too
			console.log("SIGTERM signal received.");
			process.emit("SIGINT", "SIGINT"); // Trigger SIGINT handler
		});
	}
}

// --- Main Execution ---
const server = new AgentDashboardServer();
server.start().catch(console.error); // Call start instead of run
