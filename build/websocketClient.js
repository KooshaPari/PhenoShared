import { WebSocket } from "ws";
/**
 * WebSocket client for connecting to the central MCP server
 *
 * This client implements the hub-and-spoke model where all agents
 * connect to a central WebSocket server for communication.
 */
export class WebSocketClient {
    constructor(options) {
        this.ws = null;
        this.capabilities = ["communication", "collaboration"];
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.reconnectBaseDelay = 2000; // Start with 2 seconds
        this.reconnectTimer = null;
        this.messageHandlers = [];
        this.isConnected = false;
        this.autoReconnect = true;
        this.serverUrl = options.serverUrl;
        this.agentId = options.agentId;
        this.agentType = options.agentType;
        if (options.capabilities) {
            this.capabilities = options.capabilities;
        }
        if (options.autoReconnect !== undefined) {
            this.autoReconnect = options.autoReconnect;
        }
        if (options.maxReconnectAttempts !== undefined) {
            this.maxReconnectAttempts = options.maxReconnectAttempts;
        }
    }
    /**
     * Connect to the WebSocket server
     */
    connect() {
        // Clear any existing reconnect timer
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        return new Promise((resolve, reject) => {
            try {
                console.error(`Connecting to WebSocket server at ${this.serverUrl}`);
                this.ws = new WebSocket(this.serverUrl);
                // Set up event handlers
                this.ws.on("open", () => {
                    console.error(`Connected to WebSocket server at ${this.serverUrl}`);
                    this.isConnected = true;
                    this.reconnectAttempts = 0;
                    // Send identification message
                    this.sendIdentification();
                    resolve();
                });
                this.ws.on("message", (data) => {
                    this.handleMessage(data);
                });
                this.ws.on("error", (error) => {
                    console.error("WebSocket client error:", error);
                    if (!this.isConnected) {
                        reject(error);
                    }
                });
                this.ws.on("close", (code, reason) => {
                    const reasonStr = reason ? reason.toString() : "Unknown reason";
                    console.error(`Connection to WebSocket server closed: Code ${code}, Reason: ${reasonStr}`);
                    this.isConnected = false;
                    // Only attempt to reconnect if auto-reconnect is enabled
                    if (this.autoReconnect) {
                        this.reconnect();
                    }
                });
            }
            catch (error) {
                console.error("Failed to connect to WebSocket server:", error);
                reject(error);
            }
        });
    }
    /**
     * Send a message to the server
     */
    send(message) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            console.error("Cannot send message: not connected to server");
            return false;
        }
        try {
            this.ws.send(JSON.stringify(message));
            return true;
        }
        catch (error) {
            console.error("Error sending message:", error);
            return false;
        }
    }
    /**
     * Send identification message to the server
     */
    sendIdentification() {
        this.send({
            type: "identify",
            agentId: this.agentId,
            agentType: this.agentType,
            capabilities: this.capabilities,
            timestamp: new Date().toISOString(),
        });
    }
    /**
     * Handle incoming messages
     */
    handleMessage(data) {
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
            }
            else if (message.type === "error") {
                console.error(`Server error: ${message.message}`);
            }
            else if (message.type === "heartbeat") {
                // Respond to heartbeat to keep connection alive
                this.send({
                    type: "heartbeat_response",
                    agentId: this.agentId,
                    timestamp: new Date().toISOString(),
                });
                console.error(`Received heartbeat from server, connected clients: ${message.connectedClients?.length || 0}`);
            }
            else if (message.type === "disconnect") {
                console.error(`Server requested disconnect: ${message.reason || "No reason provided"}`);
                this.close();
            }
            // Notify all message handlers
            this.messageHandlers.forEach((handler) => {
                try {
                    handler(message);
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
     * Attempt to reconnect to the server with exponential backoff
     */
    reconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error(`Maximum reconnection attempts (${this.maxReconnectAttempts}) reached. Giving up.`);
            return;
        }
        // Calculate delay with exponential backoff and some randomness
        const delay = this.reconnectBaseDelay * Math.pow(1.5, this.reconnectAttempts) +
            Math.random() * 1000;
        this.reconnectAttempts++;
        console.error(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${Math.round(delay / 1000)} seconds...`);
        // Store the timer so we can cancel it if needed
        this.reconnectTimer = setTimeout(() => {
            console.error(`Reconnecting to ${this.serverUrl}...`);
            this.connect().catch((error) => {
                console.error("Reconnection failed:", error);
            });
        }, delay);
    }
    /**
     * Register a message handler
     */
    onMessage(handler) {
        this.messageHandlers.push(handler);
    }
    /**
     * Check if connected to the server
     */
    isConnectedToServer() {
        return this.isConnected;
    }
    /**
     * Close the connection
     */
    close() {
        // Cancel any pending reconnection attempts
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        if (this.ws) {
            // Try to send a graceful disconnect message
            if (this.ws.readyState === WebSocket.OPEN) {
                try {
                    this.send({
                        type: "disconnect",
                        agentId: this.agentId,
                        reason: "Client initiated disconnect",
                    });
                }
                catch (error) {
                    console.error("Error sending disconnect message:", error);
                }
            }
            this.ws.close();
            this.ws = null;
            this.isConnected = false;
        }
    }
    /**
     * Send a message to another agent via the central server
     */
    sendToAgent(recipientId, content, messageType = "message") {
        return this.send({
            type: messageType,
            sender: this.agentId,
            recipient: recipientId,
            content,
            timestamp: new Date().toISOString(),
            id: `msg_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        });
    }
    /**
     * Get the agent ID
     */
    getAgentId() {
        return this.agentId;
    }
    /**
     * Get the agent type
     */
    getAgentType() {
        return this.agentType;
    }
    /**
     * Set whether to automatically reconnect
     */
    setAutoReconnect(autoReconnect) {
        this.autoReconnect = autoReconnect;
    }
}
