// src/tools/messaging.ts
import { z } from "zod";
import { messageStore, } from "../models/communication.js";
// Define messaging tools to be added to the LiteMCP server
export const messagingTools = [
    // 1. send_message tool
    {
        name: "send_message",
        description: "Send a direct message to another agent",
        parameters: z.object({
            sender_id: z.string().describe("Your unique Agent ID"),
            recipient_id: z.string().describe("The unique Agent ID of the recipient"),
            content: z.string().describe("The textual content of the message"),
            urgent: z
                .boolean()
                .optional()
                .default(false)
                .describe("Flag for high-priority messages"),
        }),
        execute: async (args) => {
            const messageId = messageStore.generateMessageId();
            const timestamp = new Date().toISOString();
            const message = {
                id: messageId,
                sender_id: args.sender_id,
                recipient_id: args.recipient_id,
                content: args.content,
                timestamp,
                urgent: args.urgent || false,
                read_by: [],
            };
            messageStore.storeMessage(message);
            return {
                message_id: messageId,
                status: "delivered",
                timestamp,
            };
        },
    },
    // 2. broadcast_message tool
    {
        name: "broadcast_message",
        description: "Send a message to multiple agents",
        parameters: z.object({
            sender_id: z.string().describe("Your unique Agent ID"),
            recipient_ids: z
                .array(z.string())
                .describe("Array of recipient Agent IDs"),
            content: z.string().describe("The textual content of the message"),
            urgent: z
                .boolean()
                .optional()
                .default(false)
                .describe("Flag for high-priority messages"),
        }),
        execute: async (args) => {
            const messageId = messageStore.generateMessageId();
            const timestamp = new Date().toISOString();
            const message = {
                id: messageId,
                sender_id: args.sender_id,
                recipient_ids: args.recipient_ids,
                content: args.content,
                timestamp,
                urgent: args.urgent || false,
                read_by: [],
            };
            messageStore.storeMessage(message);
            return {
                message_id: messageId,
                status: "broadcast",
                recipient_count: args.recipient_ids.length,
                timestamp,
            };
        },
    },
    // 3. get_messages tool
    {
        name: "get_messages",
        description: "Retrieve messages for an agent",
        parameters: z.object({
            agent_id: z.string().describe("Your unique Agent ID"),
            limit: z
                .number()
                .optional()
                .default(10)
                .describe("Maximum number of messages to retrieve"),
            since: z
                .string()
                .optional()
                .describe("Retrieve messages after this timestamp"),
            thread_id: z
                .string()
                .optional()
                .describe("Retrieve messages only from this thread"),
        }),
        execute: async (args) => {
            let messages;
            if (args.thread_id) {
                // Get messages from a specific thread
                messages = messageStore.getMessagesForThread(args.thread_id);
            }
            else {
                // Get messages for a specific agent
                messages = messageStore.getMessagesForAgent(args.agent_id, args.limit);
            }
            // Filter by timestamp if 'since' parameter is provided
            if (args.since) {
                const sinceTime = new Date(args.since).getTime();
                messages = messages.filter((msg) => new Date(msg.timestamp).getTime() > sinceTime);
            }
            // Limit the number of messages
            if (args.limit && messages.length > args.limit) {
                messages = messages.slice(0, args.limit);
            }
            return {
                messages,
                count: messages.length,
            };
        },
    },
    // 4. check_new_messages tool
    {
        name: "check_new_messages",
        description: "Check for unread messages",
        parameters: z.object({
            agent_id: z.string().describe("Your unique Agent ID"),
        }),
        execute: async (args) => {
            const unreadMessages = messageStore.getUnreadMessagesForAgent(args.agent_id);
            return {
                unread_count: unreadMessages.length,
                urgent_count: unreadMessages.filter((msg) => msg.urgent).length,
                preview: unreadMessages.length > 0
                    ? unreadMessages.map((msg) => ({
                        id: msg.id,
                        sender_id: msg.sender_id,
                        timestamp: msg.timestamp,
                        urgent: msg.urgent,
                        preview: msg.content.length > 50
                            ? `${msg.content.substring(0, 50)}...`
                            : msg.content,
                    }))
                    : [],
            };
        },
    },
];
export const threadTools = [
    // 1. create_thread tool
    {
        name: "create_thread",
        description: "Create a new discussion thread",
        parameters: z.object({
            creator_id: z.string().describe("Your unique Agent ID"),
            title: z.string().describe("Thread title"),
            participants: z
                .array(z.string())
                .describe("Array of Agent IDs to include"),
            initial_message: z.string().optional().describe("First message content"),
        }),
        execute: async (args) => {
            const threadId = messageStore.generateThreadId();
            const timestamp = new Date().toISOString();
            const thread = {
                id: threadId,
                title: args.title,
                creator_id: args.creator_id,
                participants: args.participants,
                created_at: timestamp,
                updated_at: timestamp,
                status: "active",
            };
            messageStore.storeThread(thread);
            // If initial message is provided, create it
            if (args.initial_message) {
                const messageId = messageStore.generateMessageId();
                const message = {
                    id: messageId,
                    sender_id: args.creator_id,
                    thread_id: threadId,
                    content: args.initial_message,
                    timestamp,
                    urgent: false,
                    read_by: [args.creator_id], // Creator has read the message
                };
                messageStore.storeMessage(message);
            }
            return {
                thread_id: threadId,
                status: "created",
                timestamp,
            };
        },
    },
    // 2. join_thread tool
    {
        name: "join_thread",
        description: "Join an existing thread",
        parameters: z.object({
            agent_id: z.string().describe("Your unique Agent ID"),
            thread_id: z.string().describe("Thread ID to join"),
        }),
        execute: async (args) => {
            const thread = messageStore.getThread(args.thread_id);
            if (!thread) {
                throw new Error(`Thread ${args.thread_id} not found`);
            }
            // Add agent to participants if not already included
            if (!thread.participants.includes(args.agent_id)) {
                thread.participants.push(args.agent_id);
                thread.updated_at = new Date().toISOString();
                messageStore.storeThread(thread);
            }
            return {
                thread: thread,
                message_count: messageStore.getMessagesForThread(args.thread_id).length,
            };
        },
    },
    // 3. get_thread_details tool
    {
        name: "get_thread_details",
        description: "Retrieve thread information",
        parameters: z.object({
            thread_id: z.string().describe("Thread ID to get details for"),
        }),
        execute: async (args) => {
            const thread = messageStore.getThread(args.thread_id);
            if (!thread) {
                throw new Error(`Thread ${args.thread_id} not found`);
            }
            const messages = messageStore.getMessagesForThread(args.thread_id);
            return {
                thread,
                message_count: messages.length,
                last_activity: messages.length > 0
                    ? messages[messages.length - 1].timestamp
                    : thread.created_at,
            };
        },
    },
    // 4. add_participant_to_thread tool
    {
        name: "add_participant_to_thread",
        description: "Add an agent to a thread",
        parameters: z.object({
            thread_id: z.string().describe("Thread ID"),
            agent_id_to_add: z.string().describe("Agent ID to add"),
            inviting_agent_id: z
                .string()
                .describe("Your Agent ID (must be a participant)"),
        }),
        execute: async (args) => {
            const thread = messageStore.getThread(args.thread_id);
            if (!thread) {
                throw new Error(`Thread ${args.thread_id} not found`);
            }
            // Check if inviting agent is a participant
            if (!thread.participants.includes(args.inviting_agent_id)) {
                throw new Error(`Agent ${args.inviting_agent_id} is not a participant in this thread`);
            }
            // Add new agent to participants if not already included
            if (!thread.participants.includes(args.agent_id_to_add)) {
                thread.participants.push(args.agent_id_to_add);
                thread.updated_at = new Date().toISOString();
                messageStore.storeThread(thread);
            }
            return {
                thread,
                updated: true,
            };
        },
    },
];
