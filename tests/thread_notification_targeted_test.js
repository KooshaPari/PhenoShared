// Focused test for thread notification functionality

import { readDb, writeDb, storeMessage } from '../build/dbUtils.js';

async function testThreadNotification() {
  console.log('Starting targeted thread notification test...');
  
  try {
    // Clear the database first
    await resetDatabase();
    
    // Test scenario: add a participant to a thread
    const agent1 = 'test-agent-1';
    const agent2 = 'test-agent-2';
    
    // Register test agents
    await registerTestAgents([agent1, agent2]);
    
    // 1. Create a thread
    console.log('\n1. Creating a test thread...');
    const threadId = 'thread-test-12345';
    await createThread(threadId, 'Test Thread', agent1, [agent1]);
    
    // 2. Add participant to thread
    console.log('\n2. Adding participant to thread...');
    await addParticipantToThread(threadId, agent1, agent2);
    
    // 3. Check messages
    console.log('\n3. Checking messages in database...');
    await printAllDatabaseContents();
    
    // 4. Explicitly check for notification to agent2
    console.log('\n4. Checking notification for agent2...');
    await checkMessagesForAgent(agent2);
    
    console.log('\nTest completed!');
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Helper function to reset the database
async function resetDatabase() {
  const db = await readDb();
  db.messages = [];
  db.threads = [];
  db.unread = {};
  db.registered_agents = {};
  await writeDb(db);
  console.log('Database reset successfully');
}

// Helper function to register test agents
async function registerTestAgents(agentIds) {
  const db = await readDb();
  
  for (const agentId of agentIds) {
    db.registered_agents[agentId] = {
      id: agentId,
      name: `Test Agent ${agentId}`,
      role: 'tester',
      model_type: 'test',
      model_version: '1.0',
      capabilities: ['test'],
      status: 'available',
      current_task: null,
      registered_at: new Date().toISOString(),
      last_heartbeat: new Date().toISOString()
    };
  }
  
  await writeDb(db);
  console.log(`Registered ${agentIds.length} test agent(s)`);
}

// Helper function to create a thread
async function createThread(threadId, title, creatorId, participants) {
  const db = await readDb();
  
  const thread = {
    id: threadId,
    title,
    creator_id: creatorId,
    participants: [...participants], // Make a copy
    created_at: new Date().toISOString()
  };
  
  db.threads.push(thread);
  await writeDb(db);
  console.log(`Created thread "${title}" (${threadId})`);
  
  return threadId;
}

// Function to add a participant to a thread
async function addParticipantToThread(threadId, inviterId, participantId) {
  const db = await readDb();
  
  // Find the thread
  const thread = db.threads.find(t => t.id === threadId);
  if (!thread) {
    throw new Error(`Thread ${threadId} not found`);
  }
  
  // Add the participant if not already present
  if (!thread.participants.includes(participantId)) {
    thread.participants.push(participantId);
    
    // Thread notification message
    await storeMessage({
      sender_id: inviterId,
      thread_id: threadId,
      content: `Agent ${inviterId} added ${participantId} to the thread.`,
      urgent: false
    });
    
    // Direct notification to the added participant
    await storeMessage({
      sender_id: 'system-notifications',
      recipient_id: participantId, 
      content: `You have been added to the existing thread "${thread.title}" (${threadId}) by ${inviterId}.`,
      urgent: true
    });
    
    await writeDb(db);
    console.log(`Added participant ${participantId} to thread ${threadId}`);
  } else {
    console.log(`Participant ${participantId} already in thread ${threadId}`);
  }
}

// Helper function to print database contents
async function printAllDatabaseContents() {
  const db = await readDb();
  
  console.log('Messages:');
  db.messages.forEach((msg, i) => {
    console.log(`[${i+1}] ID: ${msg.id}, From: ${msg.sender_id}, To: ${msg.recipient_id || msg.thread_id}, Content: ${msg.content}`);
  });
  
  console.log('\nUnread message IDs:');
  for (const [agentId, messageIds] of Object.entries(db.unread)) {
    console.log(`${agentId}: ${messageIds.length} unread messages - ${messageIds.join(', ')}`);
  }
  
  console.log('\nThreads:');
  db.threads.forEach((thread, i) => {
    console.log(`[${i+1}] ID: ${thread.id}, Title: ${thread.title}, Participants: ${thread.participants.join(', ')}`);
  });
}

// Helper function to check messages for an agent
async function checkMessagesForAgent(agentId) {
  const db = await readDb();
  
  const agentMessages = db.messages.filter(msg => msg.recipient_id === agentId);
  console.log(`Messages for ${agentId}: ${agentMessages.length}`);
  agentMessages.forEach((msg, i) => {
    console.log(`[${i+1}] ID: ${msg.id}, From: ${msg.sender_id}, Content: ${msg.content}`);
  });
  
  const unreadIds = db.unread[agentId] || [];
  console.log(`Unread messages for ${agentId}: ${unreadIds.length}`);
  
  return agentMessages;
}

// Run the test
testThreadNotification().catch(console.error);