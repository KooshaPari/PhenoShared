// src/models/communication.ts

import { z } from 'zod';

// Message Schema
export const MessageSchema = z.object({
  id: z.string().describe('Unique message identifier'),
  sender_id: z.string().describe('Agent ID of message sender'),
  recipient_id: z.string().optional().describe('Agent ID of recipient (for direct messages)'),
  recipient_ids: z.array(z.string()).optional().describe('Array of recipient IDs (for broadcast)'),
  thread_id: z.string().optional().describe('Thread ID (for thread messages)'),
  content: z.string().describe('Message content (typically Markdown)'),
  timestamp: z.string().describe('ISO timestamp of message creation'),
  urgent: z.boolean().default(false).describe('Flag for high-priority messages'),
  read_by: z.array(z.string()).optional().describe('Agents who have read the message'),
  attachments: z.array(z.object({
    id: z.string().describe('Attachment identifier'),
    type: z.string().describe('MIME type'),
    name: z.string().describe('File name'),
    size: z.number().describe('Size in bytes')
  })).optional().describe('Message attachments')
});

// Thread Schema
export const ThreadSchema = z.object({
  id: z.string().describe('Unique thread identifier'),
  title: z.string().describe('Thread title'),
  creator_id: z.string().describe('ID of the agent who created the thread'),
  participants: z.array(z.string()).describe('IDs of all participating agents'),
  created_at: z.string().describe('ISO timestamp of thread creation'),
  updated_at: z.string().describe('ISO timestamp of last update'),
  metadata: z.record(z.any()).optional().describe('Optional additional metadata'),
  status: z.enum(['active', 'archived', 'closed']).describe('Thread status')
});

// TypeScript types derived from Zod schemas
export type Message = z.infer<typeof MessageSchema>;
export type Thread = z.infer<typeof ThreadSchema>;

// In-memory storage for messages and threads (for development/testing)
export class MessageStore {
  private messages: Map<string, Message> = new Map();
  private threads: Map<string, Thread> = new Map();
  private messageIdCounter: number = 0;
  private threadIdCounter: number = 0;

  // Generate a unique message ID
  public generateMessageId(): string {
    return `msg-${++this.messageIdCounter}`;
  }

  // Generate a unique thread ID
  public generateThreadId(): string {
    return `thread-${++this.threadIdCounter}`;
  }

  // Store a message
  public storeMessage(message: Message): void {
    this.messages.set(message.id, message);
  }

  // Store a thread
  public storeThread(thread: Thread): void {
    this.threads.set(thread.id, thread);
  }

  // Get a message by ID
  public getMessage(id: string): Message | undefined {
    return this.messages.get(id);
  }

  // Get a thread by ID
  public getThread(id: string): Thread | undefined {
    return this.threads.get(id);
  }

  // Get messages for a specific agent
  public getMessagesForAgent(agentId: string, limit: number = 10): Message[] {
    const result: Message[] = [];
    
    // Iterate through all messages and find relevant ones for this agent
    for (const message of this.messages.values()) {
      if (
        message.recipient_id === agentId || 
        message.sender_id === agentId ||
        (message.recipient_ids && message.recipient_ids.includes(agentId))
      ) {
        result.push(message);
      }
    }
    
    // Sort messages by timestamp (newest first) and limit the results
    return result
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  }

  // Get messages for a specific thread
  public getMessagesForThread(threadId: string): Message[] {
    const result: Message[] = [];
    
    // Iterate through all messages and find those in the specified thread
    for (const message of this.messages.values()) {
      if (message.thread_id === threadId) {
        result.push(message);
      }
    }
    
    // Sort messages by timestamp (oldest first)
    return result.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }

  // Mark a message as read by an agent
  public markMessageAsRead(messageId: string, agentId: string): boolean {
    const message = this.messages.get(messageId);
    if (!message) return false;
    
    if (!message.read_by) {
      message.read_by = [];
    }
    
    if (!message.read_by.includes(agentId)) {
      message.read_by.push(agentId);
      this.messages.set(messageId, message);
    }
    
    return true;
  }

  // Get unread messages for an agent
  public getUnreadMessagesForAgent(agentId: string): Message[] {
    const result: Message[] = [];
    
    for (const message of this.messages.values()) {
      if (
        (message.recipient_id === agentId || 
         (message.recipient_ids && message.recipient_ids.includes(agentId))) &&
        (!message.read_by || !message.read_by.includes(agentId))
      ) {
        result.push(message);
      }
    }
    
    return result.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }
}

// Create a singleton instance for use across the application
export const messageStore = new MessageStore();
