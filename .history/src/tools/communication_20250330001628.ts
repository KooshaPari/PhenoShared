import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; // Removed RequestHandlerExtra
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

// --- Interfaces ---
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

// --- Database and Helper Functions ---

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

// Store a message (handles direct, broadcast, and thread messages)
async function storeMessage(sender_id: string, recipient_id: string | undefined, content: string, thread_id?: string, urgent: boolean = false, recipient_ids?: string[]): Promise<string> {
  const db = await readDb();
  const messageId = `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const timestamp = new Date().toISOString();

  const newMessage: Message = {
    id: messageId,
    sender_id,
    recipient_id, // For direct messages
    recipient_ids, // For broadcast messages
    content,
    thread_id, // For threaded messages
    urgent,
    timestamp,
  };

  db.messages.push(newMessage);

  // --- Manage Unread Status ---
  const recipientsToNotify = new Set<string>();

  // Direct recipient
  if (recipient_id) {
    recipientsToNotify.add(recipient_id);
  }

  // Broadcast recipients
  if (recipient_ids) {
    recipient_ids.forEach(id => recipientsToNotify.add(id));
  }

  // Thread participants (excluding sender and direct recipient if already added)
  if (thread_id && db.threads[thread_id]) {
    db.threads[thread_id].participants.forEach(participantId => {
      recipientsToNotify.add(participantId);
    });
  }

  // Add messageId to unread list for all relevant recipients (excluding sender)
  recipientsToNotify.forEach(recipientId => {
    if (recipientId !== sender_id) {
      if (!db.unread[recipientId]) {
        db.unread[recipientId] = [];
      }
      // Avoid duplicate unread entries
      if (!db.unread[recipientId].includes(messageId)) {
        db.unread[recipientId].push(messageId);
      }
    }
  });
  // --- End Unread Status Management ---

  await writeDb(db);
  if (recipient_id) {
    console.log(`Stored direct message ${messageId} from ${sender_id} to ${recipient_id}`);
  } else if (recipient_ids) {
    console.log(`Stored broadcast message ${messageId} from ${sender_id} to ${recipient_ids.length} recipients`);
  } else if (thread_id) {
     console.log(`Stored thread message ${messageId} from ${sender_id} in thread ${thread_id}`);
  } else {
     console.log(`Stored message ${messageId} from ${sender_id} (no specific recipient/thread)`); // Should ideally not happen with current tools
  }
  return messageId;
}


// Get messages relevant to an agent
async function getMessages(agent_id: string, threadId?: string, limit: number = 10, since?: string): Promise<Message[]> {
  const db = await readDb();
  const sinceDate = since ? new Date(since) : null;

  // Filter messages:
  // 1. Sent directly to the agent
  // 2. Sent by the agent
  // 3. In a thread the agent participates in
  // 4. Optionally filter by a specific thread_id
  // 5. Optionally filter by timestamp (since)
  const relevantMessages = db.messages.filter(msg => {
    const isRecipient = msg.recipient_id === agent_id;
    const isSender = msg.sender_id === agent_id;
    const thread = msg.thread_id ? db.threads[msg.thread_id] : null;
    const isInThread = thread?.participants.includes(agent_id) ?? false;

    // Thread filter
    if (threadId && msg.thread_id !== threadId) {
      return false;
    }

    // Timestamp filter
    if (sinceDate && new Date(msg.timestamp) <= sinceDate) {
      return false;
    }

    return isRecipient || isSender || isInThread;
  });

  // Sort by timestamp descending and take the limit
  relevantMessages.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  console.log(`Retrieved ${Math.min(relevantMessages.length, limit)} messages for agent ${agent_id}`);
  return relevantMessages.slice(0, limit);
}


// Create a new thread
async function createThread(creator_id: string, title: string, participants: string[], initialMessage?: string): Promise<string> {
  const db = await readDb();
  const threadId = `thread-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const timestamp = new Date().toISOString();

  if (db.threads[threadId]) {
     // Extremely unlikely, but handle collision if it happens
     return createThread(creator_id, title, participants, initialMessage);
  }

  const newThread: Thread = {
    id: threadId,
    title,
    participants: Array.from(new Set([creator_id, ...participants])), // Ensure creator is included and unique
    created_at: timestamp,
  };

  db.threads[threadId] = newThread;

  if (initialMessage) {
    // Store initial message within the thread context using the generalized storeMessage
    await storeMessage(creator_id, undefined, initialMessage, threadId, false);
  }

  await writeDb(db);
  console.log(`Created thread ${threadId} by ${creator_id}: ${title}`);
  return threadId;
}

// Add an agent to a thread
async function joinThread(thread_id: string, agent_id: string): Promise<boolean> {
  const db = await readDb();

  if (!db.threads[thread_id]) {
    console.error(`Thread ${thread_id} not found for joining.`);
    return false; // Thread doesn't exist
  }

  if (!db.threads[thread_id].participants.includes(agent_id)) {
    db.threads[thread_id].participants.push(agent_id);
    await writeDb(db);
    console.log(`Agent ${agent_id} joined thread ${thread_id}`);
    return true;
  } else {
    console.log(`Agent ${agent_id} is already in thread ${thread_id}`);
    return true; // Already a participant
  }
}

// Store a broadcast message (uses the generalized storeMessage)
async function broadcastMessage(sender_id: string, recipient_ids: string[], content: string, urgent: boolean = false): Promise<string[]> {
   const messageId = await storeMessage(sender_id, undefined, content, undefined, urgent, recipient_ids);
   // Return the single message ID used for the broadcast entry
   return [messageId];
}

// Check for new messages for an agent and mark them as read
async function checkNewMessages(agent_id: string): Promise<Message[]> {
    const db = await readDb();

    const unreadMessageIds = db.unread[agent_id] || [];
    if (unreadMessageIds.length === 0) {
        console.log(`No new messages for agent ${agent_id}`);
        return []; // No new messages
    }

    // Find the actual message objects
    const newMessages = db.messages.filter(msg => unreadMessageIds.includes(msg.id));

    // Clear the unread list for this agent
    db.unread[agent_id] = [];

    await writeDb(db);

    console.log(`Retrieved ${newMessages.length} new messages for agent ${agent_id} and marked as read.`);
    // Sort by timestamp ascending before returning
    newMessages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    return newMessages;
}

// Helper function for file transfer (basic implementation)
async function transferFile(sender_id: string, recipient_id: string, source_path: string, destination_filename?: string) {
    try {
        const stats = await fs.stat(source_path);
        if (!stats.isFile()) {
            throw new Error(`Source path is not a file: ${source_path}`);
        }

        const filename = destination_filename || path.basename(source_path);
        // Define a shared transfer directory (adjust path as needed)
        // IMPORTANT: Ensure this directory exists and has correct permissions
        const transferDir = path.resolve(path.dirname(__filename), '../../transfers');
        await fs.mkdir(transferDir, { recursive: true }); // Ensure directory exists

        const recipientDir = path.join(transferDir, recipient_id);
        await fs.mkdir(recipientDir, { recursive: true }); // Ensure recipient directory exists

        const destination_path = path.join(recipientDir, filename);

        // Copy the file
        await fs.copyFile(source_path, destination_path);

        console.log(`Transferred file from ${source_path} to ${destination_path} for ${recipient_id}`);

        return {
            success: true,
            filename: filename,
            destination_path: destination_path, // Provide the path where the file is stored
            size: stats.size,
        };
    } catch (error: any) {
        console.error(`File transfer failed: ${error.message}`);
        throw new Error(`File transfer failed: ${error.message}`); // Re-throw to be caught by MCP server
    }
}


/**
 * Register communication tools with the MCP server.
 * These tools enable cross-agent communication and collaboration.
 * Agents should use 'check_new_messages' or 'get_messages' regularly to stay updated.
 */
export function registerCommunicationTools(server: McpServer) {
  // Tool for sending a direct message to another agent.
  // Use this for targeted communication. The recipient agent needs to check for messages to receive this.
  server.tool(
    'send_message',
    {
      sender_id: z.string().describe('ID of the sending agent'),
      recipient_id: z.string().describe('ID of the recipient agent'),
      content: z.string().describe('Message content to send'),
      thread_id: z.string().optional().describe('Optional thread ID for threaded conversations'),
      urgent: z.boolean().default(false).describe('Whether this is an urgent message')
    },
    async ({ sender_id, recipient_id, content, thread_id, urgent }) => {
      const messageId = await storeMessage(sender_id, recipient_id, content, thread_id, urgent);

      return {
        content: [
          {
            type: 'text',
            text: `Message sent to ${recipient_id}`
          }
        ],
        data: {
          message_id: messageId,
          sender_id,
          recipient_id,
          thread_id,
          status: 'sent',
          timestamp: new Date().toISOString()
        }
      };
    }
  );

  // Tool for retrieving recent messages for an agent.
  // Retrieves messages sent directly to the agent, sent by the agent, or messages in threads the agent participates in.
  // Does NOT mark messages as read. Use 'check_new_messages' for polling. Use this to catch up on conversations.
  server.tool(
    'get_messages',
    {
      agent_id: z.string().describe('ID of the agent retrieving messages'),
      thread_id: z.string().optional().describe('Optional thread ID to filter messages'),
      limit: z.number().default(10).describe('Maximum number of messages to retrieve'),
      since: z.string().optional().describe('ISO timestamp to retrieve messages since')
    },
    async ({ agent_id, thread_id, limit, since }) => {
      const messages = await getMessages(agent_id, thread_id, limit, since);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(messages, null, 2)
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
      creator_id: z.string().describe('ID of the agent creating the thread'),
      title: z.string().describe('Title of the thread'),
      participants: z.array(z.string()).describe('IDs of participating agents'),
      initial_message: z.string().optional().describe('Optional initial message')
    },
    async ({ creator_id, title, participants, initial_message }) => {
      const allParticipants = Array.from(new Set([creator_id, ...participants]));
      const threadId = await createThread(creator_id, title, allParticipants, initial_message);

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
          participants: allParticipants,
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
      sender_id: z.string().describe('ID of the sending agent'),
      recipient_ids: z.array(z.string()).describe('IDs of the recipient agents'),
      content: z.string().describe('Message content to broadcast'),
      urgent: z.boolean().default(false).describe('Whether this is an urgent message')
    },
    async ({ sender_id, recipient_ids, content, urgent }) => {
      const messageIds = await broadcastMessage(sender_id, recipient_ids, content, urgent);

      return {
        content: [
          {
            type: 'text',
            text: `Message broadcast to ${recipient_ids.length} agents`
          }
        ],
        data: {
          message_ids: messageIds, // Should be a single ID from the generalized storeMessage
          sender_id,
          recipient_count: recipient_ids.length,
          status: 'broadcast',
          timestamp: new Date().toISOString()
        }
      };
    }
  );

  // Tool for checking for *new* unread messages for an agent.
  // Retrieves only messages not previously fetched by this agent and marks them as read.
  // Use this frequently to be notified of new communications without re-fetching old ones.
  // NOTE: This is the primary way an agent should poll for incoming messages.
  server.tool(
      'check_new_messages',
      {
          agent_id: z.string().describe('ID of the agent checking for messages'),
      },
      async ({ agent_id }) => {
          const newMessages = await checkNewMessages(agent_id);
          // Return the messages found
          return {
              content: [
                  {
                      type: 'text',
                      // Provide the actual messages as JSON string
                      text: JSON.stringify(newMessages, null, 2),
                  },
              ],
              data: {
                  // Keep the raw data if needed
                  messages: newMessages,
                  count: newMessages.length,
              },
          };
      }
  );

  // Tool for transferring a file to another agent (basic implementation)
  // Assumes agents share a filesystem or have a designated transfer area.
  // Sends a notification message to the recipient upon successful transfer.
  server.tool(
      'transfer_file',
      {
          sender_id: z.string().describe('ID of the sending agent'),
          recipient_id: z.string().describe('ID of the recipient agent'),
          source_path: z.string().describe('Absolute path of the file to send'),
          destination_filename: z.string().optional().describe('Optional: Filename for the recipient (defaults to original filename)'),
          description: z.string().optional().describe('Optional description of the file'),
      },
      async ({ sender_id, recipient_id, source_path, destination_filename, description }) => {
          const transferResult = await transferFile(sender_id, recipient_id, source_path, destination_filename);

          // Send a notification message about the file transfer
          const messageContent = `File transfer: ${transferResult.filename} (${transferResult.size} bytes) received from ${sender_id}. Stored at: ${transferResult.destination_path}. ${description ? `Description: ${description}` : ''}`;
          // Use storeMessage to handle unread notification
          await storeMessage(sender_id, recipient_id, messageContent, undefined, false);

          return {
              content: [
                  {
                      type: 'text',
                      text: `File ${transferResult.filename} transferred to ${recipient_id}. Stored at: ${transferResult.destination_path}`,
                  },
              ],
              data: {
                  ...transferResult,
                  sender_id,
                  recipient_id,
                  description,
                  notification_sent: true,
              },
          };
      }
  );
} // Added missing closing brace for registerCommunicationTools
