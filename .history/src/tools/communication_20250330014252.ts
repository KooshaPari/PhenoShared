import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
// Import necessary functions from dbUtils
import {
    readDb,
    writeDb,
    storeMessage, // Use the centralized message storing function
    getAllAgents, // Needed for broadcast
    DbData,       // Import types if needed
    Message,
    Thread
} from '../dbUtils.js';

// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const uploadsDir = path.resolve(path.dirname(__filename), '../../uploads'); // Define uploads directory

// Ensure uploads directory exists
async function ensureUploadsDir() {
    try {
        await fs.access(uploadsDir);
    } catch (error) {
        console.log('Uploads directory not found, creating it...');
        await fs.mkdir(uploadsDir, { recursive: true });
    }
}

/**
 * Register communication tools with the MCP server.
 * These tools enable agents to exchange information, coordinate actions, and share files within the team.
 */
export function registerCommunicationTools(server: McpServer) {

  // Tool for sending a message either directly to another agent (using recipient_id) or to a specific discussion thread (using thread_id).
  // Use recipient_id for 1-on-1 communication. Use thread_id for group discussions on a specific topic. Provide only one, not both.
  // Marks the message as unread for the recipient(s).
  server.tool(
    'send_message',
    {
      sender_id: z.string().describe("Your unique Agent ID."),
      recipient_id: z.string().optional().describe("The unique Agent ID of the recipient (for direct 1-to-1 messages). Do not use if sending to a thread."),
      thread_id: z.string().optional().describe("The ID of the thread to post the message in (for group discussions). Do not use if sending a direct message."),
      content: z.string().describe("The textual content of the message."),
      urgent: z.boolean().default(false).describe("Set to true if this message requires immediate attention.")
    },
    async ({ sender_id, recipient_id, thread_id, content, urgent }) => {
      if (!recipient_id && !thread_id) {
        throw new Error("Either recipient_id or thread_id must be provided.");
      }
      if (recipient_id && thread_id) {
        throw new Error("Cannot provide both recipient_id and thread_id.");
      }

      // Use centralized storeMessage from dbUtils
      const newMessage = await storeMessage({
          sender_id,
          recipient_id, // Will be undefined if thread_id is provided
          thread_id,    // Will be undefined if recipient_id is provided
          content,
          urgent
      });

      return {
        content: [{ type: 'text', text: `Message ${newMessage.id} sent successfully.` }],
        data: newMessage
      };
    }
  );

  // Tool for retrieving messages relevant to the calling agent.
  // Fetches direct messages, broadcast messages, and messages from threads the agent participates in.
  // Can be filtered to a specific thread_id. Automatically marks retrieved messages as read for the calling agent.
  // Use 'check_new_messages' for a quick check first; use this tool to read the actual content.
  server.tool(
    'get_messages',
    {
      agent_id: z.string().describe("Your unique Agent ID."),
      thread_id: z.string().optional().describe("Optional: Retrieve messages only from this specific thread ID."),
      limit: z.number().default(10).describe("Maximum number of messages to retrieve (most recent first)."),
      since: z.string().optional().describe("Optional: Retrieve messages created after this ISO 8601 timestamp (e.g., '2025-03-30T12:00:00Z').")
    },
    async ({ agent_id, thread_id, limit, since }) => {
      const db = await readDb(); // Use imported readDb

      // Filter messages:
      // 1. Direct messages to the agent
      // 2. Messages in threads the agent is part of (if thread_id is not specified)
      // 3. Messages in the specified thread (if thread_id is specified)
      // 4. Broadcast messages (recipient_ids includes agent_id)
      const agentThreads = Object.values(db.threads).filter(t => t.participants.includes(agent_id)).map(t => t.id);

      let relevantMessages = db.messages.filter(msg => {
        // Filter by timestamp if 'since' is provided
        if (since && new Date(msg.timestamp) < new Date(since)) {
            return false;
        }

        // Direct message to agent
        if (msg.recipient_id === agent_id) {
            // If filtering by thread, ensure this DM isn't part of another thread
            return !thread_id || !msg.thread_id;
        }
        // Broadcast message including agent
        if (msg.recipient_ids?.includes(agent_id)) {
             return !thread_id || !msg.thread_id; // Only include if not filtering by a specific thread
        }
        // Message in a specific thread
        if (thread_id && msg.thread_id === thread_id) {
            // Ensure the agent is actually part of this thread (optional check, depends on desired privacy)
            const thread = db.threads[thread_id];
            return thread && thread.participants.includes(agent_id);
        }
        // Message in any thread the agent is part of (only if thread_id is NOT specified)
        if (!thread_id && msg.thread_id && agentThreads.includes(msg.thread_id)) {
            return true;
        }
        return false;
      });

      // Sort by timestamp descending and limit
      relevantMessages.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      const limitedMessages = relevantMessages.slice(0, limit);

      // Mark retrieved messages as read for this agent
      const unreadForAgent = db.unread[agent_id] || [];
      const retrievedMessageIds = new Set(limitedMessages.map(m => m.id));
      const updatedUnread = unreadForAgent.filter(unreadId => !retrievedMessageIds.has(unreadId));

      if (updatedUnread.length !== unreadForAgent.length) {
          db.unread[agent_id] = updatedUnread;
          await writeDb(db); // Use imported writeDb
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(limitedMessages, null, 2) }],
        data: {
            count: limitedMessages.length,
            messages: limitedMessages
        }
      };
    }
  );

  // Tool for creating a new communication thread for focused discussions.
  // Establishes a dedicated space for multiple agents to collaborate on a specific topic or subtask.
  // The creator is automatically added as a participant.
  server.tool(
    'create_thread',
    {
      creator_id: z.string().describe("Your unique Agent ID."),
      title: z.string().describe("A concise and descriptive title for the discussion thread."),
      participants: z.array(z.string()).describe("List of unique Agent IDs of all initial participants (including yourself)."),
      initial_message: z.string().optional().describe("Optional first message to post in the newly created thread.")
    },
    async ({ creator_id, title, participants, initial_message }) => {
      const db = await readDb(); // Use imported readDb
      const thread_id = `thread-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

      if (!participants.includes(creator_id)) {
          participants.push(creator_id); // Ensure creator is a participant
      }

      const newThread: Thread = {
          id: thread_id,
          title,
          participants,
          created_at: new Date().toISOString()
      };
      db.threads[thread_id] = newThread;

      let firstMessage: Message | null = null;
      if (initial_message) {
          // Use centralized storeMessage
          firstMessage = await storeMessage({
              sender_id: creator_id,
              thread_id: thread_id,
              content: initial_message,
              urgent: false // Initial message typically not urgent
          });
      } else {
         await writeDb(db); // Write DB if no initial message
      }

      return {
        content: [{ type: 'text', text: `Thread "${title}" (${thread_id}) created successfully.` }],
        data: {
            thread: newThread,
            initial_message_id: firstMessage?.id
        }
      };
    }
  );

  // Tool for an agent to join an existing communication thread to participate in the discussion.
  // Use this if you need to monitor or contribute to a specific ongoing conversation you weren't initially part of.
  server.tool(
    'join_thread',
    {
      thread_id: z.string().describe("The unique ID of the thread you want to join."),
      agent_id: z.string().describe("Your unique Agent ID.")
    },
    async ({ thread_id, agent_id }) => {
      const db = await readDb(); // Use imported readDb
      const thread = db.threads[thread_id];

      if (!thread) {
        throw new Error(`Thread ${thread_id} not found.`);
      }

      if (!thread.participants.includes(agent_id)) {
        thread.participants.push(agent_id);
        await writeDb(db); // Use imported writeDb
        return {
          content: [{ type: 'text', text: `Agent ${agent_id} joined thread "${thread.title}" (${thread_id}).` }],
          data: { thread_id, agent_id, status: 'joined' }
        };
      } else {
        return {
          content: [{ type: 'text', text: `Agent ${agent_id} is already a participant in thread ${thread_id}.` }],
          data: { thread_id, agent_id, status: 'already_participant' }
        };
      }
    }
  );

  // Tool for sending the same message to multiple specific agents simultaneously.
  // Useful for targeted announcements, status updates to a group, or requests involving several collaborators.
  // Note: This sends individual messages marked unread for each recipient; it does not create a group thread. Use 'create_thread' for persistent group discussions.
  server.tool(
    'broadcast_message',
    {
      sender_id: z.string().describe("Your unique Agent ID."),
      recipient_ids: z.array(z.string()).min(1).describe("List of unique Agent IDs of the recipients."),
      content: z.string().describe("The textual content of the message to send to all recipients."),
      urgent: z.boolean().default(false).describe("Set to true if this message requires immediate attention from all recipients.")
    },
    async ({ sender_id, recipient_ids, content, urgent }) => {
        // Use centralized storeMessage which handles multiple recipients
        const newMessage = await storeMessage({
            sender_id,
            recipient_ids,
            content,
            urgent
        });

        return {
            content: [{ type: 'text', text: `Message ${newMessage.id} broadcasted to ${recipient_ids.length} agents.` }],
            data: newMessage
        };
    }
  );

  // Tool for an agent to quickly check the number of unread messages waiting for them.
  // Recommended to use this periodically to determine if calling 'get_messages' is necessary.
  // Helps agents stay responsive without the overhead of fetching full message content constantly.
  server.tool(
    'check_new_messages',
    {
      agent_id: z.string().describe("Your unique Agent ID.")
    },
    async ({ agent_id }) => {
      const db = await readDb(); // Use imported readDb
      const unreadCount = db.unread[agent_id]?.length || 0;
      return {
        content: [{ type: 'text', text: `Agent ${agent_id} has ${unreadCount} unread message(s).` }],
        data: { agent_id, unread_count: unreadCount }
      };
    }
  );

  // Tool for securely transferring a file from the sending agent's filesystem to be accessible by the recipient agent.
  // Copies the file to a server-managed location and sends a notification message to the recipient containing details and the server path.
  // Useful for sharing code files, data sets, generated reports, or other artifacts.
  server.tool(
      'transfer_file',
      {
          sender_id: z.string().describe("Your unique Agent ID."),
          recipient_id: z.string().describe("The unique Agent ID of the recipient."),
          source_path: z.string().describe("The absolute path to the file on your local filesystem that you want to send."),
          destination_filename: z.string().optional().describe("Optional: A specific filename for the file when the recipient accesses it (defaults to the original filename)."),
          description: z.string().optional().describe("Optional text description of the file being sent.")
      },
      async ({ sender_id, recipient_id, source_path, destination_filename, description }) => {
          await ensureUploadsDir(); // Make sure uploads dir exists

          const filename = destination_filename || path.basename(source_path);
          // Sanitize filename to prevent directory traversal
          const safeFilename = path.basename(filename);
          const destinationPath = path.join(uploadsDir, `${recipient_id}-${Date.now()}-${safeFilename}`);

          try {
              await fs.copyFile(source_path, destinationPath);
              console.log(`File transferred from ${source_path} to ${destinationPath}`);

              // Send notification message
              const messageContent = `File Transfer from ${sender_id}:\nFile: ${safeFilename}\n${description ? `Description: ${description}\n` : ''}Stored at server path: ${destinationPath}`; // Note: Exposing server path might be a security concern depending on context. Consider returning a handle/ID instead.

              const notificationMessage = await storeMessage({
                  sender_id: sender_id,
                  recipient_id: recipient_id,
                  content: messageContent,
                  urgent: false // File transfers might not always be urgent
              });

              return {
                  content: [{ type: 'text', text: `File "${safeFilename}" transferred successfully to ${recipient_id}. Notification message ${notificationMessage.id} sent.` }],
                  data: {
                      sender_id,
                      recipient_id,
                      filename: safeFilename,
                      server_path: destinationPath, // Again, consider security implications
                      description,
                      notification_message_id: notificationMessage.id,
                      timestamp: new Date().toISOString()
                  }
              };
          } catch (error: any) {
              console.error(`File transfer failed: ${error.message}`);
              throw new Error(`Failed to transfer file: ${error.message}`);
          }
      }
  );
}
