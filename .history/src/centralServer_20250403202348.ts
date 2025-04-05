#!/usr/bin/env node

import { WebSocketServerManager } from './websocketServer';

/**
 * Central MCP WebSocket Server
 * 
 * This script runs a standalone WebSocket server that acts as the central hub
 * for all MCP agents to connect to. It handles agent registration and message routing.
 */

// Parse command line arguments
const args = process.argv.slice(2);
const portArg = args.find(arg => arg.startsWith('--port='));

// Default port
let port = 8080;

// Parse port argument
if (portArg) {
  const portValue = portArg.split('=')[1];
  if (portValue && !isNaN(parseInt(portValue))) {
    port = parseInt(portValue);
  }
}

// Environment variable takes precedence
if (process.env.MCP_PORT && !isNaN(parseInt(process.env.MCP_PORT))) {
  port = parseInt(process.env.MCP_PORT);
}

console.log('Starting MCP Central Server...');
console.log(`Initial port: ${port}`);

// Create and start the WebSocket server
const server = new WebSocketServerManager({ port });

// Start the server
server.start()
  .then(actualPort => {
    console.log(`MCP Central Server running on port ${actualPort}`);
    
    // Register message handler for logging
    server.onMessage((message, client) => {
      if (message.type === 'message') {
        console.log(`Message from ${client.getId()} to ${message.recipient}: ${message.content}`);
      }
    });
    
    // Handle periodic tasks
    setInterval(() => {
      const clients = server.getClients();
      console.log(`Connected clients: ${clients.size}`);
      
      // Broadcast heartbeat to all clients
      server.broadcast({
        type: 'heartbeat',
        timestamp: new Date().toISOString(),
        connectedClients: Array.from(clients.keys())
      });
    }, 60000); // Every minute
  })
  .catch(error => {
    console.error('Failed to start MCP Central Server:', error);
    process.exit(1);
  });

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down MCP Central Server...');
  server.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down MCP Central Server...');
  server.stop();
  process.exit(0);
});
