"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupWebSocketServer = exports.MessageType = void 0;
const logger_1 = __importDefault(require("./utils/logger"));
// TaskDistributor is likely used elsewhere to initiate dispatch, not directly in websocket setup
// Message types
var MessageType;
(function (MessageType) {
    MessageType["AGENT_STATUS"] = "agent_status";
    MessageType["AGENT_MESSAGE"] = "agent_message";
    MessageType["THREAD_UPDATE"] = "thread_update";
    MessageType["PROJECT_UPDATE"] = "project_update";
    MessageType["WORKFLOW_UPDATE"] = "workflow_update";
    MessageType["SYSTEM_NOTIFICATION"] = "system_notification";
    MessageType["CLIENT_REGISTER"] = "client_register";
    MessageType["CLIENT_DEREGISTER"] = "client_deregister";
    MessageType["CLIENT_HEARTBEAT"] = "client_heartbeat";
    MessageType["TASK_REQUEST"] = "task_request";
    MessageType["TASK_RESPONSE"] = "task_response";
    MessageType["QUERY_REQUEST"] = "query_request";
    MessageType["QUERY_RESPONSE"] = "query_response";
    MessageType["DISPATCH_TASK"] = "dispatch_task";
})(MessageType || (exports.MessageType = MessageType = {}));
// Setup WebSocket server
const setupWebSocketServer = (io, redisClient, // Use the explicitly imported RedisClientType
natsClient, 
// Add the new services as parameters
taskQueue, capabilityRegistry, resultAggregator) => {
    // Store connected clients
    const connectedClients = new Map();
    // Subscribe to NATS subjects
    const subscriptions = [];
    // Subscribe to agent status updates
    const agentStatusSub = natsClient.subscribe("agent.status");
    subscriptions.push(agentStatusSub);
    (async () => {
        for await (const msg of agentStatusSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: MessageType.AGENT_STATUS,
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log status change
                logger_1.default.info(`Agent ${data.agentId} status changed to ${data.status}`);
            }
            catch (error) {
                logger_1.default.error(`Error processing agent status message: ${error}`);
            }
        }
    })();
    // Subscribe to agent messages
    const agentMessageSub = natsClient.subscribe("agent.message");
    subscriptions.push(agentMessageSub);
    (async () => {
        for await (const msg of agentMessageSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: MessageType.AGENT_MESSAGE,
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log message
                logger_1.default.info(`Message from ${data.senderId} to ${data.recipientId}`);
            }
            catch (error) {
                logger_1.default.error(`Error processing agent message: ${error}`);
            }
        }
    })();
    // Subscribe to thread updates
    const threadUpdateSub = natsClient.subscribe("thread.update");
    subscriptions.push(threadUpdateSub);
    (async () => {
        for await (const msg of threadUpdateSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: MessageType.THREAD_UPDATE,
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log thread update
                logger_1.default.info(`Thread ${data.threadId} updated`);
            }
            catch (error) {
                logger_1.default.error(`Error processing thread update: ${error}`);
            }
        }
    })();
    // Subscribe to project updates
    const projectUpdateSub = natsClient.subscribe("project.update");
    subscriptions.push(projectUpdateSub);
    (async () => {
        for await (const msg of projectUpdateSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: MessageType.PROJECT_UPDATE,
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log project update
                logger_1.default.info(`Project ${data.projectId} updated`);
            }
            catch (error) {
                logger_1.default.error(`Error processing project update: ${error}`);
            }
        }
    })();
    // Subscribe to workflow updates
    const workflowUpdateSub = natsClient.subscribe("workflow.update");
    subscriptions.push(workflowUpdateSub);
    (async () => {
        for await (const msg of workflowUpdateSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: MessageType.WORKFLOW_UPDATE,
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log workflow update
                logger_1.default.info(`Workflow ${data.workflowId} updated`);
            }
            catch (error) {
                logger_1.default.error(`Error processing workflow update: ${error}`);
            }
        }
    })();
    // Subscribe to system notifications
    const systemNotificationSub = natsClient.subscribe("system.notification");
    subscriptions.push(systemNotificationSub);
    (async () => {
        for await (const msg of systemNotificationSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: MessageType.SYSTEM_NOTIFICATION,
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log notification
                logger_1.default.info(`System notification: ${data.message}`);
            }
            catch (error) {
                logger_1.default.error(`Error processing system notification: ${error}`);
            }
        }
    })();
    // Subscribe to client registrations
    const clientRegisterSub = natsClient.subscribe("client.register");
    subscriptions.push(clientRegisterSub);
    (async () => {
        for await (const msg of clientRegisterSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: "client_registered",
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log client registration
                logger_1.default.info(`Client registered: ${data.id} (${data.type})`);
            }
            catch (error) {
                logger_1.default.error(`Error processing client registration: ${error}`);
            }
        }
    })();
    // Subscribe to client deregistrations
    const clientDeregisterSub = natsClient.subscribe("client.deregister");
    subscriptions.push(clientDeregisterSub);
    (async () => {
        for await (const msg of clientDeregisterSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: "client_deregistered",
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log client deregistration
                logger_1.default.info(`Client deregistered: ${data.id}`);
            }
            catch (error) {
                logger_1.default.error(`Error processing client deregistration: ${error}`);
            }
        }
    })();
    // Subscribe to task responses
    const taskResponseSub = natsClient.subscribe("task.response");
    subscriptions.push(taskResponseSub);
    (async () => {
        for await (const msg of taskResponseSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: "task_completed",
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Update task status and store result
                if (taskQueue.updateTask) {
                    await taskQueue.updateTask(data.task_id, {
                        status: "completed",
                        result: data.result,
                    });
                }
                // Store the result
                if (resultAggregator.storeResult) {
                    await resultAggregator.storeResult({
                        task_id: data.task_id,
                        agent_id: data.agent_id || "unknown",
                        content: data.result,
                    });
                }
                // Log task completion
                logger_1.default.info(`Task ${data.task_id} completed by ${data.agent_id || "unknown agent"}`);
            }
            catch (error) {
                logger_1.default.error(`Error processing task response: ${error}`);
            }
        }
    })();
    // Subscribe to query responses
    const queryResponseSub = natsClient.subscribe("query.response");
    subscriptions.push(queryResponseSub);
    (async () => {
        for await (const msg of queryResponseSub) {
            try {
                const data = JSON.parse(msg.data.toString());
                // Broadcast to all clients
                io.emit("message", {
                    type: "query_completed",
                    payload: data,
                    timestamp: new Date().toISOString(),
                });
                // Log query completion
                logger_1.default.info(`Query completed: ${data.query_id}`);
            }
            catch (error) {
                logger_1.default.error(`Error processing query response: ${error}`);
            }
        }
    })();
    // *** NEW: Subscribe to dispatch_task messages ***
    const dispatchTaskSub = natsClient.subscribe(MessageType.DISPATCH_TASK);
    subscriptions.push(dispatchTaskSub);
    (async () => {
        for await (const msg of dispatchTaskSub) {
            try {
                const dispatchData = JSON.parse(msg.data.toString());
                const { task, targetClientId } = dispatchData;
                logger_1.default.info(`Dispatching task ${task.id} to client ${targetClientId}`);
                // Get client information from Redis
                const clientData = await redisClient.hGetAll(`client:${targetClientId}`);
                if (clientData && clientData.socket_id) {
                    // Forward task to client via direct socket
                    const targetSocket = connectedClients.get(clientData.socket_id);
                    if (targetSocket) {
                        targetSocket.emit("message", {
                            type: "task", // Use a simple 'task' type for the client-facing message
                            payload: task, // Send the full task object
                            timestamp: new Date().toISOString(),
                        });
                        logger_1.default.info(`Task ${task.id} sent to socket ${clientData.socket_id}`);
                    }
                    else {
                        logger_1.default.warn(`Client socket ${clientData.socket_id} not found in active connections for client ${targetClientId}. Task ${task.id} not dispatched.`);
                        // Optionally requeue or mark task as failed
                    }
                }
                else {
                    logger_1.default.warn(`Client ${targetClientId} not found in Redis. Task ${task.id} not dispatched.`);
                    // Optionally requeue or mark task as failed
                }
            }
            catch (error) {
                logger_1.default.error(`Error processing dispatch_task message: ${error}`);
            }
        }
    })();
    // *** END NEW ***
    // Handle client connections
    io.on("connection", (socket) => {
        const clientId = socket.id;
        connectedClients.set(clientId, socket);
        logger_1.default.info(`Client connected: ${clientId}`);
        // Send initial system notification
        socket.emit("message", {
            type: MessageType.SYSTEM_NOTIFICATION,
            payload: {
                level: "info",
                message: "Connected to MCP WebSocket server",
            },
            timestamp: new Date().toISOString(),
        });
        // Handle client messages
        socket.on("message", async (message) => {
            try {
                logger_1.default.info(`Received message from client ${clientId}: ${message.type}`);
                // Process message based on type
                switch (message.type) {
                    case MessageType.AGENT_STATUS:
                        // Publish to NATS
                        natsClient.publish("agent.status", JSON.stringify(message.payload));
                        break;
                    case MessageType.AGENT_MESSAGE:
                        // Publish to NATS
                        natsClient.publish("agent.message", JSON.stringify(message.payload));
                        break;
                    case MessageType.THREAD_UPDATE:
                        // Publish to NATS
                        natsClient.publish("thread.update", JSON.stringify(message.payload));
                        break;
                    case MessageType.PROJECT_UPDATE:
                        // Publish to NATS
                        natsClient.publish("project.update", JSON.stringify(message.payload));
                        break;
                    case MessageType.WORKFLOW_UPDATE:
                        // Publish to NATS
                        natsClient.publish("workflow.update", JSON.stringify(message.payload));
                        break;
                    case MessageType.CLIENT_REGISTER:
                        // Handle client registration
                        logger_1.default.info(`Registering client: ${message.payload.id} (${message.payload.type})`);
                        // Store client information in Redis
                        await redisClient.hSet(`client:${message.payload.id}`, {
                            id: message.payload.id,
                            name: message.payload.name,
                            type: message.payload.type,
                            status: "online",
                            capabilities: JSON.stringify(message.payload.capabilities || []), // Store capabilities in Redis too
                            socket_id: clientId,
                            last_heartbeat: new Date().toISOString(),
                        });
                        // Register agent capabilities
                        await capabilityRegistry.registerAgent(message.payload.id, message.payload.capabilities || []);
                        // Add client ID to socket data
                        socket.data.clientId = message.payload.id;
                        // Publish client registration to NATS
                        natsClient.publish("client.register", JSON.stringify(message.payload));
                        // Send acknowledgement
                        socket.emit("message", {
                            type: "register_ack",
                            payload: {
                                id: message.payload.id,
                                status: "registered",
                            },
                            timestamp: new Date().toISOString(),
                        });
                        break;
                    case MessageType.CLIENT_DEREGISTER:
                        // Handle client deregistration
                        const deregClientId = message.payload.id || socket.data.clientId;
                        if (deregClientId) {
                            logger_1.default.info(`Deregistering client: ${deregClientId}`);
                            // Remove client information from Redis
                            await redisClient.del(`client:${deregClientId}`);
                            // Deregister agent capabilities
                            // await capabilityRegistry.removeAgent(deregClientId); // Assuming removeAgent method exists
                            // Publish client deregistration to NATS
                            natsClient.publish("client.deregister", JSON.stringify({
                                id: deregClientId,
                            }));
                        }
                        break;
                    case MessageType.CLIENT_HEARTBEAT:
                        // Handle client heartbeat
                        const heartbeatClientId = message.payload.id || socket.data.clientId;
                        if (heartbeatClientId) {
                            // Update last heartbeat in Redis
                            await redisClient.hSet(`client:${heartbeatClientId}`, {
                                last_heartbeat: new Date().toISOString(),
                            });
                            // Also update heartbeat in capability registry
                            if (capabilityRegistry.updateHeartbeat) {
                                await capabilityRegistry.updateHeartbeat(heartbeatClientId);
                            }
                        }
                        break;
                    case MessageType.TASK_REQUEST:
                        // Add task to the queue instead of forwarding directly
                        try {
                            const taskId = await taskQueue.addTask({
                                type: message.payload.task_type || "generic", // Extract or define task type
                                data: message.payload.data, // Task specific data
                                priority: message.payload.priority || "medium",
                                dependencies: message.payload.dependencies || [],
                            });
                            logger_1.default.info(`Task request received and added to queue with ID: ${taskId}`);
                            // Optionally send an acknowledgement back to the requester
                            socket.emit("message", {
                                type: "task_request_ack",
                                payload: { taskId },
                                timestamp: new Date().toISOString(),
                            });
                            // TaskDistributor will pick this up later
                        }
                        catch (queueError) {
                            logger_1.default.error(`Failed to add task to queue: ${queueError}`);
                            // Optionally notify the requester of the failure
                            socket.emit("message", {
                                type: "task_request_fail",
                                payload: { error: "Failed to queue task" },
                                timestamp: new Date().toISOString(),
                            });
                        }
                        break;
                    case MessageType.TASK_RESPONSE:
                        // Handle task response
                        logger_1.default.info(`Task response from client: ${socket.data.clientId}`);
                        // Publish task response to NATS
                        natsClient.publish("task.response", JSON.stringify(message.payload));
                        break;
                    case MessageType.QUERY_REQUEST:
                        // Handle query request
                        logger_1.default.info(`Query request for client: ${message.payload.client_id}`);
                        // Get client information from Redis
                        const queryClientData = await redisClient.hGetAll(`client:${message.payload.client_id}`);
                        if (queryClientData && queryClientData.socket_id) {
                            // Forward query to client
                            const targetSocket = connectedClients.get(queryClientData.socket_id);
                            if (targetSocket) {
                                targetSocket.emit("message", {
                                    type: "query",
                                    payload: {
                                        id: message.payload.id,
                                        prompt: message.payload.prompt,
                                        system_prompt: message.payload.system_prompt,
                                        parameters: message.payload.parameters,
                                    },
                                    timestamp: new Date().toISOString(),
                                });
                            }
                            else {
                                logger_1.default.warn(`Client socket not found: ${queryClientData.socket_id}`);
                            }
                        }
                        else {
                            logger_1.default.warn(`Client not found: ${message.payload.client_id}`);
                        }
                        break;
                    case MessageType.QUERY_RESPONSE:
                        // Handle query response
                        logger_1.default.info(`Query response from client: ${socket.data.clientId}`);
                        // Publish query response to NATS
                        natsClient.publish("query.response", JSON.stringify(message.payload));
                        break;
                    default:
                        logger_1.default.warn(`Unknown message type: ${message.type}`);
                }
            }
            catch (error) {
                logger_1.default.error(`Error processing client message: ${error}`);
            }
        });
        // Handle heartbeat
        socket.on("heartbeat", () => {
            socket.emit("heartbeat", { timestamp: new Date().toISOString() });
        });
        // Handle disconnection
        socket.on("disconnect", () => {
            connectedClients.delete(clientId);
            logger_1.default.info(`Client disconnected: ${clientId}`);
        });
    });
    // Handle server shutdown
    const cleanup = () => {
        // Unsubscribe from all NATS subjects
        subscriptions.forEach((sub) => sub.unsubscribe());
        // Close all client connections
        connectedClients.forEach((socket) => {
            socket.disconnect(true);
        });
        logger_1.default.info("WebSocket server cleaned up");
    };
    process.on("SIGINT", cleanup);
    process.on("SIGTERM", cleanup);
    return {
        io,
        cleanup,
    };
};
exports.setupWebSocketServer = setupWebSocketServer;
//# sourceMappingURL=websocket.js.map