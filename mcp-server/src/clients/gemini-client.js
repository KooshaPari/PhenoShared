#!/usr/bin/env node

const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Configuration
const MCP_WS_PORT = process.env.MCP_WS_PORT || 8081;
const MCP_WS_URL = `ws://localhost:${MCP_WS_PORT}`;
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

// Client information
const CLIENT_ID = process.env.MCP_CLIENT_ID || `gemini-${uuidv4()}`;
const CLIENT_NAME = process.env.MCP_CLIENT_NAME || 'Gemini Assistant';
const CLIENT_TYPE = process.env.MCP_CLIENT_TYPE || 'gemini';

// Initialize Gemini API
let genAI;
let geminiModel;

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
    
    // Initialize Gemini API
    initializeGeminiAPI();
    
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

// Initialize Gemini API
function initializeGeminiAPI() {
  if (!GOOGLE_API_KEY) {
    console.error('GOOGLE_API_KEY is not set');
    return;
  }
  
  try {
    genAI = new GoogleGenerativeAI(GOOGLE_API_KEY);
    geminiModel = genAI.getGenerativeModel({ model: 'gemini-pro' });
    console.log('Gemini API initialized');
  } catch (error) {
    console.error(`Error initializing Gemini API: ${error.message}`);
  }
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
    
    // Process task with Gemini API
    const result = await processWithGemini(task.prompt, task.system_prompt);
    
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
    // Process query with Gemini API
    const result = await processWithGemini(query.prompt, query.system_prompt);
    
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

// Process text with Gemini API
async function processWithGemini(prompt, systemPrompt = null) {
  if (!geminiModel) {
    throw new Error('Gemini API not initialized');
  }
  
  try {
    const chat = geminiModel.startChat({
      history: [],
      generationConfig: {
        maxOutputTokens: 4000,
      },
    });
    
    if (systemPrompt) {
      await chat.sendMessage(systemPrompt);
    }
    
    const result = await chat.sendMessage(prompt);
    return result.response.text();
  } catch (error) {
    console.error(`Gemini API error: ${error.message}`);
    throw new Error(`Gemini API error: ${error.message}`);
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
console.log(`Starting Gemini client (${CLIENT_ID})...`);
connect();
