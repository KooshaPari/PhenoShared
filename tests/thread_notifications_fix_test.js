// Direct test of notification functionality

import { readDb, writeDb, storeMessage } from '../build/dbUtils.js';

async function testNotifications() {
  console.log('Starting direct notification test...');
  
  try {
    // Clear the database first to start fresh
    await resetDatabase();
    
    // Create test agent
    const testAgent = 'test-agent-direct';
    await registerTestAgent(testAgent);
    
    // Send a direct notification
    console.log('Sending direct notification...');
    await storeMessage({
      sender_id: 'system-notifications',
      recipient_id: testAgent,
      content: 'This is a test notification.',
      urgent: true
    });
    
    // Verify notification was sent
    await checkMessagesForAgent(testAgent);
    
    console.log('Test completed!');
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

// Helper function to register a test agent
async function registerTestAgent(agentId) {
  const db = await readDb();
  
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
  
  await writeDb(db);
  console.log(`Registered test agent: ${agentId}`);
}

// Helper function to check messages for an agent
async function checkMessagesForAgent(agentId) {
  const db = await readDb();
  
  console.log('All messages in the database:');
  db.messages.forEach((msg, i) => {
    console.log(`[${i+1}] From: ${msg.sender_id}, To: ${msg.recipient_id || 'thread'}, Content: ${msg.content}`);
  });
  
  console.log('\nUnread message IDs:');
  console.log(db.unread);
  
  const agentMessages = db.messages.filter(msg => msg.recipient_id === agentId);
  console.log(`\nMessages for ${agentId}: ${agentMessages.length}`);
  agentMessages.forEach((msg, i) => {
    console.log(`[${i+1}] From: ${msg.sender_id}, Content: ${msg.content}`);
  });
  
  const unreadIds = db.unread[agentId] || [];
  console.log(`\nUnread messages for ${agentId}: ${unreadIds.length}`);
  
  return agentMessages;
}

// Run the test
testNotifications().catch(console.error);