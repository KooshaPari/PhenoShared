#!/usr/bin/env node

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import readline from 'readline';

// Parse command line arguments
const args = process.argv.slice(2);
const clientId = args[0] || `roocode-cli-${Date.now()}`;
const transportType = args[1] || 'stdio';
const serverPath = args[2] || './build/index.js';
const serverUrl = args[3] || 'http://localhost:3000';

console.log(`Starting Roocode CLI MCP client with ID: ${clientId}`);
console.log(`Transport type: ${transportType}`);

// Create the MCP client
const client = new Client({
  name: 'RoocodeCliClient',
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
  console.error('Usage: node roocode-cli-client.js [client-id] [stdio|sse] [server-path] [server-url]');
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
  
  // Set up readline interface for interactive commands
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `${clientId}> `
  });
  
  console.log('\nRoocode CLI MCP Client');
  console.log('======================');
  console.log('Enter commands (type "help" for available commands)');
  
  rl.prompt();
  
  rl.on('line', async (line) => {
    const [command, ...args] = line.trim().split(' ');
    
    try {
      switch (command) {
        case 'help':
          console.log('Available commands:');
          console.log('  help - Show this help message');
          console.log('  tools - List available tools');
          console.log('  resources - List available resources');
          console.log('  prompts - List available prompts');
          console.log('  send <recipient> <message> - Send a message to another agent');
          console.log('  broadcast <recipient1,recipient2,...> <message> - Broadcast a message to multiple agents');
          console.log('  get-messages [thread-id] - Get messages, optionally filtered by thread');
          console.log('  create-thread <title> <participant1,participant2,...> - Create a new thread');
          console.log('  join-thread <thread-id> - Join an existing thread');
          console.log('  agents [model-type] - List available agents, optionally filtered by model type');
          console.log('  agent <agent-id> - Get details about a specific agent');
          console.log('  channels - List available channels');
          console.log('  threads <channel-id> - List threads in a channel');
          console.log('  decompose <task> - Decompose a complex task for multi-model collaboration');
          console.log('  collaborate <title> <description> <participant1,participant2,...> - Create a collaboration session');
          console.log('  compare <agent1,agent2,...> - Compare capabilities of different agents');
          console.log('  exit - Exit the client');
          break;
          
        case 'tools':
          const toolsList = await client.listTools();
          console.log(`Available tools (${toolsList.length}):`);
          toolsList.forEach(tool => {
            console.log(`- ${tool.name}: ${tool.description || 'No description'}`);
          });
          break;
          
        case 'resources':
          const resourcesList = await client.listResources();
          console.log(`Available resources (${resourcesList.length}):`);
          resourcesList.forEach(resource => {
            console.log(`- ${resource.name}: ${resource.description || 'No description'}`);
          });
          break;
          
        case 'prompts':
          const promptsList = await client.listPrompts();
          console.log(`Available prompts (${promptsList.length}):`);
          promptsList.forEach(prompt => {
            console.log(`- ${prompt.name}: ${prompt.description || 'No description'}`);
          });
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
          
        case 'broadcast':
          if (args.length < 2) {
            console.log('Usage: broadcast <recipient1,recipient2,...> <message>');
            break;
          }
          
          const recipients = args[0].split(',');
          const broadcastMessage = args.slice(1).join(' ');
          
          const broadcastResult = await client.callTool('broadcast_message', {
            recipient_ids: recipients,
            content: broadcastMessage,
            urgent: false
          });
          
          console.log('Message broadcast:', broadcastResult.data);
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
          
        case 'join-thread':
          if (args.length < 1) {
            console.log('Usage: join-thread <thread-id>');
            break;
          }
          
          const joinThreadId = args[0];
          
          const joinResult = await client.callTool('join_thread', {
            thread_id: joinThreadId,
            agent_id: clientId
          });
          
          console.log('Joined thread:', joinResult.data);
          break;
          
        case 'agents':
          const modelType = args[0] || undefined;
          
          const agentsResult = await client.getResource('agents', {
            model_type: modelType
          });
          
          console.log('Agents:', agentsResult.data);
          break;
          
        case 'agent':
          if (args.length < 1) {
            console.log('Usage: agent <agent-id>');
            break;
          }
          
          const agentId = args[0];
          
          const agentResult = await client.getResource('agent', {
            agent_id: agentId
          });
          
          console.log('Agent details:', agentResult.data);
          break;
          
        case 'channels':
          const channelsResult = await client.getResource('channels', {
            agent_id: clientId
          });
          
          console.log('Channels:', channelsResult.data);
          break;
          
        case 'threads':
          if (args.length < 1) {
            console.log('Usage: threads <channel-id>');
            break;
          }
          
          const channelId = args[0];
          
          const threadsResult = await client.getResource('threads', {
            channel_id: channelId
          });
          
          console.log('Threads:', threadsResult.data);
          break;
          
        case 'decompose':
          if (args.length < 1) {
            console.log('Usage: decompose <task>');
            break;
          }
          
          const task = args.join(' ');
          
          // First get available agents
          const availableAgents = await client.getResource('agents');
          
          const decomposeResult = await client.callTool('decompose_task', {
            task: task,
            available_models: availableAgents.data
          });
          
          console.log('Task decomposition:', decomposeResult.data);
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
          
        case 'compare':
          if (args.length < 1) {
            console.log('Usage: compare <agent1,agent2,...>');
            break;
          }
          
          const compareAgents = args[0].split(',');
          
          const compareResult = await client.callTool('compare_models', {
            model_ids: compareAgents
          });
          
          console.log('Model comparison:', compareResult.data);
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
  
} catch (error) {
  console.error('Failed to connect to MCP server:', error);
  process.exit(1);
}
