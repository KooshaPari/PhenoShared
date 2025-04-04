import { Server as SocketIOServer, Socket } from 'socket.io';
import { RedisClientType as RedisClientBaseType } from 'redis'; // Keep original import for potential other uses
import { RedisClientType } from '@redis/client'; // Import the specific type
import { NatsConnection, Subscription } from 'nats';
import logger from './utils/logger';

// Message types
export enum MessageType {
  AGENT_STATUS = 'agent_status',
  AGENT_MESSAGE = 'agent_message',
  THREAD_UPDATE = 'thread_update',
  PROJECT_UPDATE = 'project_update',
  WORKFLOW_UPDATE = 'workflow_update',
  SYSTEM_NOTIFICATION = 'system_notification',
}

// WebSocket message interface
export interface WebSocketMessage {
  type: MessageType;
  payload: any;
  timestamp: string;
}

// Setup WebSocket server
export const setupWebSocketServer = (
  io: SocketIOServer,
  redisClient: RedisClientType, // Use the explicitly imported RedisClientType
  natsClient: NatsConnection
) => {
  // Store connected clients
  const connectedClients: Map<string, Socket> = new Map();
  // Subscribe to NATS subjects
  const subscriptions: Subscription[] = [];
  
  // Subscribe to agent status updates
  const agentStatusSub = natsClient.subscribe('agent.status');
  subscriptions.push(agentStatusSub);
  
  (async () => {
    for await (const msg of agentStatusSub) {
      try {
        const data = JSON.parse(msg.data.toString());
        
        // Broadcast to all clients
        io.emit('message', {
          type: MessageType.AGENT_STATUS,
          payload: data,
          timestamp: new Date().toISOString(),
        });
        
        // Log status change
        logger.info(`Agent ${data.agentId} status changed to ${data.status}`);
      } catch (error) {
        logger.error(`Error processing agent status message: ${error}`);
      }
    }
  })();
  
  // Subscribe to agent messages
  const agentMessageSub = natsClient.subscribe('agent.message');
  subscriptions.push(agentMessageSub);
  
  (async () => {
    for await (const msg of agentMessageSub) {
      try {
        const data = JSON.parse(msg.data.toString());
        
        // Broadcast to all clients
        io.emit('message', {
          type: MessageType.AGENT_MESSAGE,
          payload: data,
          timestamp: new Date().toISOString(),
        });
        
        // Log message
        logger.info(`Message from ${data.senderId} to ${data.recipientId}`);
      } catch (error) {
        logger.error(`Error processing agent message: ${error}`);
      }
    }
  })();
  
  // Subscribe to thread updates
  const threadUpdateSub = natsClient.subscribe('thread.update');
  subscriptions.push(threadUpdateSub);
  
  (async () => {
    for await (const msg of threadUpdateSub) {
      try {
        const data = JSON.parse(msg.data.toString());
        
        // Broadcast to all clients
        io.emit('message', {
          type: MessageType.THREAD_UPDATE,
          payload: data,
          timestamp: new Date().toISOString(),
        });
        
        // Log thread update
        logger.info(`Thread ${data.threadId} updated`);
      } catch (error) {
        logger.error(`Error processing thread update: ${error}`);
      }
    }
  })();
  
  // Subscribe to project updates
  const projectUpdateSub = natsClient.subscribe('project.update');
  subscriptions.push(projectUpdateSub);
  
  (async () => {
    for await (const msg of projectUpdateSub) {
      try {
        const data = JSON.parse(msg.data.toString());
        
        // Broadcast to all clients
        io.emit('message', {
          type: MessageType.PROJECT_UPDATE,
          payload: data,
          timestamp: new Date().toISOString(),
        });
        
        // Log project update
        logger.info(`Project ${data.projectId} updated`);
      } catch (error) {
        logger.error(`Error processing project update: ${error}`);
      }
    }
  })();
  
  // Subscribe to workflow updates
  const workflowUpdateSub = natsClient.subscribe('workflow.update');
  subscriptions.push(workflowUpdateSub);
  
  (async () => {
    for await (const msg of workflowUpdateSub) {
      try {
        const data = JSON.parse(msg.data.toString());
        
        // Broadcast to all clients
        io.emit('message', {
          type: MessageType.WORKFLOW_UPDATE,
          payload: data,
          timestamp: new Date().toISOString(),
        });
        
        // Log workflow update
        logger.info(`Workflow ${data.workflowId} updated`);
      } catch (error) {
        logger.error(`Error processing workflow update: ${error}`);
      }
    }
  })();
  
  // Subscribe to system notifications
  const systemNotificationSub = natsClient.subscribe('system.notification');
  subscriptions.push(systemNotificationSub);
  
  (async () => {
    for await (const msg of systemNotificationSub) {
      try {
        const data = JSON.parse(msg.data.toString());
        
        // Broadcast to all clients
        io.emit('message', {
          type: MessageType.SYSTEM_NOTIFICATION,
          payload: data,
          timestamp: new Date().toISOString(),
        });
        
        // Log notification
        logger.info(`System notification: ${data.message}`);
      } catch (error) {
        logger.error(`Error processing system notification: ${error}`);
      }
    }
  })();
  
  // Handle client connections
  io.on('connection', (socket: Socket) => {
    const clientId = socket.id;
    connectedClients.set(clientId, socket);
    
    logger.info(`Client connected: ${clientId}`);
    
    // Send initial system notification
    socket.emit('message', {
      type: MessageType.SYSTEM_NOTIFICATION,
      payload: {
        level: 'info',
        message: 'Connected to MCP WebSocket server',
      },
      timestamp: new Date().toISOString(),
    });
    
    // Handle client messages
    socket.on('message', async (message: WebSocketMessage) => {
      try {
        logger.info(`Received message from client ${clientId}: ${message.type}`);
        
        // Process message based on type
        switch (message.type) {
          case MessageType.AGENT_STATUS:
            // Publish to NATS
            natsClient.publish('agent.status', JSON.stringify(message.payload));
            break;
            
          case MessageType.AGENT_MESSAGE:
            // Publish to NATS
            natsClient.publish('agent.message', JSON.stringify(message.payload));
            break;
            
          case MessageType.THREAD_UPDATE:
            // Publish to NATS
            natsClient.publish('thread.update', JSON.stringify(message.payload));
            break;
            
          case MessageType.PROJECT_UPDATE:
            // Publish to NATS
            natsClient.publish('project.update', JSON.stringify(message.payload));
            break;
            
          case MessageType.WORKFLOW_UPDATE:
            // Publish to NATS
            natsClient.publish('workflow.update', JSON.stringify(message.payload));
            break;
            
          default:
            logger.warn(`Unknown message type: ${message.type}`);
        }
      } catch (error) {
        logger.error(`Error processing client message: ${error}`);
      }
    });
    
    // Handle heartbeat
    socket.on('heartbeat', () => {
      socket.emit('heartbeat', { timestamp: new Date().toISOString() });
    });
    
    // Handle disconnection
    socket.on('disconnect', () => {
      connectedClients.delete(clientId);
      logger.info(`Client disconnected: ${clientId}`);
    });
  });
  
  // Handle server shutdown
  const cleanup = () => {
    // Unsubscribe from all NATS subjects
    subscriptions.forEach(sub => sub.unsubscribe());
    
    // Close all client connections
    connectedClients.forEach(socket => {
      socket.disconnect(true);
    });
    
    logger.info('WebSocket server cleaned up');
  };
  
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  
  return {
    io,
    cleanup,
  };
};
