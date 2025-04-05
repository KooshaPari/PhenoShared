import { WebSocketServer, WebSocket } from "ws";
// Create a simple authentication function
const authenticateClient = async (clientId, token) => {
    // Simple implementation - in a real app, this would validate against a database
    // For now, just return true to accept all connections
    console.log(`Authenticating client ${clientId} with token ${token || "none"}`);
    return true;
};
// Map to store WebSocket connections, keyed by Agent ID
export const wsConnections = new Map();
let wssInstance = null;
/**
 * Initializes and returns the WebSocket server instance.
 * Attaches event listeners for connection, message, and close events.
 */
export function initializeWebSocketServer(server) {
    if (wssInstance) {
        return wssInstance;
    }
    const wss = new WebSocketServer({ server });
    console.log("WebSocket server initialized.");
    wss.on("connection", (ws, req) => {
        console.log("Client connected.");
        // Use a flag to track authentication status
        let isAuthenticated = false;
        let agentId = null;
        // Set a timeout for authentication
        const authTimeout = setTimeout(() => {
            if (!isAuthenticated) {
                console.log("Client failed to authenticate within timeout.");
                ws.terminate(); // Close connection if not authenticated
            }
        }, 10000); // 10 seconds timeout
        ws.on("message", async (message) => {
            try {
                const parsedMessage = JSON.parse(message.toString());
                console.log("Received message:", parsedMessage);
                // Handle authentication message
                if (parsedMessage.type === "authenticate" && parsedMessage.agentId) {
                    const clientId = parsedMessage.agentId;
                    const token = parsedMessage.token; // Assuming a token is sent
                    // Simple authentication (replace with actual logic if needed)
                    const isValid = await authenticateClient(clientId, token); // Assume this function exists
                    if (isValid) {
                        isAuthenticated = true;
                        agentId = clientId;
                        clearTimeout(authTimeout); // Clear the timeout
                        wsConnections.set(agentId, ws); // Store authenticated connection
                        console.log(`Client ${agentId} authenticated and connection stored.`);
                        // Send confirmation back to client
                        ws.send(JSON.stringify({ type: "authenticated", status: "success" }));
                        // Send any pending messages? (Optional)
                    }
                    else {
                        console.log(`Authentication failed for client ${clientId}.`);
                        ws.send(JSON.stringify({
                            type: "authenticated",
                            status: "failed",
                            reason: "Invalid credentials",
                        }));
                        ws.terminate(); // Close connection on failed auth
                    }
                }
                // Handle other message types from authenticated clients
                else if (isAuthenticated && agentId) {
                    // Process other message types (e.g., agent actions, status updates)
                    console.log(`Received message from authenticated client ${agentId}:`, parsedMessage);
                    // Forward to other agents, process, etc.
                    // Example: messageEmitter.emit('websocket_message', { agentId, message: parsedMessage });
                }
                // Handle messages from unauthenticated clients (after initial auth period?)
                else {
                    console.log("Received message from unauthenticated client.");
                    // Optionally terminate connection
                    // ws.terminate();
                }
            }
            catch (error) {
                console.error("Failed to parse message or invalid message format:", error);
                // Optionally send an error message back to the client
                // ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
            }
        });
        ws.on("close", () => {
            console.log(`Client ${agentId || "(unauthenticated)"} disconnected.`);
            if (agentId) {
                wsConnections.delete(agentId); // Remove connection from map on disconnect
            }
            clearTimeout(authTimeout); // Clear timeout if client disconnects before auth
        });
        ws.on("error", (error) => {
            console.error("WebSocket error:", error);
            // Clean up connection if agentId is known
            if (agentId) {
                wsConnections.delete(agentId);
            }
            clearTimeout(authTimeout);
        });
    });
    wssInstance = wss;
    return wss;
}
/**
 * Retrieves the WebSocket server instance. Throws error if not initialized.
 */
export function getWebSocketServer() {
    if (!wssInstance) {
        throw new Error("WebSocket server has not been initialized.");
    }
    return wssInstance;
}
/**
 * Sends a message to a specific agent via WebSocket.
 */
export function sendMessageToAgent(agentId, message) {
    const ws = wsConnections.get(agentId);
    if (ws && ws.readyState === WebSocket.OPEN) {
        try {
            ws.send(JSON.stringify(message));
            console.log(`Sent message to ${agentId}:`, message);
        }
        catch (error) {
            console.error(`Failed to send message to ${agentId}:`, error);
        }
    }
    else {
        console.log(`Agent ${agentId} not connected or connection not open.`);
        // Optionally queue the message or handle the offline status
    }
}
