#!/usr/bin/env node
// Use standard imports with corrected subpaths
import { Server } from "@modelcontextprotocol/sdk/server/index.js"; // Import Server from server module
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"; // Import Transport from stdio module
import { McpError, ErrorCode, CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js"; // Import errors and needed schemas/types
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import path from "path";
import express from "express"; // Import Request and Response types
import { fileURLToPath } from "url";
// Removed child_process imports
// --- Configuration ---
const TEAM_COMMS_DB_PATH = "/Users/kooshapari/temp-PRODVERCEL/mcp_official-2/db.json";
const MAX_MESSAGES_PER_THREAD = 20;
const WEB_SERVER_PORT = process.env.PORT || 3000; // Port for the web dashboard
// Default data should reflect the actual structure read from db.json
const defaultData = {
    agents: [],
    messages: [],
    threads: [],
    workflows: {},
    registered_agents: {},
    file_locks: {},
    projects: {},
    goals: {},
};
const adapter = new JSONFile(TEAM_COMMS_DB_PATH);
const db = new Low(adapter, defaultData);
// --- Server Implementation ---
class AgentDashboardServer {
    constructor() {
        this.httpServer = null;
        // Helper to get directory name in ES modules
        this.__dirname = path.dirname(fileURLToPath(import.meta.url)); // Added readonly
        this.publicDir = path.join(this.__dirname, "..", "public"); // Added readonly
        // 1. Initialize MCP Server
        this.mcpServer = new Server({ name: "agent-dashboard-server", version: "0.1.0" }, { capabilities: { resources: {}, tools: {} } });
        this.setupMcpToolHandlers();
        this.mcpServer.onerror = (error) => console.error("[Dashboard MCP Error]", error);
        // 2. Initialize Express App
        this.expressApp = express();
        this.setupExpressRoutes();
    }
    async readDb() {
        var _a, _b, _c, _d, _e, _f, _g;
        console.log(`[${new Date().toISOString()}] Entering readDb function.`); // LOG: Entering readDb
        try {
            console.log(`[${new Date().toISOString()}] Attempting db.read() on ${TEAM_COMMS_DB_PATH}`); // LOG: Before read
            await db.read();
            console.log(`[${new Date().toISOString()}] db.read() completed.`); // LOG: After read
            // Initialize the entire structure if db.json was empty or missing
            db.data || (db.data = { ...defaultData });
            // Ensure each top-level key exists and has the correct type
            (_a = db.data).messages || (_a.messages = []);
            (_b = db.data).threads || (_b.threads = []);
            (_c = db.data).workflows || (_c.workflows = {});
            (_d = db.data).registered_agents || (_d.registered_agents = {});
            (_e = db.data).file_locks || (_e.file_locks = {});
            (_f = db.data).projects || (_f.projects = {}); // Initialize projects
            (_g = db.data).goals || (_g.goals = {}); // Initialize goals
            // Note: db.data.agents is intentionally NOT initialized here, as we derive it from registered_agents
            // After successful read, check if data is valid
            if (!db.data) {
                console.error(`[${new Date().toISOString()}] Critical Error: db.data is null/undefined after read() and initialization.`); // LOG: Critical error post-read
                // Return default structure to prevent downstream errors
                return { ...defaultData };
            }
            else {
                console.log(`[${new Date().toISOString()}] DB data structure seems okay after read.`); // LOG: Data looks ok
                // Optional: Log structure summary for verification
                // console.log(`[${new Date().toISOString()}] DB read structure:`,
                // 	JSON.stringify({
                // 		hasAgents: Array.isArray(db.data.agents),
                // 		agentCount: Array.isArray(db.data.agents) ? db.data.agents.length : -1,
                // 		hasMessages: Array.isArray(db.data.messages),
                // 		messageCount: Array.isArray(db.data.messages) ? db.data.messages.length : -1,
                // 		hasThreads: Array.isArray(db.data.threads),
                // 		threadCount: Array.isArray(db.data.threads) ? db.data.threads.length : -1
                // 	})
                // );
            }
            // --- Start Modifications ---
            // Convert registered_agents object to agents array for the dashboard
            let agentsArray = [];
            if (db.data.registered_agents &&
                typeof db.data.registered_agents === "object" &&
                !Array.isArray(db.data.registered_agents)) {
                agentsArray = Object.values(db.data.registered_agents);
                // Map last_seen if needed, though it's better to use last_heartbeat directly now
                // agentsArray = agentsArray.map(agent => ({ ...agent, last_seen: agent.last_heartbeat }));
            }
            else {
                console.warn("Warning: db.data.registered_agents is missing or not an object. Dashboard agent list will be empty.");
            }
            // Assign the derived array to db.data.agents for internal use within this server instance
            db.data.agents = agentsArray;
            console.log(`[${new Date().toISOString()}] Derived agents array. Count: ${db.data.agents.length}`); // LOG: Agent array derived
            // Ensure messages is an array, initialize if missing
            if (!Array.isArray(db.data.messages)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.messages is not an array. Initializing.`); // LOG: Messages not array
                console.warn("Warning: db.data.messages is missing or not an array. Initializing as empty array.");
                db.data.messages = [];
            }
            // Ensure threads is an array, convert from object if necessary
            if (typeof db.data.threads === "object" &&
                db.data.threads !== null &&
                !Array.isArray(db.data.threads)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.threads is an object, converting to array.`); // LOG: Threads is object
                // Convert object { threadId: threadData } to array [{ id: threadId, ...threadData }]
                db.data.threads = Object.entries(db.data.threads).map(([id, threadData]) => ({
                    id: id,
                    ...threadData, // Assume threadData has other Thread properties
                }));
            }
            else if (!Array.isArray(db.data.threads)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.threads is not an array or object. Initializing as empty array.`); // LOG: Threads not array/object
                db.data.threads = [];
            }
            // Ensure workflows is an object
            if (typeof db.data.workflows !== "object" ||
                db.data.workflows === null ||
                Array.isArray(db.data.workflows)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.workflows is not an object. Initializing as empty object.`); // LOG: Workflows not object
                db.data.workflows = {};
            }
            // Ensure file_locks is an object
            if (typeof db.data.file_locks !== "object" ||
                db.data.file_locks === null ||
                Array.isArray(db.data.file_locks)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.file_locks is not an object. Initializing as empty object.`); // LOG: Locks not object
                db.data.file_locks = {};
            }
            // Ensure projects is an object
            if (typeof db.data.projects !== "object" ||
                db.data.projects === null ||
                Array.isArray(db.data.projects)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.projects is not an object. Initializing as empty object.`); // LOG: Projects not object
                db.data.projects = {};
            }
            // Ensure goals is an object
            if (typeof db.data.goals !== "object" ||
                db.data.goals === null ||
                Array.isArray(db.data.goals)) {
                console.warn(`[${new Date().toISOString()}] Warning: db.data.goals is not an object. Initializing as empty object.`); // LOG: Goals not object
                db.data.goals = {};
            }
            // --- End Modifications ---
            // Return a structure consistent with DbSchema, including the derived agents array
            return {
                messages: db.data.messages,
                threads: db.data.threads,
                workflows: db.data.workflows,
                registered_agents: db.data.registered_agents,
                file_locks: db.data.file_locks,
                projects: db.data.projects, // Include projects
                goals: db.data.goals, // Include goals
                agents: db.data.agents, // derived array
            };
        }
        catch (error) {
            // Log more specific info about the read error
            console.error(`[${new Date().toISOString()}] Error during db.read() or processing in readDb:`, error); // LOG: Specific readDb error
            // Enhanced error logging with error type and stack trace
            console.error(`Error reading database file: ${error.constructor?.name || "Unknown Error Type"}` // Removed comma here
            // error // Don't log the full error object again here if already logged above
            );
            if (error.code === "ENOENT") {
                console.error(`[${new Date().toISOString()}] Database file not found at ${TEAM_COMMS_DB_PATH}. Returning empty data.`); // LOG: File not found in catch
                return { ...defaultData }; // Return default structure on file not found
            }
            if (error instanceof SyntaxError || error.message?.includes("JSON")) {
                console.error(`[${new Date().toISOString()}] JSON parsing error in database file. Returning empty data.`); // LOG: Parse error in catch
                return { ...defaultData }; // Return default structure on parse error
            }
            // Re-throw other unexpected errors
            console.error(`[${new Date().toISOString()}] Unexpected error in readDb. Rethrowing.`); // LOG: Unexpected error
            throw new Error(`Failed to read/process team communications data: ${error?.message || "Unknown error"}`);
        }
    }
    // --- MCP Tool Handlers ---
    setupMcpToolHandlers() {
        // Use the imported schema object here
        this.mcpServer.setRequestHandler(ListToolsRequestSchema, async () => ({
            tools: [
                // get_dashboard_data might be less useful now with the API, but keep it for agent-to-agent interaction
                {
                    name: "get_dashboard_data",
                    description: "Retrieves structured data for the agent monitoring dashboard (agent statuses, recent messages).",
                    inputSchema: {
                    /* ... same as before ... */
                    },
                },
                {
                    name: "prepare_orchestrated_message",
                    description: "Prepares the arguments needed to send a broadcast message via the team-communications server.",
                    inputSchema: {
                    /* ... same as before ... */
                    },
                },
            ],
        }));
        this.mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
            if (request.params.name === "get_dashboard_data") {
                return this.handleGetDashboardData(request.params.arguments);
            }
            if (request.params.name === "prepare_orchestrated_message") {
                return this.handlePrepareOrchestratedMessage(request.params.arguments);
            }
            throw new McpError(ErrorCode.MethodNotFound, `Unknown MCP tool: ${request.params.name}`);
        });
    }
    // Extracted logic for MCP tool 'get_dashboard_data'
    // Updated to include workflow summaries
    async handleGetDashboardData(args) {
        const data = await this.readDb();
        const maxMessages = args?.max_messages ?? MAX_MESSAGES_PER_THREAD;
        // Defensive checks (optional but good practice)
        const agents = Array.isArray(data.agents) ? data.agents : [];
        if (!Array.isArray(data.agents)) {
            console.warn("Warning: data.agents was not an array after readDb. Using empty array.");
        }
        const messages = Array.isArray(data.messages) ? data.messages : [];
        if (!Array.isArray(data.messages)) {
            console.warn("Warning: data.messages was not an array after readDb. Using empty array.");
        }
        const threadsArray = Array.isArray(data.threads) ? data.threads : [];
        if (!Array.isArray(data.threads)) {
            console.warn("Warning: data.threads was not an array after readDb. Using empty array.");
        }
        const threadsData = {};
        const allMessages = messages.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        // Process the threads using the guaranteed array format
        for (const thread of threadsArray) {
            if (!thread || typeof thread.id === "undefined") {
                console.warn("Warning: Skipping invalid thread object:", thread);
                continue;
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
            threadsData[thread.id] = {
                title: thread.title,
                participants: thread.participants,
                created_at: thread.created_at,
                messages: threadMessages.reverse(),
            };
        }
        return {
            content: [
                {
                    type: "json",
                    data: {
                        // Map all relevant fields from the derived agents array
                        agents: agents.map((a) => ({
                            id: a.id,
                            name: a.name,
                            role: a.role,
                            status: a.status,
                            current_task: a.current_task,
                            last_heartbeat: a.last_heartbeat, // Use correct field name
                            group: a.group,
                            capabilities: a.capabilities,
                            progress_metric: a.progress_metric,
                            error_info: a.error_info,
                            current_plan_summary: a.current_plan_summary,
                        })),
                        threads: threadsData,
                        // Return the full objects for detailed views
                        workflows: data.workflows || {},
                        projects: data.projects || {},
                        goals: data.goals || {},
                    },
                },
            ],
        };
    }
    // Extracted logic for MCP tool 'prepare_orchestrated_message'
    handlePrepareOrchestratedMessage(args) {
        if (!args ||
            typeof args !== "object" ||
            !args.sender_id ||
            !args.recipient_ids ||
            !args.content) {
            throw new McpError(ErrorCode.InvalidParams, "Missing required arguments for prepare_orchestrated_message");
        }
        return {
            content: [
                {
                    type: "json",
                    data: {
                        server_name: "team-communications",
                        tool_name: "broadcast_message",
                        arguments: {
                            sender_id: args.sender_id,
                            recipient_ids: args.recipient_ids,
                            content: args.content,
                            urgent: args.urgent ?? false,
                        },
                    },
                },
                {
                    type: "text",
                    text: "Use the returned JSON data with the `use_mcp_tool` to send the broadcast message via the 'team-communications' server.",
                },
            ],
        };
    }
    // --- Express Route Handlers ---
    setupExpressRoutes() {
        this.expressApp.use(express.json()); // Middleware to parse JSON bodies
        this.expressApp.use(express.static(this.publicDir)); // Serve static files
        // API endpoint to get dashboard data
        this.expressApp.get("/api/dashboard-data", async (req, res) => {
            // Add types
            console.log(`[${new Date().toISOString()}] GET /api/dashboard-data request received.`); // LOG: Request received
            try {
                // Reuse the logic from the MCP tool handler, but format for HTTP response
                console.log(`[${new Date().toISOString()}] Calling handleGetDashboardData...`); // LOG: Calling handler
                const mcpResponse = await this.handleGetDashboardData({}); // Use default max messages
                console.log(`[${new Date().toISOString()}] handleGetDashboardData returned.`); // LOG: Handler returned
                const jsonData = mcpResponse.content.find((c) => c.type === "json")?.data;
                if (jsonData) {
                    console.log(`[${new Date().toISOString()}] Sending dashboard data response.`); // LOG: Sending response
                    // Optionally log a small part of the data to verify structure, e.g., agent count
                    // console.log(`[${new Date().toISOString()}] Data sample: ${JSON.stringify({ agentCount: jsonData.agents?.length })}`);
                    res.json(jsonData);
                }
                else {
                    console.error(`[${new Date().toISOString()}] Failed to extract JSON data from MCP response for /api/dashboard-data`); // LOG: JSON extraction failed
                    res.status(500).json({ error: "Failed to format dashboard data" });
                }
            }
            catch (error) {
                // Log the specific error encountered in this route
                console.error(`[${new Date().toISOString()}] Error in /api/dashboard-data route:`, error); // LOG: Route error
                // Return 503 for any error during data retrieval/processing
                res.status(503).json({
                    error: `Service temporarily unavailable: ${error?.message || "Failed to retrieve dashboard data."}`,
                });
            }
        });
        // NEW: API endpoint to prepare the 'create_project' command
        const handleStartProject = (req, res) => {
            console.log(`[${new Date().toISOString()}] POST /api/start-project request received.`); // LOG: Request received
            try {
                const { name, description, methodology, team_structure } = req.body;
                if (!name || !description) {
                    // Use return to stop execution after sending response
                    return res
                        .status(400)
                        .json({ error: "Project Name and Description are required." });
                }
                // Prepare the arguments for the create_project tool
                const toolArgs = {
                    name: name,
                    description: description,
                    // Only include optional fields if they have values
                    ...(methodology && { methodology: methodology }),
                    ...(team_structure && { team_structure: team_structure }),
                    // Assuming default status is handled by the tool/db
                };
                // Prepare the MCP command structure to be executed by an agent
                const mcpCommand = {
                    server_name: "team-communications", // Or the actual server hosting project_management tools
                    tool_name: "create_project",
                    arguments: toolArgs,
                };
                console.log(`[${new Date().toISOString()}] Prepared create_project command for project: ${name}`); // LOG: Command prepared
                // Return the prepared command to the frontend
                // Use return to stop execution after sending response
                return res.json({
                    success: true,
                    message: "Project creation command prepared. Copy the command below and ask an agent (like Cline) to execute it using use_mcp_tool:",
                    mcpCommand: mcpCommand,
                });
            }
            catch (error) {
                console.error(`[${new Date().toISOString()}] Error in /api/start-project:`, error); // LOG: Route error
                // Ensure response is sent only once in case of error
                if (!res.headersSent) {
                    return res
                        .status(500)
                        .json({
                        error: error.message ||
                            "Internal Server Error preparing project command",
                    });
                }
            }
        };
        this.expressApp.post("/api/start-project", handleStartProject);
        // API endpoint to trigger broadcast preparation (Reverted)
        this.expressApp.post("/api/broadcast", async (req, res) => {
            try {
                // Call the *local* MCP tool preparation logic
                const mcpResponse = this.handlePrepareOrchestratedMessage(req.body);
                const toolCallData = mcpResponse.content.find((c) => c.type === "json")?.data;
                if (toolCallData) {
                    // Return the prepared command for the frontend to display
                    res.json({
                        success: true,
                        message: "Broadcast prepared. Copy the command below and ask an agent (like me) to execute it using use_mcp_tool:",
                        mcpCommand: toolCallData,
                    });
                }
                else {
                    res
                        .status(500)
                        .json({ error: "Failed to prepare broadcast message" });
                }
            }
            catch (error) {
                console.error("Error in /api/broadcast:", error);
                if (error instanceof McpError &&
                    error.code === ErrorCode.InvalidParams) {
                    res.status(400).json({ error: error.message });
                }
                else {
                    res
                        .status(500)
                        .json({ error: error.message || "Internal Server Error" });
                }
            }
        });
        // Serve the main dashboard HTML for the root path
        this.expressApp.get("/", (req, res) => {
            res.sendFile(path.join(this.publicDir, "dashboard.html"));
        });
    }
    // --- Server Startup ---
    async run() {
        console.error(`[${new Date().toISOString()}] AgentDashboardServer run() method started.`); // <-- ADDED VERY EARLY LOG
        // Start MCP Server on stdio
        const transport = new StdioServerTransport();
        await this.mcpServer.connect(transport);
        console.error("Agent Dashboard MCP server running on stdio");
        // Start Express HTTP Server
        this.httpServer = this.expressApp.listen(WEB_SERVER_PORT, () => {
            console.error(`Agent Dashboard web interface running at http://localhost:${WEB_SERVER_PORT}`);
        });
        // Graceful shutdown
        process.on("SIGINT", async () => {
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
