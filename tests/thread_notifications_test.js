// Import the necessary dependencies
import { McpClient } from '@modelcontextprotocol/sdk/dist/esm/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/dist/esm/client/stdio.js';

// Test script for thread notifications functionality
async function testThreadNotifications() {
  console.log('Starting thread notifications test...');
  
  // Create and connect to the MCP client
  const client = new McpClient();
  const transport = new StdioClientTransport(process.argv[2] || 'node ../build/index.js');
  await client.connect(transport);
  
  console.log('Connected to MCP server');
  
  // Create three test agents
  const agent1 = 'test-agent-1';
  const agent2 = 'test-agent-2';
  const agent3 = 'test-agent-3';
  
  try {
    // Register test agents
    await registerAgent(client, agent1, 'Coordinator');
    await registerAgent(client, agent2, 'Worker');
    await registerAgent(client, agent3, 'Worker');
    
    // Test 1: Create a regular thread and check notifications
    console.log('\n=== Test 1: Regular Thread Creation ===');
    const threadResult = await client.invoke('create_thread', {
      creator_id: agent1,
      title: 'Test Thread',
      participants: [agent2, agent3],
      initial_message: 'This is a test thread'
    });
    
    console.log('Thread created:', threadResult.data.thread.id);
    
    // Check for notifications to both participants
    await checkUnreadMessages(client, agent2);
    await checkUnreadMessages(client, agent3);
    
    // Test 2: Add participant to an existing thread
    console.log('\n=== Test 2: Add Participant to Thread ===');
    const agent4 = 'test-agent-4';
    await registerAgent(client, agent4, 'Observer');
    
    await client.invoke('add_participant_to_thread', {
      thread_id: threadResult.data.thread.id,
      inviting_agent_id: agent1,
      agent_id_to_add: agent4
    });
    
    // Check for notification to the newly added participant
    await checkUnreadMessages(client, agent4);
    
    // Test 3: Join Thread
    console.log('\n=== Test 3: Join Thread ===');
    const agent5 = 'test-agent-5';
    await registerAgent(client, agent5, 'Auditor');
    
    await client.invoke('join_thread', {
      thread_id: threadResult.data.thread.id,
      agent_id: agent5
    });
    
    // Check for notifications
    await checkUnreadMessages(client, agent5);
    
    // Test 4: Critical Thread
    console.log('\n=== Test 4: Critical Thread Creation ===');
    try {
      const criticalThreadResult = await client.invoke('create_critical_thread', {
        creator_id: agent1,
        title: 'Critical Test Thread',
        participants: [agent2, agent3],
        initial_message: 'This is a critical test thread',
        wait_for_responses: 0 // Don't wait for responses in the test
      });
      
      console.log('Critical thread created:', criticalThreadResult.data.thread.id);
      
      // Check for notifications to both participants (should be urgent)
      await checkUnreadMessages(client, agent2);
      await checkUnreadMessages(client, agent3);
    } catch (error) {
      console.error('Critical thread test error:', error.message);
    }
    
    // Test 5: Critical Thread with Response Waiting
    console.log('\n=== Test 5: Critical Thread with Response Waiting ===');
    try {
      // Create a separate thread for testing wait functionality
      const agent6 = 'test-agent-6';
      const agent7 = 'test-agent-7';
      await registerAgent(client, agent6, 'Responder');
      await registerAgent(client, agent7, 'Responder');
      
      // Set up a background process to respond after a short delay
      setTimeout(async () => {
        try {
          console.log(`Background: Agent ${agent6} is responding to the critical thread...`);
          
          // First get messages for the agent
          const messages = await client.invoke('get_messages', {
            agent_id: agent6,
            limit: 5
          });
          
          // Find the thread_id from the received messages
          const threadMessage = messages.data.messages.find(msg => 
            msg.sender_id === 'system-notifications' && 
            msg.content.includes('critical thread')
          );
          
          if (threadMessage) {
            // Extract thread ID from the notification message
            const match = threadMessage.content.match(/thread "[^"]+" \(([^)]+)\)/);
            if (match && match[1]) {
              const threadId = match[1];
              
              // Send a response to the thread
              await client.invoke('send_message', {
                sender_id: agent6,
                thread_id: threadId,
                content: 'This is a response to the critical thread',
                urgent: true
              });
              console.log(`Background: Agent ${agent6} responded to thread ${threadId}`);
            }
          }
        } catch (error) {
          console.error('Error in background response:', error);
        }
      }, 2000); // Respond after 2 seconds
      
      console.log('Creating critical thread with wait_for_responses=1...');
      // Create critical thread that waits for one response
      const waitingThreadResult = await client.invoke('create_critical_thread', {
        creator_id: agent1,
        title: 'Waiting Critical Thread',
        participants: [agent6, agent7],
        initial_message: 'This thread will wait for at least one response',
        wait_for_responses: 1,
        timeout_ms: 5000 // 5 second timeout
      });
      
      console.log('Critical thread with waiting completed:', waitingThreadResult.data);
      console.log('Received response:', waitingThreadResult.data.responses?.[0]?.content);
    } catch (error) {
      console.error('Critical thread with waiting test error:', error.message);
    }
    
    console.log('\nThread notification tests completed successfully!');
  } catch (error) {
    console.error('Test failed:', error);
  } finally {
    // Clean up - you might want to deregister the test agents in a real scenario
    await client.close();
  }
}

// Helper function to register a test agent
async function registerAgent(client, agentId, role) {
  console.log(`Registering agent: ${agentId}`);
  await client.invoke('register_agent', {
    id: agentId,
    name: `Test ${role}`,
    role: role,
    model_type: 'test',
    model_version: '1.0',
    capabilities: ['test']
  });
}

// Helper function to check for unread messages
async function checkUnreadMessages(client, agentId) {
  // Check for unread messages
  const unreadResult = await client.invoke('check_new_messages', {
    agent_id: agentId
  });
  
  console.log(`Agent ${agentId} has ${unreadResult.data.unread_count} unread message(s)`);
  
  if (unreadResult.data.unread_count > 0) {
    // Get and display the messages
    const messagesResult = await client.invoke('get_messages', {
      agent_id: agentId,
      limit: 5
    });
    
    console.log(`Latest messages for ${agentId}:`);
    messagesResult.data.messages.forEach((msg, i) => {
      console.log(`[${i+1}] From: ${msg.sender_id}, Content: ${msg.content.substring(0, 50)}${msg.content.length > 50 ? '...' : ''}`);
    });
  }
}

// Run the test
testThreadNotifications().catch(console.error);
