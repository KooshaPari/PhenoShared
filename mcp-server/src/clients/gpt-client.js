#!/usr/bin/env node

const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');

// Configuration
const MCP_WS_PORT = process.env.MCP_WS_PORT || 8081;
const MCP_WS_URL = `ws://localhost:${MCP_WS_PORT}`;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// Client information
const CLIENT_ID = process.env.MCP_CLIENT_ID || `gpt-${uuidv4()}`;
const CLIENT_NAME = process.env.MCP_CLIENT_NAME || 'GPT Assistant';
const CLIENT_TYPE = process.env.MCP_CLIENT_TYPE || 'gpt';

// WebSocket connection
let ws;
let heartbeatInterval;
let reconnectTimeout;
let isConnected = false;

// Connect to MCP WebSocket server
function connect() {
  console.log(`Connecting to MCP server at ${MCP_WS_URL}...`);
  
  ws = new WebSocket(MCP_WS_URL);
  
  ws.on('open', () => {
    console.log('Connected to MCP server');
    isConnected = true;
    
    // Register client
    registerClient();
    
    // Start heartbeat
    startHeartbeat();
    
    // Clear reconnect timeout if it exists
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
  });
  
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      console.log(`Received message: ${message.type}`);
      
      // Handle different message types
      switch (message.type) {
        case 'ping':
          sendMessage('pong', {});
          break;
          
        case 'task':
          await handleTask(message.payload);
          break;
          
        case 'query':
          await handleQuery(message.payload);
          break;
          
        default:
          console.log(`Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error(`Error handling message: ${error.message}`);
    }
  });
  
  ws.on('close', () => {
    console.log('Disconnected from MCP server');
    isConnected = false;
    
    // Stop heartbeat
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
    
    // Reconnect after delay
    reconnectTimeout = setTimeout(() => {
      console.log('Attempting to reconnect...');
      connect();
    }, 5000);
  });
  
  ws.on('error', (error) => {
    console.error(`WebSocket error: ${error.message}`);
  });
}

// Register client with MCP server
function registerClient() {
  sendMessage('register', {
    id: CLIENT_ID,
    name: CLIENT_NAME,
    type: CLIENT_TYPE,
    capabilities: ['text_generation', 'code_generation', 'reasoning'],
  });
}

// Start heartbeat interval
function startHeartbeat() {
  heartbeatInterval = setInterval(() => {
    if (isConnected) {
      sendMessage('heartbeat', {
        id: CLIENT_ID,
        timestamp: new Date().toISOString(),
      });
    }
  }, 30000);
}

// Send message to MCP server
function sendMessage(type, payload) {
  if (isConnected) {
    const message = {
      type,
      payload,
      timestamp: new Date().toISOString(),
    };
    
    ws.send(JSON.stringify(message));
  }
}

// Handle task from MCP server
async function handleTask(task) {
  console.log(`Handling task: ${task.id}`);
  
  try {
    // Send task acknowledgement
    sendMessage('task_ack', {
      task_id: task.id,
      status: 'processing',
    });
    
    // Process task with GPT API
    const result = await processWithGPT(task.prompt, task.system_prompt);
    
    // Send task result
    sendMessage('task_result', {
      task_id: task.id,
      status: 'completed',
      result,
    });
  } catch (error) {
    console.error(`Error handling task: ${error.message}`);
    
    // Send task error
    sendMessage('task_result', {
      task_id: task.id,
      status: 'error',
      error: error.message,
    });
  }
}

// Handle query from MCP server
async function handleQuery(query) {
  console.log(`Handling query: ${query.id}`);
  
  try {
    // Process query with GPT API
    const result = await processWithGPT(query.prompt, query.system_prompt);
    
    // Send query result
    sendMessage('query_result', {
      query_id: query.id,
      result,
    });
  } catch (error) {
    console.error(`Error handling query: ${error.message}`);
    
    // Send query error
    sendMessage('query_result', {
      query_id: query.id,
      error: error.message,
    });
  }
}

// Process text with GPT API
async function processWithGPT(prompt, systemPrompt = null) {
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set');
  }
  
  try {
    const messages = [];
    
    if (systemPrompt) {
      messages.push({
        role: 'system',
        content: systemPrompt,
      });
    }
    
    messages.push({
      role: 'user',
      content: prompt,
    });
    
    const requestData = {
      model: 'gpt-4-turbo',
      messages,
      max_tokens: 4000,
    };
    
    const response = await axios.post(OPENAI_API_URL, requestData, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
    });
    
    return response.data.choices[0].message.content;
  } catch (error) {
    console.error(`GPT API error: ${error.message}`);
    throw new Error(`GPT API error: ${error.message}`);
  }
}

// Handle process termination
process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down...');
  cleanup();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down...');
  cleanup();
  process.exit(0);
});

// Cleanup function
function cleanup() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
  }
  
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
  }
  
  if (isConnected) {
    sendMessage('deregister', {
      id: CLIENT_ID,
    });
    
    ws.close();
  }
}

// Start the client
console.log(`Starting GPT client (${CLIENT_ID})...`);
connect();
