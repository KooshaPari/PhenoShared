// Thread notifications manual test script
// This is a simpler version that doesn't rely on the MCP client library

import { readDb, writeDb, storeMessage } from '../build/dbUtils.js';

// Test the thread notification features
async function testThreadNotifications() {
  console.log('Starting thread notifications test...');
  
  try {
    // Clear the database first to start fresh
    await resetDatabase();
    
    // Create test agents
    const agent1 = 'test-agent-1';
    const agent2 = 'test-agent-2';
    const agent3 = 'test-agent-3';
    
    // Register the agents
    await registerTestAgents([agent1, agent2, agent3]);
    
    // Test 1: Create a thread with the notification function
    console.log('\n=== Test 1: Testing thread creation notifications ===');
    const threadId = await createTestThread(agent1, [agent2, agent3], 'Test Thread');
    
    // Check if notifications were sent
    await checkNotifications(agent2);
    await checkNotifications(agent3);
    
// Test 2: Add a participant to the thread
    console.log('\n=== Test 2: Testing add participant notifications ===');
    const agent4 = 'test-agent-4';
    await registerTestAgents([agent4]);
    await addParticipantToThread(threadId, agent1, agent4);
    
    // Need to wait a moment for async operations to complete
    console.log('Waiting for notifications to process...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Check if notification was sent to the new participant
    await checkNotifications(agent4);
    
    console.log('\nAll tests completed successfully!');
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
  console.log(`Registered ${agentIds.length} test agents`);
}

// Helper function to notify thread participants about thread creation/updates
async function notifyThreadParticipants(
    thread_id,
    thread_title,
    creator_id,
    participants,
    isNewThread = true
) {
  // For each participant (except the creator)
  for (const participant_id of participants.filter(id => id !== creator_id)) {
    // Send a notification message
    await storeMessage({
      sender_id: 'system-notifications',
      recipient_id: participant_id,
      content: isNewThread 
        ? `You have been added to a new thread "${thread_title}" (${thread_id}) by ${creator_id}.`
        : `You have been added to the existing thread "${thread_title}" (${thread_id}) by ${creator_id}.`,
      urgent: true
    });
  }
  
  console.log(`Notifications sent to ${participants.filter(id => id !== creator_id).length} participants`);
}

// Helper function to create a test thread
async function createTestThread(creator_id, participants, title) {
  const db = await readDb();
  const thread_id = `thread-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  
  if (!participants.includes(creator_id)) {
    participants.push(creator_id);
  }
  
  const newThread = {
    id: thread_id,
    title,
    creator_id,
    participants,
    created_at: new Date().toISOString()
  };
  
  db.threads.push(newThread);
  await writeDb(db);
  
  // Send notifications to all participants except the creator
  await notifyThreadParticipants(thread_id, title, creator_id, participants);
  
  console.log(`Created thread "${title}" (${thread_id})`);
  return thread_id;
}

// Helper function to add a participant to a thread
async function addParticipantToThread(thread_id, inviting_agent_id, agent_id_to_add) {
  const db = await readDb();
  
  // Find the thread
  const thread = db.threads.find(t => t.id === thread_id);
  
  if (!thread) {
    throw new Error(`Thread ${thread_id} not found`);
  }
  
  // Check if inviter is a participant
  if (!thread.participants.includes(inviting_agent_id)) {
    throw new Error(`Agent ${inviting_agent_id} is not a participant of thread ${thread_id} and cannot add others`);
  }
  
  // Check if agent is already added
  if (thread.participants.includes(agent_id_to_add)) {
    console.log(`Agent ${agent_id_to_add} is already in thread ${thread_id}`);
    return;
  }
  
  // Add the agent to the thread
  thread.participants.push(agent_id_to_add);
  
  // Send a notification message to the thread
  await storeMessage({
    sender_id: inviting_agent_id,
    thread_id,
    content: `Agent ${inviting_agent_id} added ${agent_id_to_add} to the thread.`,
    urgent: false
  });
  
  // Notify the newly added participant
  await storeMessage({
    sender_id: 'system-notifications',
    recipient_id: agent_id_to_add,
    content: `You have been added to the existing thread "${thread.title}" (${thread_id}) by ${inviting_agent_id}.`,
    urgent: true
  });
  
  await writeDb(db);
  console.log(`Added agent ${agent_id_to_add} to thread ${thread_id}`);
}

// Helper function to check for notifications
async function checkNotifications(agentId) {
  const db = await readDb();
  
  // Get all messages for the agent (not just unread)
  const messages = db.messages.filter(msg => msg.recipient_id === agentId);
  console.log(`Agent ${agentId} has ${messages.length} message(s)`);
  
  if (messages.length > 0) {
    // Get the message details
    console.log('Messages:');
    messages.forEach((msg, i) => {
      console.log(`[${i+1}] From: ${msg.sender_id}, Content: ${msg.content}`);
    });
    
    return messages;
  }
  
  return [];
}

// Run the test
testThreadNotifications().catch(console.error);
