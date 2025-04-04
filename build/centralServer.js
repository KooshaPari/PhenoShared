#!/usr/bin/env node
import { WebSocketServerManager } from "./websocketServer.js";
/**
 * Central MCP WebSocket Server
 *
 * This script runs a standalone WebSocket server that acts as the central hub
 * for all MCP agents to connect to. It handles agent registration and message routing.
 *
 * This implements the hub-and-spoke model where all agents connect to this central
 * server for WebSocket communication, while non-WebSocket communication remains decentralized.
 */
// Parse command line arguments
const args = process.argv.slice(2);
const portArg = args.find((arg) => arg.startsWith("--port="));
const heartbeatArg = args.find((arg) => arg.startsWith("--heartbeat="));
// Default values
let port = 8080;
let heartbeatInterval = 30000; // 30 seconds by default
// Parse port argument
if (portArg) {
    const portValue = portArg.split("=")[1];
    if (portValue && !isNaN(parseInt(portValue))) {
        port = parseInt(portValue);
    }
}
// Parse heartbeat interval argument
if (heartbeatArg) {
    const heartbeatValue = heartbeatArg.split("=")[1];
    if (heartbeatValue && !isNaN(parseInt(heartbeatValue))) {
        heartbeatInterval = parseInt(heartbeatValue) * 1000; // Convert to milliseconds
    }
}
// Environment variables take precedence
if (process.env.MCP_PORT && !isNaN(parseInt(process.env.MCP_PORT))) {
    port = parseInt(process.env.MCP_PORT);
}
if (process.env.MCP_HEARTBEAT_INTERVAL &&
    !isNaN(parseInt(process.env.MCP_HEARTBEAT_INTERVAL))) {
    heartbeatInterval = parseInt(process.env.MCP_HEARTBEAT_INTERVAL) * 1000;
}
console.log("Starting MCP Central Server...");
console.log(`Initial port: ${port}`);
console.log(`Heartbeat interval: ${heartbeatInterval / 1000} seconds`);
// Create and start the WebSocket server
const server = new WebSocketServerManager({
    port,
    heartbeatIntervalMs: heartbeatInterval,
});
// Start the server
server
    .start()
    .then((actualPort) => {
    console.log(`MCP Central Server running on port ${actualPort}`);
    console.log(`Server URL: ws://localhost:${actualPort}`);
    console.log(`Use --ws-server=ws://localhost:${actualPort} --mode=client when starting MCP agents`);
    // Register message handler for logging and routing
    server.onMessage((message, client) => {
        // Log different message types
        switch (message.type) {
            case "message":
                console.log(`Message from ${client.getId() ?? "unknown"} to ${message.recipient}: ${message.content}`);
                break;
            case "identify":
                console.log(`Agent identified: ${message.agentId} (${message.agentType || "unknown type"})`);
                break;
            case "heartbeat_response":
                // Optionally log heartbeat responses
                // console.log(`Heartbeat response from ${message.agentId}`);
                break;
            default:
                // Log other message types
                console.log(`Received ${message.type} message from ${client.getId() ?? "unknown"}`);
        }
    });
})
    .catch((error) => {
    console.error("Failed to start MCP Central Server:", error);
    process.exit(1);
});
// Handle graceful shutdown
process.on("SIGINT", () => {
    console.log("Shutting down MCP Central Server...");
    server.stop();
    process.exit(0);
});
process.on("SIGTERM", () => {
    console.log("Shutting down MCP Central Server...");
    server.stop();
    process.exit(0);
});
