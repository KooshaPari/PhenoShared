import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
// IMPORTANT: Adjust the relative path based on the *build output* directory structure
// If build output is in 'build/', and this file is 'build/tools/communication.js',
// then the db.json at the root is '../../db.json'
const dbPath = path.resolve(path.dirname(__filename), '../../db.json');

interface Message {
  id: string;
  sender_id: string;
  recipient_id?: string; // For direct messages
  recipient_ids?: string[]; // For broadcast messages
  content: string;
  thread_id?: string;
  urgent: boolean;
  timestamp: string;
}

interface Thread {
  id: string;
  title: string;
  participants: string[];
  created_at: string;
}

interface DbData {
  messages: Message[];
  threads: { [key: string]: Thread };
  unread: { [agentId: string]: string[] }; // agentId -> array of messageIds
}

// Helper function to read the database file
async function readDb(): Promise<DbData> {
  try {
    const data = await fs.readFile(dbPath, 'utf-8');
    return JSON.parse(data);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      // File doesn't exist, return default structure
      console.warn(`Database file not found at ${dbPath}. Creating a new one.`);
      const defaultData: DbData = { messages: [], threads: {}, unread: {} };
      await writeDb(defaultData); // Create the file
      return defaultData;
    }
    console.error("Error reading DB:", error);
    // Return default structure on other read errors to prevent crashes
    return { messages: [], threads: {}, unread: {} };
  }
}

// Helper function to write to the database file
async function writeDb(data: DbData): Promise<void> {
  try {
    await fs.writeFile(dbPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error("Error writing DB:", error);
    // Decide how to handle write errors, maybe retry or log critical failure
  }
}


/**
 * Register communication tools with the MCP server
 * These tools enable cross-agent communication and collaboration
 */
export function registerCommunicationTools(server: McpServer) {
  // Tool for sending messages to other agents
  server.tool(
    'send_message',
    {
      sender_id: z.string().describe('ID of the sending agent'), // Added sender_id
      recipient_id: z.string().describe('ID of the recipient agent'),
      content: z.string().describe('Message content to send'),
      thread_id: z.string().optional().describe('Optional thread ID for threaded conversations'),
      urgent: z.boolean().default(false).describe('Whether this is an urgent message')
    },
    async ({ sender_id, recipient_id, content, thread_id, urgent }) => { // Added sender_id
      // Store the message in our database (implementation to be updated)
      const messageId = await storeMessage(sender_id, recipient_id, content, thread_id, urgent); // Pass sender_id

      return {
        content: [
          {
            type: 'text',
            text: `Message sent to ${recipient_id}`
          }
        ],
        data: {
          message_id: messageId,
          sender_id, // Added sender_id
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
      agent_id: z.string().describe('ID of the agent retrieving messages'), // Added agent_id
      thread_id: z.string().optional().describe('Optional thread ID to filter messages'),
      limit: z.number().default(10).describe('Maximum number of messages to retrieve'),
      since: z.string().optional().describe('ISO timestamp to retrieve messages since')
    },
    async ({ agent_id, thread_id, limit, since }) => { // Added agent_id
      // Retrieve messages from our database (implementation to be updated)
      const messages = await getMessages(agent_id, thread_id, limit, since); // Pass agent_id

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
      creator_id: z.string().describe('ID of the agent creating the thread'), // Added creator_id
      title: z.string().describe('Title of the thread'),
      participants: z.array(z.string()).describe('IDs of participating agents'),
      initial_message: z.string().optional().describe('Optional initial message')
    },
    async ({ creator_id, title, participants, initial_message }) => { // Added creator_id
      // Ensure creator is included in participants
      const allParticipants = Array.from(new Set([creator_id, ...participants]));
      // Create a new thread in our database (implementation to be updated)
      const threadId = await createThread(creator_id, title, allParticipants, initial_message); // Pass creator_id and allParticipants

      return {
        content: [
          {
            type: 'text',
            text: `Created thread "${title}" with ${allParticipants.length} participants`
          }
        ],
        data: {
          thread_id: threadId,
          title,
          participants: allParticipants, // Return all participants including creator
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
      sender_id: z.string().describe('ID of the sending agent'), // Added sender_id
      recipient_ids: z.array(z.string()).describe('IDs of the recipient agents'),
      content: z.string().describe('Message content to broadcast'),
      urgent: z.boolean().default(false).describe('Whether this is an urgent message')
    },
    async ({ sender_id, recipient_ids, content, urgent }) => { // Added sender_id
      // Store the broadcast message in our database (implementation to be updated)
      const messageIds = await broadcastMessage(sender_id, recipient_ids, content, urgent); // Pass sender_id

      return {
        content: [
          {
            type: 'text',
            text: `Message broadcast to ${recipient_ids.length} agents`
          }
        ],
        data: {
          message_ids: messageIds,
          sender_id, // Added sender_id
          recipient_count: recipient_ids.length,
          status: 'broadcast',
          timestamp: new Date().toISOString()
        }
      };
    }
  );
}

// Mock database functions (to be replaced with actual database operations)

// Updated storeMessage to accept sender_id
async function storeMessage(sender_id: string, recipientId: string, content: string, threadId?: string, urgent: boolean = false): Promise<string> {
  const messageId = `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  console.error(`Storing message ${messageId} from ${sender_id} for ${recipientId}: ${content.substring(0, 30)}...`);
  // TODO: Replace with actual DB write
  // TODO: Replace with actual DB write
  return messageId;
}

// Updated getMessages to accept agent_id
async function getMessages(agent_id: string, threadId?: string, limit: number = 10, since?: string): Promise<any[]> {
  console.error(`Retrieving up to ${limit} messages for agent ${agent_id}${threadId ? ` in thread ${threadId}` : ''}${since ? ` since ${since}` : ''}`);
  // TODO: Replace with actual DB read, filtering by agent_id, thread_id, and since
  // Mock messages for now
  return Array.from({ length: Math.min(limit, 5) }, (_, i) => ({
    id: `msg-${Date.now() - i * 1000}-${Math.floor(Math.random() * 1000)}`,
    thread_id: threadId || null,
    sender_id: `agent-${Math.floor(Math.random() * 10)}`, // Mock sender
    content: `This is message ${i + 1}`,
    timestamp: new Date(Date.now() - i * 60000).toISOString(),
    urgent: Math.random() > 0.8
  }));
}

// Updated createThread to accept creator_id
async function createThread(creator_id: string, title: string, participants: string[], initialMessage?: string): Promise<string> {
  const threadId = `thread-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  console.error(`Creating thread ${threadId} by ${creator_id}: ${title} with ${participants.length} participants`);
  if (initialMessage) {
    // Store initial message with creator_id as sender
    await storeMessage(creator_id, participants[0], initialMessage, threadId); // Assuming first participant is a recipient for initial msg? Needs refinement.
    // Or maybe store it without a specific recipient initially?
    console.warn("Initial message storing logic might need refinement.");
  }
  // TODO: Replace with actual DB write
  return threadId;
}

async function joinThread(threadId: string, agentId: string): Promise<boolean> {
  console.error(`Agent ${agentId} joining thread ${threadId}`);
  // TODO: Replace with actual DB write
  return true;
}

// Updated broadcastMessage to accept sender_id
async function broadcastMessage(sender_id: string, recipientIds: string[], content: string, urgent: boolean = false): Promise<string[]> {
  console.error(`Broadcasting message from ${sender_id} to ${recipientIds.length} recipients: ${content.substring(0, 30)}...`);
  // TODO: Replace with actual DB write
  return recipientIds.map(id => `msg-${Date.now()}-${id}-${Math.floor(Math.random() * 1000)}`);
}
