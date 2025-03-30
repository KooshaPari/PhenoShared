#!/usr/bin/env node

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import readline from 'readline';

// Parse command line arguments
const args = process.argv.slice(2);
const clientId = args[0] || `claude-desktop-${Date.now()}`;
const transportType = args[1] || 'stdio';
const serverPath = args[2] || './build/index.js';
const serverUrl = args[3] || 'http://localhost:3000';

console.log(`Starting Claude Desktop MCP client with ID: ${clientId}`);
console.log(`Transport type: ${transportType}`);

// Create the MCP client
const client = new Client({
  name: 'ClaudeDesktopClient',
  version: '1.0.0'
}, {
  capabilities: {}
});

// Create the appropriate transport
let transport;
if (transportType === 'stdio') {
  console.log(`Connecting to server at: ${serverPath}`);
  transport = new StdioClientTransport({
    command: serverPath,
    args: ['stdio']
  });
} else if (transportType === 'sse') {
  console.log(`Connecting to server at: ${serverUrl}/sse/${clientId}`);
  transport = new SSEClientTransport(
    new URL(`${serverUrl}/sse/${clientId}`)
  );
} else {
  console.error(`Unknown transport type: ${transportType}`);
  console.error('Usage: node claude-desktop-client.js [client-id] [stdio|sse] [server-path] [server-url]');
  process.exit(1);
}

// Connect to the server
try {
  await client.connect(transport);
  console.log('Connected to MCP server successfully');
  
  // Get available tools
  const tools = await client.listTools();
  console.log(`Available tools (${tools.length}):`);
  tools.forEach(tool => {
    console.log(`- ${tool.name}: ${tool.description || 'No description'}`);
  });
  
  // Get available resources
  const resources = await client.listResources();
  console.log(`Available resources (${resources.length}):`);
  resources.forEach(resource => {
    console.log(`- ${resource.name}: ${resource.description || 'No description'}`);
  });
  
  // Get available prompts
  const prompts = await client.listPrompts();
  console.log(`Available prompts (${prompts.length}):`);
  prompts.forEach(prompt => {
    console.log(`- ${prompt.name}: ${prompt.description || 'No description'}`);
  });
  
  // Set up readline interface for interactive commands
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  console.log('\nEnter commands (type "help" for available commands):');
  
  rl.on('line', async (line) => {
    const [command, ...args] = line.trim().split(' ');
    
    try {
      switch (command) {
        case 'help':
          console.log('Available commands:');
          console.log('  help - Show this help message');
          console.log('  send <recipient> <message> - Send a message to another agent');
          console.log('  get-messages [thread-id] - Get messages, optionally filtered by thread');
          console.log('  create-thread <title> <participant1,participant2,...> - Create a new thread');
          console.log('  agents [model-type] - List available agents, optionally filtered by model type');
          console.log('  channels - List available channels');
          console.log('  collaborate <title> <description> <participant1,participant2,...> - Create a collaboration session');
          console.log('  exit - Exit the client');
          break;
          
        case 'send':
          if (args.length < 2) {
            console.log('Usage: send <recipient> <message>');
            break;
          }
          
          const recipient = args[0];
          const message = args.slice(1).join(' ');
          
          const sendResult = await client.callTool('send_message', {
            recipient_id: recipient,
            content: message,
            urgent: false
          });
          
          console.log('Message sent:', sendResult.data);
          break;
          
        case 'get-messages':
          const threadId = args[0] || undefined;
          
          const messagesResult = await client.callTool('get_messages', {
            thread_id: threadId,
            limit: 10
          });
          
          console.log('Messages:', messagesResult.data.messages);
          break;
          
        case 'create-thread':
          if (args.length < 2) {
            console.log('Usage: create-thread <title> <participant1,participant2,...>');
            break;
          }
          
          const threadTitle = args[0];
          const participants = args[1].split(',');
          
          const threadResult = await client.callTool('create_thread', {
            title: threadTitle,
            participants: participants,
            initial_message: `Thread "${threadTitle}" created by ${clientId}`
          });
          
          console.log('Thread created:', threadResult.data);
          break;
          
        case 'agents':
          const modelType = args[0] || undefined;
          
          const agentsResult = await client.getResource('agents', {
            model_type: modelType
          });
          
          console.log('Agents:', agentsResult.data);
          break;
          
        case 'channels':
          const channelsResult = await client.getResource('channels', {
            agent_id: clientId
          });
          
          console.log('Channels:', channelsResult.data);
          break;
          
        case 'collaborate':
          if (args.length < 3) {
            console.log('Usage: collaborate <title> <description> <participant1,participant2,...>');
            break;
          }
          
          const sessionTitle = args[0];
          const description = args[1];
          const sessionParticipants = args[2].split(',');
          
          const sessionResult = await client.callTool('create_collaboration_session', {
            title: sessionTitle,
            description: description,
            participant_model_ids: sessionParticipants,
            coordinator_model_id: clientId
          });
          
          console.log('Collaboration session created:', sessionResult.data);
          break;
          
        case 'exit':
          console.log('Exiting...');
          await client.close();
          rl.close();
          process.exit(0);
          break;
          
        default:
          console.log(`Unknown command: ${command}`);
          console.log('Type "help" for available commands');
      }
    } catch (error) {
      console.error('Error executing command:', error.message);
    }
    
    rl.prompt();
  });
  
  rl.prompt();
  
} catch (error) {
  console.error('Failed to connect to MCP server:', error);
  process.exit(1);
}
