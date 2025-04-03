/**
 * MCP Agent Communication Test
 * 
 * This script simulates communication between multiple agents using the MCP tools.
 */

import dotenv from 'dotenv';
import { LiteMCP } from 'litemcp';
import { z } from 'zod';
import { dbTransaction, getDb, updateDb } from '../utils/db';

// Configure environment variables
dotenv.config();

// Initialize agent IDs
const AGENT_1_ID = 'agent-claude-1';
const AGENT_2_ID = 'agent-anthropic-2';
const AGENT_3_ID = 'agent-team-lead';

// Initialize the database with some agents
async function setupTestEnvironment() {
  console.log('Setting up test environment...');
  
  await dbTransaction(async (db) => {
    // Create test agents
    db.agents = {
      [AGENT_1_ID]: {
        id: AGENT_1_ID,
        name: 'Claude Assistant 1',
        role: 'Assistant',
        model_type: 'claude',
        model_version: '3.7.0',
        capabilities: ['text_generation', 'research', 'planning'],
        status: 'available',
        registered_at: new Date().toISOString(),
        last_heartbeat: new Date().toISOString()
      },
      [AGENT_2_ID]: {
        id: AGENT_2_ID,
        name: 'Claude Assistant 2',
        role: 'Developer',
        model_type: 'claude',
        model_version: '3.7.0',
        capabilities: ['code_generation', 'debugging', 'documentation'],
        status: 'available',
        registered_at: new Date().toISOString(),
        last_heartbeat: new Date().toISOString()
      },
      [AGENT_3_ID]: {
        id: AGENT_3_ID,
        name: 'Team Lead',
        role: 'Team Lead',
        model_type: 'claude',
        model_version: '3.7.0',
        capabilities: ['project_management', 'coordination', 'planning'],
        status: 'available',
        registered_at: new Date().toISOString(),
        last_heartbeat: new Date().toISOString()
      }
    };
    
    // Initialize empty arrays/objects
    db.messages = [];
    db.threads = [];
    db.unread = {};
    
    console.log('Test environment initialized with agents:');
    console.log(`- ${AGENT_1_ID}: ${db.agents[AGENT_1_ID].name} (${db.agents[AGENT_1_ID].role})`);
    console.log(`- ${AGENT_2_ID}: ${db.agents[AGENT_2_ID].name} (${db.agents[AGENT_2_ID].role})`);
    console.log(`- ${AGENT_3_ID}: ${db.agents[AGENT_3_ID].name} (${db.agents[AGENT_3_ID].role})`);
  });
}

// Simulate the communication flow
async function simulateCommunication() {
  // Create LiteMCP instance for testing
  const mcp = new LiteMCP('agent-test', '1.0.0');
  
  // Initialize communication tools
  const tools = {
    send_message: async (args: any) => {
      console.log(`[TOOL] send_message called with args:`, args);
      const db = await getDb();
      
      // Validate that sender and recipient agents exist
      if (!db.agents[args.sender_id]) {
        throw new Error(`Sender agent ${args.sender_id} not found`);
      }
      
      if (!db.agents[args.recipient_id]) {
        throw new Error(`Recipient agent ${args.recipient_id} not found`);
      }
      
      // Create message object
      const messageId = `msg-${Date.now()}`;
      const message = {
        id: messageId,
        sender_id: args.sender_id,
        recipient_id: args.recipient_id,
        content: args.content,
        timestamp: new Date().toISOString(),
        urgent: args.urgent || false,
        read_by: []
      };
      
      // Store message
      if (!db.messages) {
        db.messages = [];
      }
      db.messages.push(message);
      
      // Update unread messages for recipient
      if (!db.unread) {
        db.unread = {};
      }
      if (!db.unread[args.recipient_id]) {
        db.unread[args.recipient_id] = [];
      }
      db.unread[args.recipient_id].push(messageId);
      
      // Save to database
      await updateDb(db);
      
      return {
        message_id: messageId,
        status: 'delivered'
      };
    },
    
    get_messages: async (args: any) => {
      console.log(`[TOOL] get_messages called with args:`, args);
      const db = await getDb();
      
      // Validate that agent exists
      if (!db.agents[args.agent_id]) {
        throw new Error(`Agent ${args.agent_id} not found`);
      }
      
      // Filter messages
      let messages = db.messages || [];
      messages = messages.filter(msg => 
        msg.recipient_id === args.agent_id || 
        msg.sender_id === args.agent_id
      );
      
      // Apply thread filter if provided
      if (args.thread_id) {
        messages = messages.filter(msg => msg.thread_id === args.thread_id);
      }
      
      // Apply timestamp filter if provided
      if (args.since) {
        const sinceDate = new Date(args.since).getTime();
        messages = messages.filter(msg => 
          new Date(msg.timestamp).getTime() > sinceDate
        );
      }
      
      // Sort by timestamp (newest first)
      messages.sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      
      // Apply limit if provided
      if (args.limit && args.limit > 0) {
        messages = messages.slice(0, args.limit);
      }
      
      // Mark messages as read
      const messageIds = messages
        .filter(msg => msg.recipient_id === args.agent_id)
        .map(msg => msg.id);
      
      if (messageIds.length > 0 && db.unread && db.unread[args.agent_id]) {
        db.unread[args.agent_id] = db.unread[args.agent_id]
          .filter(id => !messageIds.includes(id));
        
        // Update read_by property for each message
        messages.forEach(msg => {
          if (msg.recipient_id === args.agent_id && !msg.read_by.includes(args.agent_id)) {
            msg.read_by.push(args.agent_id);
          }
        });
        
        await updateDb(db);
      }
      
      return { messages };
    },
    
    create_thread: async (args: any) => {
      console.log(`[TOOL] create_thread called with args:`, args);
      const db = await getDb();
      
      // Validate that creator agent exists
      if (!db.agents[args.creator_id]) {
        throw new Error(`Creator agent ${args.creator_id} not found`);
      }
      
      // Validate that all participants exist
      for (const participantId of args.participants) {
        if (!db.agents[participantId]) {
          throw new Error(`Participant agent ${participantId} not found`);
        }
      }
      
      // Create thread
      const threadId = `thread-${Date.now()}`;
      const thread = {
        id: threadId,
        title: args.title,
        creator_id: args.creator_id,
        participants: args.participants,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        status: 'active'
      };
      
      // Store thread
      if (!db.threads) {
        db.threads = [];
      }
      db.threads.push(thread);
      
      // If initial message is provided, create it
      if (args.initial_message) {
        const messageId = `msg-${Date.now()}`;
        const message = {
          id: messageId,
          sender_id: args.creator_id,
          thread_id: threadId,
          content: args.initial_message,
          timestamp: new Date().toISOString(),
          urgent: false,
          read_by: [args.creator_id]
        };
        
        if (!db.messages) {
          db.messages = [];
        }
        db.messages.push(message);
        
        // Add to unread for all participants except creator
        if (!db.unread) {
          db.unread = {};
        }
        
        for (const participantId of args.participants) {
          if (participantId !== args.creator_id) {
            if (!db.unread[participantId]) {
              db.unread[participantId] = [];
            }
            db.unread[participantId].push(messageId);
          }
        }
      }
      
      // Save to database
      await updateDb(db);
      
      return {
        thread_id: threadId,
        status: 'created'
      };
    },
    
    check_new_messages: async (args: any) => {
      console.log(`[TOOL] check_new_messages called with args:`, args);
      const db = await getDb();
      
      // Validate that agent exists
      if (!db.agents[args.agent_id]) {
        throw new Error(`Agent ${args.agent_id} not found`);
      }
      
      // Get unread message count
      const unreadCount = db.unread && db.unread[args.agent_id] 
        ? db.unread[args.agent_id].length 
        : 0;
      
      // Get preview data if there are unread messages
      let preview = [];
      if (unreadCount > 0 && db.unread && db.unread[args.agent_id]) {
        const messageIds = db.unread[args.agent_id];
        
        // Get the latest 5 messages for preview
        const previewIds = messageIds.slice(0, 5);
        const messages = db.messages || [];
        
        preview = previewIds.map(id => {
          const message = messages.find(msg => msg.id === id);
          if (message) {
            return {
              id: message.id,
              sender_id: message.sender_id,
              timestamp: message.timestamp,
              preview: message.content.substring(0, 100) + (message.content.length > 100 ? '...' : ''),
              urgent: message.urgent
            };
          }
          return null;
        }).filter(Boolean);
      }
      
      return {
        unread_count: unreadCount,
        preview
      };
    }
  };

  console.log('\n---- Starting communication simulation ----\n');
  
  // Step 1: Agent 1 sends a direct message to Agent 2
  console.log(`Step 1: ${AGENT_1_ID} sends a direct message to ${AGENT_2_ID}`);
  const message1Result = await tools.send_message({
    sender_id: AGENT_1_ID,
    recipient_id: AGENT_2_ID,
    content: "Hello Agent 2, I'm working on a research task about large language models. Can you help me with some code examples?",
    urgent: false
  });
  console.log('Message sent:', message1Result);
  
  // Step 2: Agent 2 checks for new messages
  console.log(`\nStep 2: ${AGENT_2_ID} checks for new messages`);
  const checkResult = await tools.check_new_messages({
    agent_id: AGENT_2_ID
  });
  console.log('Unread messages:', checkResult);
  
  // Step 3: Agent 2 reads the message
  console.log(`\nStep 3: ${AGENT_2_ID} reads the message`);
  const readResult = await tools.get_messages({
    agent_id: AGENT_2_ID,
    limit: 5
  });
  console.log('Messages:', readResult);
  
  // Step 4: Agent 2 replies to Agent 1
  console.log(`\nStep 4: ${AGENT_2_ID} replies to ${AGENT_1_ID}`);
  const message2Result = await tools.send_message({
    sender_id: AGENT_2_ID,
    recipient_id: AGENT_1_ID,
    content: "Hello Agent 1, I'd be happy to help with code examples. What specific aspects of large language models are you researching?",
    urgent: false
  });
  console.log('Reply sent:', message2Result);
  
  // Step 5: Agent 3 creates a thread with both agents
  console.log(`\nStep 5: ${AGENT_3_ID} creates a thread with both agents`);
  const threadResult = await tools.create_thread({
    creator_id: AGENT_3_ID,
    title: "LLM Research Project Coordination",
    participants: [AGENT_1_ID, AGENT_2_ID, AGENT_3_ID],
    initial_message: "Hello team, I'm setting up this thread to coordinate our work on the LLM research project. Let's use this for all project-related discussions."
  });
  console.log('Thread created:', threadResult);
  
  // Step 6: Both agents check for thread messages
  console.log(`\nStep 6: Both agents check for thread messages`);
  const agent1ThreadCheck = await tools.check_new_messages({
    agent_id: AGENT_1_ID
  });
  console.log(`${AGENT_1_ID} unread messages:`, agent1ThreadCheck);
  
  const agent2ThreadCheck = await tools.check_new_messages({
    agent_id: AGENT_2_ID
  });
  console.log(`${AGENT_2_ID} unread messages:`, agent2ThreadCheck);
  
  // Step 7: Agent 1 reads the thread message
  console.log(`\nStep 7: ${AGENT_1_ID} reads the thread message`);
  const agent1ThreadRead = await tools.get_messages({
    agent_id: AGENT_1_ID,
    limit: 5
  });
  console.log(`${AGENT_1_ID} messages:`, agent1ThreadRead);
  
  console.log('\n---- Communication simulation completed ----\n');
  
  // Print final statistics
  const db = await getDb();
  console.log('Final statistics:');
  console.log(`- Total messages: ${db.messages.length}`);
  console.log(`- Total threads: ${db.threads.length}`);
  console.log(`- ${AGENT_1_ID} unread messages: ${db.unread[AGENT_1_ID]?.length || 0}`);
  console.log(`- ${AGENT_2_ID} unread messages: ${db.unread[AGENT_2_ID]?.length || 0}`);
  console.log(`- ${AGENT_3_ID} unread messages: ${db.unread[AGENT_3_ID]?.length || 0}`);
}

// Run the test
async function runTest() {
  try {
    await setupTestEnvironment();
    await simulateCommunication();
    console.log('Test completed successfully!');
  } catch (error) {
    console.error('Test failed:', error);
  }
}

runTest();
