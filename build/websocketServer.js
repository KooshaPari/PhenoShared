import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
/**
 * WebSocket server for the MCP hub-and-spoke model
 *
 * This server acts as the central hub for all MCP agents to connect to.
 * It handles agent registration, message routing, and connection management.
 */
export class WebSocketServerManager {
    constructor(options) {
        this.wss = null;
        this.clients = new Map();
        this.messageHandlers = [];
        this.heartbeatInterval = null;
        this.heartbeatIntervalMs = 30000; // 30 seconds by default
        this.port = options.port;
        if (options.heartbeatIntervalMs) {
            this.heartbeatIntervalMs = options.heartbeatIntervalMs;
        }
    }
    /**
     * Start the WebSocket server
     */
    start() {
        return new Promise((resolve, reject) => {
            try {
                // Try to find an available port
                this.findAvailablePort(this.port, 10)
                    .then((port) => {
                    // Create WebSocket server
                    this.wss = new WebSocketServer({ port });
                    console.error(`WebSocket server started on port ${port}`);
                    // Set up connection handler
                    this.wss.on("connection", (ws) => {
                        const client = new WebSocketClient(ws);
                        console.error(`[WebSocket Server] Client connected`);
                        // Handle messages
                        ws.on("message", (data) => {
                            this.handleMessage(data, client);
                        });
                        // Handle disconnection
                        ws.on("close", () => {
                            console.error(`[WebSocket Server] Client disconnected: ${client.getId() || "unknown"}`);
                            const clientId = client.getId();
                            if (clientId) {
                                this.clients.delete(clientId);
                            }
                        });
                        // Handle errors
                        ws.on("error", (error) => {
                            console.error(`[WebSocket Server] Client error: ${client.getId() || "unknown"}`, error);
                        });
                    });
                    // Handle server errors
                    this.wss.on("error", (error) => {
                        console.error("[WebSocket Server] Server error:", error);
                        reject(error);
                    });
                    // Start the heartbeat interval
                    this.startHeartbeat();
                    resolve(port);
                })
                    .catch((error) => {
                    console.error("Failed to find available port:", error);
                    reject(error);
                });
            }
            catch (error) {
                console.error("Failed to start WebSocket server:", error);
                reject(error);
            }
        });
    }
    /**
     * Handle incoming messages
     */
    handleMessage(data, client) {
        try {
            const message = JSON.parse(data.toString());
            console.error(`[WebSocket Server] Received from ${client.getId() || "unknown"}: ${JSON.stringify(message)}`);
            // Handle identification messages
            if (message.type === "identify" && message.agentId) {
                const agentId = message.agentId;
                // Check if this agent is already connected
                if (this.clients.has(agentId)) {
                    const existingClient = this.clients.get(agentId);
                    if (existingClient && existingClient !== client) {
                        console.error(`[WebSocket Server] Agent ${agentId} is already connected. Disconnecting old client.`);
                        existingClient.disconnect("Reconnected from another client");
                    }
                }
                // Set client ID and store in map
                client.setId(agentId);
                client.setType(message.agentType || "unknown");
                client.setCapabilities(message.capabilities || []);
                this.clients.set(agentId, client);
                // Send confirmation
                client.send({
                    type: "identified",
                    agentId,
                    message: "Successfully identified",
                });
                console.error(`[WebSocket Server] Client identified as ${agentId} (${client.getType()})`);
            }
            // Handle message routing
            else if (message.type === "message" && message.recipient) {
                const recipientId = message.recipient;
                const recipientClient = this.clients.get(recipientId);
                if (recipientClient) {
                    // Forward message to recipient
                    recipientClient.send(message);
                    // Send delivery confirmation to sender
                    client.send({
                        type: "message_delivered",
                        messageId: message.id || Date.now(),
                        recipient: recipientId,
                    });
                }
                else {
                    // Recipient not found
                    client.send({
                        type: "message_failed",
                        messageId: message.id || Date.now(),
                        recipient: recipientId,
                        reason: "Recipient not found or offline",
                    });
                }
            }
            // Notify all message handlers
            this.messageHandlers.forEach((handler) => {
                try {
                    handler(message, client);
                }
                catch (error) {
                    console.error("Error in message handler:", error);
                }
            });
        }
        catch (error) {
            console.error("Error processing WebSocket message:", error);
        }
    }
    /**
     * Find an available port starting from the given port
     */
    findAvailablePort(startPort, maxAttempts) {
        return new Promise((resolve, reject) => {
            let port = startPort;
            let attempts = 0;
            const tryPort = () => {
                if (attempts >= maxAttempts) {
                    reject(new Error(`Failed to find an available port after ${maxAttempts} attempts`));
                    return;
                }
                const server = createServer();
                server.once("error", (err) => {
                    if (err.code === "EADDRINUSE") {
                        console.error(`Port ${port} is already in use, trying port ${port + 1}...`);
                        port++;
                        attempts++;
                        server.close();
                        tryPort();
                    }
                    else {
                        server.close();
                        reject(err);
                    }
                });
                server.once("listening", () => {
                    server.close(() => {
                        resolve(port);
                    });
                });
                server.listen(port);
            };
            tryPort();
        });
    }
    /**
     * Register a message handler
     */
    onMessage(handler) {
        this.messageHandlers.push(handler);
    }
    /**
     * Broadcast a message to all connected clients
     */
    broadcast(message, excludeClientId) {
        this.clients.forEach((client, clientId) => {
            if (!excludeClientId || clientId !== excludeClientId) {
                client.send(message);
            }
        });
    }
    /**
     * Send a message to a specific client
     */
    sendTo(clientId, message) {
        const client = this.clients.get(clientId);
        if (client) {
            return client.send(message);
        }
        return false;
    }
    /**
     * Get all connected clients
     */
    getClients() {
        return this.clients;
    }
    /**
     * Get the port the server is running on
     */
    getPort() {
        return this.port;
    }
    /**
     * Start the heartbeat interval to keep connections alive and detect disconnected clients
     */
    startHeartbeat() {
        // Clear any existing interval
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
        }
        // Start a new interval
        this.heartbeatInterval = setInterval(() => {
            const clientCount = this.clients.size;
            console.error(`[WebSocket Server] Sending heartbeat to ${clientCount} clients`);
            // Send heartbeat to all connected clients
            this.broadcast({
                type: "heartbeat",
                timestamp: new Date().toISOString(),
                connectedClients: Array.from(this.clients.keys()),
            });
            // Check for clients that haven't responded to heartbeats
            // This could be implemented with a response tracking mechanism
        }, this.heartbeatIntervalMs);
    }
    /**
     * Stop the WebSocket server
     */
    stop() {
        if (this.wss) {
            // Stop the heartbeat interval
            if (this.heartbeatInterval) {
                clearInterval(this.heartbeatInterval);
                this.heartbeatInterval = null;
            }
            // Disconnect all clients
            this.clients.forEach((client) => {
                client.disconnect("Server shutting down");
            });
            // Clear clients map
            this.clients.clear();
            // Close server
            this.wss.close();
            this.wss = null;
            console.error("WebSocket server stopped");
        }
    }
}
/**
 * WebSocket client connected to the server
 */
class WebSocketClient {
    constructor(ws) {
        this.id = null;
        this.type = "unknown";
        this.capabilities = [];
        this.ws = ws;
    }
    /**
     * Send a message to the client
     */
    send(message) {
        if (this.ws.readyState === WebSocket.OPEN) {
            try {
                this.ws.send(JSON.stringify(message));
                return true;
            }
            catch (error) {
                console.error(`Error sending message to client ${this.id || "unknown"}:`, error);
                return false;
            }
        }
        return false;
    }
    /**
     * Disconnect the client
     */
    disconnect(reason) {
        if (this.ws.readyState === WebSocket.OPEN) {
            if (reason) {
                this.send({
                    type: "disconnect",
                    reason,
                });
            }
            this.ws.close();
        }
    }
    /**
     * Get the client ID
     */
    getId() {
        return this.id;
    }
    /**
     * Set the client ID
     */
    setId(id) {
        this.id = id;
    }
    /**
     * Get the client type
     */
    getType() {
        return this.type;
    }
    /**
     * Set the client type
     */
    setType(type) {
        this.type = type;
    }
    /**
     * Get the client capabilities
     */
    getCapabilities() {
        return this.capabilities;
    }
    /**
     * Set the client capabilities
     */
    setCapabilities(capabilities) {
        this.capabilities = capabilities;
    }
}
