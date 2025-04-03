import { LiteMCP } from 'litemcp';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb, updateDb } from '../utils/db';

export function registerCommunicationTools(server: LiteMCP) {
  // Send Message Tool
  server.addTool({
    name: 'send_message',
    description: 'Send a direct message to another agent',
    parameters: z.object({
      sender_id: z.string().describe('Your unique Agent ID'),
      recipient_id: z.string().describe('The recipient\'s Agent ID'),
      content: z.string().describe('Message content'),
      urgent: z.boolean().optional().describe('Flag for high-priority messages')
    }),
    execute: async (args) => {
      try {
        const db = await getDb();
        
        // Validate that sender and recipient agents exist
        if (!db.agents[args.sender_id]) {
          throw new Error(`Sender agent ${args.sender_id} not found`);
        }
        
        if (!db.agents[args.recipient_id]) {
          throw new Error(`Recipient agent ${args.recipient_id} not found`);
        }
        
        // Create message object
        const messageId = `msg-${uuidv4()}`;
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
      } catch (error) {
        console.error('Error sending message:', error);
        throw error;
      }
    }
  });

  // Get Messages Tool
  server.addTool({
    name: 'get_messages',
    description: 'Retrieve messages for an agent',
    parameters: z.object({
      agent_id: z.string().describe('Your unique Agent ID'),
      limit: z.number().optional().describe('Maximum number of messages to retrieve'),
      since: z.string().optional().describe('Retrieve messages after this timestamp'),
      thread_id: z.string().optional().describe('Retrieve messages only from this thread')
    }),
    execute: async (args) => {
      try {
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
      } catch (error) {
        console.error('Error retrieving messages:', error);
        throw error;
      }
    }
  });

  // Create Thread Tool
  server.addTool({
    name: 'create_thread',
    description: 'Create a new discussion thread',
    parameters: z.object({
      creator_id: z.string().describe('Your unique Agent ID'),
      title: z.string().describe('Thread title'),
      participants: z.array(z.string()).describe('Array of Agent IDs to include'),
      initial_message: z.string().optional().describe('First message content')
    }),
    execute: async (args) => {
      try {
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
        const threadId = `thread-${uuidv4()}`;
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
          const messageId = `msg-${uuidv4()}`;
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
      } catch (error) {
        console.error('Error creating thread:', error);
        throw error;
      }
    }
  });

  // Broadcast Message Tool
  server.addTool({
    name: 'broadcast_message',
    description: 'Send a message to multiple agents',
    parameters: z.object({
      sender_id: z.string().describe('Your unique Agent ID'),
      recipient_ids: z.array(z.string()).describe('Array of recipient Agent IDs'),
      content: z.string().describe('Message content'),
      urgent: z.boolean().optional().describe('Flag for high-priority messages')
    }),
    execute: async (args) => {
      try {
        const db = await getDb();
        
        // Validate that sender agent exists
        if (!db.agents[args.sender_id]) {
          throw new Error(`Sender agent ${args.sender_id} not found`);
        }
        
        // Validate that all recipients exist
        for (const recipientId of args.recipient_ids) {
          if (!db.agents[recipientId]) {
            throw new Error(`Recipient agent ${recipientId} not found`);
          }
        }
        
        // Create broadcast reference
        const broadcastId = `broadcast-${uuidv4()}`;
        const messageIds = [];
        
        // Create individual messages for each recipient
        for (const recipientId of args.recipient_ids) {
          const messageId = `msg-${uuidv4()}`;
          const message = {
            id: messageId,
            sender_id: args.sender_id,
            recipient_id: recipientId,
            content: args.content,
            timestamp: new Date().toISOString(),
            urgent: args.urgent || false,
            broadcast_id: broadcastId,
            read_by: []
          };
          
          if (!db.messages) {
            db.messages = [];
          }
          db.messages.push(message);
          messageIds.push(messageId);
          
          // Add to unread for recipient
          if (!db.unread) {
            db.unread = {};
          }
          if (!db.unread[recipientId]) {
            db.unread[recipientId] = [];
          }
          db.unread[recipientId].push(messageId);
        }
        
        // Save to database
        await updateDb(db);
        
        return {
          broadcast_id: broadcastId,
          message_ids: messageIds,
          status: 'delivered'
        };
      } catch (error) {
        console.error('Error broadcasting message:', error);
        throw error;
      }
    }
  });

  // Check New Messages Tool
  server.addTool({
    name: 'check_new_messages',
    description: 'Check for unread messages',
    parameters: z.object({
      agent_id: z.string().describe('Your unique Agent ID')
    }),
    execute: async (args) => {
      try {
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
      } catch (error) {
        console.error('Error checking new messages:', error);
        throw error;
      }
    }
  });

  // File Transfer Tool
  server.addTool({
    name: 'transfer_file',
    description: 'Send a file to another agent',
    parameters: z.object({
      sender_id: z.string().describe('Your unique Agent ID'),
      recipient_id: z.string().describe('Recipient\'s Agent ID'),
      source_path: z.string().describe('Path to the file'),
      description: z.string().optional().describe('File description'),
      destination_filename: z.string().optional().describe('Custom filename for recipient')
    }),
    execute: async (args) => {
      try {
        const db = await getDb();
        
        // Validate that sender and recipient agents exist
        if (!db.agents[args.sender_id]) {
          throw new Error(`Sender agent ${args.sender_id} not found`);
        }
        
        if (!db.agents[args.recipient_id]) {
          throw new Error(`Recipient agent ${args.recipient_id} not found`);
        }
        
        // In a real implementation, we would copy the file to a shared storage location
        // For this example, we'll just create a file transfer record
        
        const transferId = `transfer-${uuidv4()}`;
        const transfer = {
          id: transferId,
          sender_id: args.sender_id,
          recipient_id: args.recipient_id,
          source_path: args.source_path,
          destination_filename: args.destination_filename || args.source_path.split('/').pop(),
          description: args.description || '',
          timestamp: new Date().toISOString(),
          status: 'transferred'
        };
        
        // Store transfer
        if (!db.transfers) {
          db.transfers = [];
        }
        db.transfers.push(transfer);
        
        // Create notification message for recipient
        const messageId = `msg-${uuidv4()}`;
        const message = {
          id: messageId,
          sender_id: args.sender_id,
          recipient_id: args.recipient_id,
          content: `File transfer: ${args.description || args.source_path.split('/').pop()}`,
          timestamp: new Date().toISOString(),
          urgent: false,
          transfer_id: transferId,
          read_by: []
        };
        
        if (!db.messages) {
          db.messages = [];
        }
        db.messages.push(message);
        
        // Add to unread for recipient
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
          transfer_id: transferId,
          status: 'transferred',
          destination: `${args.recipient_id}/${args.destination_filename || args.source_path.split('/').pop()}`
        };
      } catch (error) {
        console.error('Error transferring file:', error);
        throw error;
      }
    }
  });
}
