#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebSocketServer, WebSocket } from "ws"; // Added WebSocket import
import os from "os"; // Import os module for hostname
import { execSync } from "child_process"; // Import execSync for process detection
// Import our custom tools and resources
import { registerCommunicationTools } from "./tools/communication.js";
import { registerCollaborationTools } from "./tools/collaboration.js";
import { registerWorkflowTools } from "./tools/workflows.js"; // Added workflow tools
import { registerKnowledgeProxyTools } from "./tools/knowledge_proxy.js";
import { registerRoleTools } from "./tools/roles.js"; // Added role tools
import { registerFileLockingTools } from "./tools/file_locking.js"; // <-- Import new tools
import { registerAntiJamTools } from "./tools/anti_jam.js"; // <-- Import anti-jam tools
import { registerProjectManagementTools } from "./tools/project_management.js"; // <-- Import project tools
import { registerThreadDiscoveryTools } from "./tools/thread_discovery.js"; // <-- Import thread discovery tools
import { registerCriticalCommunicationTools } from "./tools/critical_communication.js"; // <-- Import critical communication tools
import { registerAgentResources } from "./resources/agents.js";
import { registerCollaborationPrompts } from "./prompts/collaboration.js";
import { readDb, writeDb } from "./dbUtils.js"; // <-- Import DB utils
// Parse command line arguments
const args = process.argv.slice(2);
const modeArg = args.find((arg) => arg.startsWith("--mode="));
const serverArg = args.find((arg) => arg.startsWith("--ws-server="));
const portArg = args.find((arg) => arg.startsWith("--ws-port="));
const autoIdentifyArg = args.find((arg) => arg.startsWith("--auto-identify="));
// Default values
let mode = "standalone"; // "server", "client", or "standalone"
let serverUrl = "ws://localhost:8080";
let port = 8080;
let autoIdentify = false;
// Parse arguments
if (modeArg) {
    const modeValue = modeArg.split("=")[1];
    if (["server", "client", "standalone"].includes(modeValue)) {
        mode = modeValue;
    }
}
if (serverArg && mode === "client") {
    serverUrl = serverArg.split("=")[1];
}
if (portArg && (mode === "server" || mode === "standalone")) {
    const portValue = portArg.split("=")[1];
    if (portValue && !isNaN(parseInt(portValue))) {
        port = parseInt(portValue);
    }
}
if (autoIdentifyArg) {
    const autoIdentifyValue = autoIdentifyArg.split("=")[1];
    autoIdentify = autoIdentifyValue.toLowerCase() === "true";
}
// Environment variables take precedence
if (process.env.MCP_MODE) {
    if (["server", "client", "standalone"].includes(process.env.MCP_MODE)) {
        mode = process.env.MCP_MODE;
    }
}
if (process.env.MCP_SERVER_URL && mode === "client") {
    serverUrl = process.env.MCP_SERVER_URL;
}
if (process.env.MCP_PORT && (mode === "server" || mode === "standalone")) {
    port = parseInt(process.env.MCP_PORT);
}
if (process.env.MCP_AUTO_IDENTIFY) {
    autoIdentify = process.env.MCP_AUTO_IDENTIFY.toLowerCase() === "true";
}
// Determine agent ID and type
let agentId = process.env.AGENT_ID;
let agentType = process.env.AGENT_TYPE;
// Function to detect the environment and determine agent type and ID
function detectEnvironment() {
    // Default values
    let type = "unknown";
    let source = "default";
    // Check for specific environment variables
    if (process.env.CLAUDE_VERSION || process.env.ANTHROPIC_API_KEY) {
        type = "claude";
        source = "env_var";
    }
    else if (process.env.OPENAI_API_KEY) {
        type = "gpt";
        source = "env_var";
    }
    else if (process.env.GEMINI_API_KEY) {
        type = "gemini";
        source = "env_var";
    }
    // Check for specific parent process names
    try {
        // Using the imported execSync
        const stdout = execSync(`ps -p ${process.ppid} -o comm=`, {
            encoding: "utf8",
        });
        const parentName = stdout.trim();
        if (parentName.includes("Code") || parentName.includes("code")) {
            // VS Code - likely Claude extension
            type = "claude";
            source = "vscode";
        }
        else if (parentName.includes("Chrome") || parentName.includes("chrome")) {
            // Chrome - likely Gemini
            type = "gemini";
            source = "chrome";
        }
        else if (parentName.includes("Anthropic") ||
            parentName.includes("Claude")) {
            // Claude desktop app
            type = "claude";
            source = "desktop";
        }
    }
    catch (error) {
        console.error("Error detecting parent process:", error);
    }
    // Generate a unique ID based on type and timestamp
    // Using the imported os module
    const hostname = os.hostname().replace(/[^a-zA-Z0-9]/g, "_");
    const timestamp = Date.now().toString().slice(-6);
    const id = `${type}_${hostname}_${timestamp}`;
    console.log(`Auto-identified as agent: ${id} (${type}) via ${source}`);
    return { id, type };
}
// Auto-identify agent if enabled
if (autoIdentify || !agentId || !agentType) {
    const { id, type } = detectEnvironment();
    agentId = agentId ?? id;
    agentType = agentType ?? type;
}
// Ensure we have values
agentId = agentId || `agent-${Date.now()}`;
agentType = agentType || "unknown";
// Server port for HTTP API (separate from WebSocket port)
const serverPort = process.env.SERVER_PORT
    ? parseInt(process.env.SERVER_PORT)
    : 3000;
const AGENT_INACTIVITY_THRESHOLD_SECONDS = 15 * 60; // 15 minutes
const THREAD_AGE_THRESHOLD_SECONDS = 60 * 60; // 1 hour
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
console.error(`Starting Cross-Agent MCP Server`);
console.error(`Agent ID: ${agentId}`);
console.error(`Agent Type: ${agentType}`);
// Map to store WebSocket connections, keyed by agentId
export const wsConnections = new Map(); // Exported for dbUtils
/**
 * Create and configure the MCP server
 */
const server = new McpServer({
    name: "CrossAgentServer",
    version: "1.0.0",
    description: "MCP server for cross-agent communication and collaboration",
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
console.log("Registering Thread Discovery Tools..."); // <-- Add log
registerThreadDiscoveryTools(server); // <-- Register thread discovery tools
console.log("Registering Critical Communication Tools..."); // <-- Add log
registerCriticalCommunicationTools(server); // <-- Register critical communication tools
console.log("Registering Collaboration Prompts...");
registerCollaborationPrompts(server);
// Note: Agent registration should happen via the 'register_agent' tool by the agent itself,
// not automatically within the server startup logic unless this server represents a specific agent.
// console.error(`Registering agent: ${agentId} (${agentType})`); // Commented out automatic registration
// Use stdio transport by default for Claude Desktop and Roocode CLI integration
const transport = new StdioServerTransport();
await server.connect(transport);
// --- Periodic Cleanup for Inactive Agents and Old Threads ---
async function periodicCleanup() {
    // Renamed function
    console.log(`[${new Date().toISOString()}] Running periodic cleanup (inactive agents, old threads)...`);
    try {
        const db = await readDb();
        const now = Date.now();
        let agentChangesMade = false;
        let threadChangesMade = false;
        const agentsToDelete = [];
        const threadsToDelete = []; // Keep track of threads to delete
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
            }
            else {
                // Handle agents with no heartbeat (shouldn't happen if registered correctly, but good practice)
                console.warn(`Agent ${agentId} has no last_heartbeat timestamp. Consider removing manually if stale.`);
            }
        }
        // Delete marked agents
        agentsToDelete.forEach((agentId) => {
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
        db.threads = db.threads.filter((thread) => {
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
            }
            else {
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
            if (agentChangesMade)
                logMessage += ` Deleted ${agentsToDelete.length} agent(s): ${agentsToDelete.join(", ")}.`;
            if (threadChangesMade)
                logMessage += ` Deleted ${threadsToDelete.length} old thread(s).`;
            console.log(logMessage);
        }
        else {
            console.log("Periodic cleanup finished, no changes needed.");
        }
    }
    catch (error) {
        console.error("Error during periodic cleanup:", error);
    }
}
// Run cleanup immediately and then periodically
periodicCleanup();
const cleanupIntervalId = setInterval(periodicCleanup, CLEANUP_INTERVAL_MS);
// --- WebSocket Server Setup ---
// Simple function to create WebSocket server with basic port fallback
function createWebSocketServer(basePort) {
    // Try a few ports in sequence if the base port is taken
    const maxPortAttempts = 10;
    let port = basePort;
    for (let attempt = 0; attempt < maxPortAttempts; attempt++) {
        try {
            // Try to create the WebSocket server on the current port
            const wss = new WebSocketServer({ port });
            console.error(`WebSocket server started on port ${port}`);
            return { wss, port };
        }
        catch (error) {
            // If port is in use, try the next port
            if (error.code === "EADDRINUSE") {
                console.error(`Port ${port} is already in use, trying port ${port + 1}...`);
                port++;
            }
            else {
                // For other errors, log and rethrow
                console.error(`Failed to start WebSocket server:`, error);
                throw error;
            }
        }
    }
    // If we get here, we couldn't find an available port
    throw new Error(`Failed to find an available port after ${maxPortAttempts} attempts starting from port ${basePort}`);
}
// WebSocket configuration
let initialPort = port;
let operationMode = mode; // Use the mode from above
// Parse WebSocket port argument
if (portArg) {
    const portValue = portArg.split("=")[1];
    if (portValue && !isNaN(parseInt(portValue))) {
        initialPort = parseInt(portValue);
    }
}
// Parse WebSocket server URL (for client mode)
if (serverArg) {
    serverUrl = serverArg.split("=")[1];
    if (serverUrl) {
        operationMode = "client";
    }
}
// Parse operation mode explicitly if provided
if (modeArg) {
    const modeValue = modeArg.split("=")[1];
    if (modeValue === "client" || modeValue === "standalone") {
        operationMode = modeValue;
    }
}
// Environment variables take precedence
if (process.env.WEBSOCKET_PORT &&
    !isNaN(parseInt(process.env.WEBSOCKET_PORT))) {
    initialPort = parseInt(process.env.WEBSOCKET_PORT);
}
if (process.env.WEBSOCKET_SERVER) {
    serverUrl = process.env.WEBSOCKET_SERVER;
    operationMode = "client";
}
if (process.env.WEBSOCKET_MODE) {
    if (process.env.WEBSOCKET_MODE === "client" ||
        process.env.WEBSOCKET_MODE === "standalone") {
        operationMode = process.env.WEBSOCKET_MODE;
    }
}
// Log the configuration
console.error(`WebSocket configuration:`);
console.error(`- Mode: ${operationMode}`);
if (operationMode === "standalone") {
    console.error(`- Attempting to start WebSocket server on port ${initialPort}`);
}
else {
    console.error(`- Connecting to WebSocket server at ${serverUrl}`);
}
// Initialize WebSocket based on mode
let wss = null;
let wsClient = null;
let WEBSOCKET_PORT = port;
// Initialize based on mode
if (mode === "server" || mode === "standalone") {
    // Run as WebSocket server
    try {
        const wsServerInfo = createWebSocketServer(port);
        wss = wsServerInfo.wss;
        WEBSOCKET_PORT = wsServerInfo.port;
        // Set up WebSocket server event handlers
        setupWebSocketHandlers();
        console.error(`WebSocket server successfully initialized on port ${WEBSOCKET_PORT}`);
    }
    catch (error) {
        console.error("Failed to initialize WebSocket server:", error);
        // Continue without WebSocket functionality
        console.error("Continuing without WebSocket functionality");
    }
}
else if (mode === "client") {
    // Run as WebSocket client connecting to central server
    try {
        console.error(`Connecting to WebSocket server at ${serverUrl}`);
        wsClient = new WebSocket(serverUrl);
        // Set up WebSocket client event handlers
        wsClient.on("open", () => {
            console.error(`Connected to WebSocket server at ${serverUrl}`);
            // Send identification message
            if (wsClient) {
                wsClient.send(JSON.stringify({
                    type: "identify",
                    agentId,
                    agentType,
                    capabilities: ["communication", "collaboration"],
                }));
            }
        });
        wsClient.on("message", (data) => {
            try {
                const message = JSON.parse(data.toString());
                console.error(`[WebSocket Client] Received: ${JSON.stringify(message)}`);
                // Handle different message types
                if (message.type === "identified") {
                    console.error(`Successfully identified with server as ${message.agentId}`);
                }
                else if (message.type === "message") {
                    // Handle incoming message from another agent
                    console.error(`Received message from ${message.sender}: ${message.content}`);
                    // Process message...
                }
                else if (message.type === "error") {
                    console.error(`Server error: ${message.message}`);
                }
            }
            catch (error) {
                console.error("Error processing WebSocket message:", error);
            }
        });
        wsClient.on("error", (error) => {
            console.error("WebSocket client error:", error);
        });
        wsClient.on("close", () => {
            console.error("Connection to WebSocket server closed");
            // Attempt to reconnect after a delay
            setTimeout(() => {
                console.error("Attempting to reconnect...");
                // Recursive reconnection attempt
                wsClient = new WebSocket(serverUrl);
                // Re-attach event handlers...
            }, 5000);
        });
    }
    catch (error) {
        console.error("Failed to connect to WebSocket server:", error);
        console.error("Continuing without WebSocket functionality");
    }
}
// Function to set up WebSocket event handlers
function setupWebSocketHandlers() {
    if (!wss) {
        console.error("Cannot set up WebSocket handlers: WebSocket server is not initialized");
        return;
    }
    wss.on("connection", (ws) => {
        // Explicitly type ws
        console.log(`[WebSocket] Client connected`);
        // Temporary variable to hold agentId for this connection
        let connectionAgentId = null;
        // Handle messages FROM clients (e.g., identification)
        ws.on("message", (messageBuffer) => {
            try {
                const messageString = messageBuffer.toString();
                const messageData = JSON.parse(messageString);
                console.log("[WebSocket] Received:", messageData);
                // --- Client Identification Logic ---
                if (messageData.type === "identify" && messageData.agentId) {
                    const incomingAgentId = messageData.agentId;
                    console.log(`[WebSocket] Identifying client as ${incomingAgentId}`);
                    // Store the agentId for this connection (attach to ws object)
                    ws.agentId = incomingAgentId; // Attach agentId directly to ws object (use cautiously)
                    // Add the connection to our map
                    wsConnections.set(incomingAgentId, ws);
                    // Send confirmation
                    ws.send(JSON.stringify({ type: "identified", agentId: incomingAgentId }));
                }
                else {
                    // Handle other message types if needed, or ignore/warn
                    console.warn("[WebSocket] Received unknown message type or format:", messageData);
                }
            }
            catch (error) {
                console.error("[WebSocket] Error processing message:", error);
                // Optionally send an error back to the client
                ws.send(JSON.stringify({
                    type: "error",
                    message: "Invalid JSON or processing error",
                }));
            }
        });
        ws.on("close", () => {
            const disconnectedAgentId = ws.agentId; // Retrieve stored agentId
            console.log(`[WebSocket] Client ${disconnectedAgentId ?? "(unauthenticated)"} disconnected`);
            // --- Cleanup on Disconnect ---
            if (disconnectedAgentId) {
                console.log(`[WebSocket] Removing connection for ${disconnectedAgentId}`);
                wsConnections.delete(disconnectedAgentId);
            }
        });
        ws.on("error", (error) => {
            const errorAgentId = ws.agentId; // Retrieve stored agentId
            console.error(`[WebSocket] Connection error for client ${errorAgentId ?? "(unauthenticated)"}:`, error);
            // --- Cleanup on Error ---
            if (errorAgentId) {
                console.log(`[WebSocket] Removing connection for ${errorAgentId} due to error.`);
                wsConnections.delete(errorAgentId);
            }
        });
        // Send a connection confirmation message (optional)
        // ws.send(JSON.stringify({ type: 'connected' }));
    });
}
// Export the WebSocket server instance (might be null if initialization failed)
export { wss };
// --- End WebSocket Server Setup ---
// Log successful initialization
console.error(`Cross-Agent MCP Server initialized successfully`);
console.error(`Periodic cleanup (agents/threads) scheduled every ${CLEANUP_INTERVAL_MS / 1000} seconds.`);
console.error(`Ready to handle requests from ${agentType} agent: ${agentId}`);
// Graceful shutdown for interval
process.on("SIGINT", async () => {
    console.error("Stopping periodic cleanup interval...");
    clearInterval(cleanupIntervalId);
    // Existing shutdown logic...
    console.error("Closing WebSocket server...");
    if (wss) {
        wss.close((err) => {
            // Close WebSocket server
            if (err)
                console.error("Error closing WebSocket server:", err);
            else
                console.error("WebSocket server closed.");
            server
                .close()
                .then(() => {
                console.error("MCP Server closed.");
                process.exit(0);
            })
                .catch((e) => {
                console.error("Error closing MCP server:", e);
                process.exit(1);
            });
        });
    }
    else {
        console.error("No WebSocket server to close.");
        server
            .close()
            .then(() => {
            console.error("MCP Server closed.");
            process.exit(0);
        })
            .catch((e) => {
            console.error("Error closing MCP server:", e);
            process.exit(1);
        });
    }
});
