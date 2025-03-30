import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

/**
 * Register communication tools with the MCP server
 * These tools enable cross-agent communication and collaboration
 */
export function registerCommunicationTools(server: McpServer) {
  // Tool for sending messages to other agents
  server.tool(
    'send_message',
    {
      recipient_id: z.string().describe('ID of the recipient agent'),
      content: z.string().describe('Message content to send'),
      thread_id: z.string().optional().describe('Optional thread ID for threaded conversations'),
      urgent: z.boolean().default(false).describe('Whether this is an urgent message')
    },
    async ({ recipient_id, content, thread_id, urgent }) => {
      // Store the message in our database
      const messageId = await storeMessage(recipient_id, content, thread_id, urgent);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Message sent to ${recipient_id}` 
          }
        ],
        data: {
          message_id: messageId,
          recipient_id,
          thread_id,
          status: 'sent',
          timestamp: new Date().toISOString()
        }
      };
    }
  );

  // Tool for retrieving messages
  server.tool(
    'get_messages',
    {
      thread_id: z.string().optional().describe('Optional thread ID to filter messages'),
      limit: z.number().default(10).describe('Maximum number of messages to retrieve'),
      since: z.string().optional().describe('ISO timestamp to retrieve messages since')
    },
    async ({ thread_id, limit, since }) => {
      // Retrieve messages from our database
      const messages = await getMessages(thread_id, limit, since);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Retrieved ${messages.length} messages` 
          }
        ],
        data: {
          messages,
          count: messages.length
        }
      };
    }
  );

  // Tool for creating a new thread
  server.tool(
    'create_thread',
    {
      title: z.string().describe('Title of the thread'),
      participants: z.array(z.string()).describe('IDs of participating agents'),
      initial_message: z.string().optional().describe('Optional initial message')
    },
    async ({ title, participants, initial_message }) => {
      // Create a new thread in our database
      const threadId = await createThread(title, participants, initial_message);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Created thread "${title}" with ${participants.length} participants` 
          }
        ],
        data: {
          thread_id: threadId,
          title,
          participants,
          created_at: new Date().toISOString()
        }
      };
    }
  );

  // Tool for joining an existing thread
  server.tool(
    'join_thread',
    {
      thread_id: z.string().describe('ID of the thread to join'),
      agent_id: z.string().describe('ID of the agent joining the thread')
    },
    async ({ thread_id, agent_id }) => {
      // Add the agent to the thread in our database
      const success = await joinThread(thread_id, agent_id);
      
      if (!success) {
        throw new Error(`Failed to join thread ${thread_id}`);
      }
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Agent ${agent_id} joined thread ${thread_id}` 
          }
        ],
        data: {
          thread_id,
          agent_id,
          status: 'joined',
          timestamp: new Date().toISOString()
        }
      };
    }
  );

  // Tool for broadcasting a message to multiple agents
  server.tool(
    'broadcast_message',
    {
      recipient_ids: z.array(z.string()).describe('IDs of the recipient agents'),
      content: z.string().describe('Message content to broadcast'),
      urgent: z.boolean().default(false).describe('Whether this is an urgent message')
    },
    async ({ recipient_ids, content, urgent }) => {
      // Store the broadcast message in our database
      const messageIds = await broadcastMessage(recipient_ids, content, urgent);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Message broadcast to ${recipient_ids.length} agents` 
          }
        ],
        data: {
          message_ids: messageIds,
          recipient_count: recipient_ids.length,
          status: 'broadcast',
          timestamp: new Date().toISOString()
        }
      };
    }
  );
}

// Mock database functions (would be replaced with actual database operations)

async function storeMessage(recipientId: string, content: string, threadId?: string, urgent: boolean = false): Promise<string> {
  const messageId = `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  console.error(`Storing message ${messageId} for ${recipientId}: ${content.substring(0, 30)}...`);
  return messageId;
}

async function getMessages(threadId?: string, limit: number = 10, since?: string): Promise<any[]> {
  console.error(`Retrieving up to ${limit} messages${threadId ? ` for thread ${threadId}` : ''}${since ? ` since ${since}` : ''}`);
  // Mock messages
  return Array.from({ length: Math.min(limit, 5) }, (_, i) => ({
    id: `msg-${Date.now() - i * 1000}-${Math.floor(Math.random() * 1000)}`,
    thread_id: threadId || null,
    sender_id: `agent-${Math.floor(Math.random() * 10)}`,
    content: `This is message ${i + 1}`,
    timestamp: new Date(Date.now() - i * 60000).toISOString(),
    urgent: Math.random() > 0.8
  }));
}

async function createThread(title: string, participants: string[], initialMessage?: string): Promise<string> {
  const threadId = `thread-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  console.error(`Creating thread ${threadId}: ${title} with ${participants.length} participants`);
  if (initialMessage) {
    await storeMessage(participants[0], initialMessage, threadId);
  }
  return threadId;
}

async function joinThread(threadId: string, agentId: string): Promise<boolean> {
  console.error(`Agent ${agentId} joining thread ${threadId}`);
  return true;
}

async function broadcastMessage(recipientIds: string[], content: string, urgent: boolean = false): Promise<string[]> {
  console.error(`Broadcasting message to ${recipientIds.length} recipients: ${content.substring(0, 30)}...`);
  return recipientIds.map(id => `msg-${Date.now()}-${id}-${Math.floor(Math.random() * 1000)}`);
}
