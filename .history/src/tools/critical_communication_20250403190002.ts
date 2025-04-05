import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { readDb, writeDb, storeMessage, Message } from '../dbUtils.js';
import { EventEmitter } from 'events';

// Create an event emitter for message events
const messageEmitter = new EventEmitter();
// Set higher limit for event listeners
messageEmitter.setMaxListeners(100);

// Timeout config for critical messages (in milliseconds)
const DEFAULT_TIMEOUT = 60 * 1000; // 1 minute
const MAX_TIMEOUT = 10 * 60 * 1000; // 10 minutes

/**
 * Register critical communication tools with the MCP server.
 * These tools allow blocking communication where messages wait for responses.
 */
export function registerCriticalCommunicationTools(server: McpServer) {
    
    // Listen for new messages and emit events
    setupMessageListener();
    
    // Send a critical message and wait for a response
    server.tool(
        'send_critical_message',
        {
            sender_id: z.string().describe("Your unique Agent ID."),
            recipient_id: z.string().describe("The unique Agent ID of the recipient."),
            content: z.string().describe("The textual content of the message."),
            wait_for_response: z.boolean().default(true).describe("Whether to wait for a response before returning."),
            timeout_ms: z.number().optional().describe("Timeout in milliseconds to wait for response (default: 60000, max: 600000).")
        },
        async ({ sender_id, recipient_id, content, wait_for_response, timeout_ms }) => {
            // Store the outgoing message first
            const message = await storeMessage({
                sender_id,
                recipient_id,
                content,
                urgent: true
            });
            
            // If not waiting for response, return immediately
            if (!wait_for_response) {
                return {
                    content: [{ type: 'text', text: `Critical message ${message.id} sent to ${recipient_id}.` }],
                    data: {
                        message,
                        waited: false,
                        response: null
                    }
                };
            }
            
            // Set timeout value with bounds
            const actualTimeout = Math.min(
                timeout_ms || DEFAULT_TIMEOUT,
                MAX_TIMEOUT
            );
            
            try {
                // Wait for response with timeout
                const response = await waitForResponse(message.id, recipient_id, sender_id, actualTimeout);
                
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Critical message ${message.id} sent to ${recipient_id} and received response.` 
                    }],
                    data: {
                        message,
                        waited: true,
                        response,
                        wait_time_ms: new Date(response.timestamp).getTime() - new Date(message.timestamp).getTime()
                    }
                };
            } catch (error: any) {
                // Handle timeout or other errors
                const errorMessage = error.message || "Unknown error";
                const isTimeout = errorMessage.includes("timed out");
                
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Critical message ${message.id} sent to ${recipient_id}, but ${isTimeout ? "timed out waiting for response." : "error waiting for response: " + errorMessage}` 
                    }],
                    data: {
                        message,
                        waited: true,
                        response: null,
                        error: errorMessage
                    }
                };
            }
        }
    );
    
    // Send a critical response to a specific message
    server.tool(
        'respond_to_critical_message',
        {
            responder_id: z.string().describe("Your unique Agent ID."),
            original_message_id: z.string().describe("The ID of the original message you're responding to."),
            content: z.string().describe("Your response content.")
        },
        async ({ responder_id, original_message_id, content }) => {
            const db = await readDb();
            
            // Find the original message
            const originalMessage = db.messages.find(m => m.id === original_message_id);
            if (!originalMessage) {
                throw new Error(`Original message ${original_message_id} not found.`);
            }
            
            // Verify responder is the intended recipient of the original message
            if (originalMessage.recipient_id !== responder_id) {
                throw new Error(`Only the intended recipient (${originalMessage.recipient_id}) can respond to this critical message.`);
            }
            
            // Store the response message
            const responseMessage = await storeMessage({
                sender_id: responder_id,
                recipient_id: originalMessage.sender_id,
                content,
                urgent: true
            });
            
            // Tag this as a response to the original message
            responseMessage.in_reply_to = original_message_id;
            await writeDb(db);
            
            // Emit a message event to notify any waiters
            messageEmitter.emit(`response:${original_message_id}`, responseMessage);
            
            return {
                content: [{ 
                    type: 'text', 
                    text: `Response ${responseMessage.id} to critical message ${original_message_id} sent successfully.` 
                }],
                data: responseMessage
            };
        }
    );
    
    // Send critical thread message and wait for any participant to respond
    server.tool(
        'send_critical_thread_message',
        {
            sender_id: z.string().describe("Your unique Agent ID."),
            thread_id: z.string().describe("The ID of the thread to post the message in."),
            content: z.string().describe("The textual content of the message."),
            wait_for_response: z.boolean().default(true).describe("Whether to wait for a response before returning."),
            timeout_ms: z.number().optional().describe("Timeout in milliseconds to wait for response (default: 60000, max: 600000).")
        },
        async ({ sender_id, thread_id, content, wait_for_response, timeout_ms }) => {
            const db = await readDb();
            
            // Find the thread
            const thread = db.threads.find(t => t.id === thread_id);
            if (!thread) {
                throw new Error(`Thread ${thread_id} not found.`);
            }
            
            // Verify sender is a participant
            if (!thread.participants.includes(sender_id)) {
                throw new Error(`You (${sender_id}) are not a participant in thread ${thread_id}.`);
            }
            
            // Store the message
            const message = await storeMessage({
                sender_id,
                thread_id,
                content,
                urgent: true
            });
            
            // If not waiting for response, return immediately
            if (!wait_for_response) {
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Critical message ${message.id} sent to thread ${thread_id}.` 
                    }],
                    data: {
                        message,
                        waited: false,
                        response: null
                    }
                };
            }
            
            // Set timeout value with bounds
            const actualTimeout = Math.min(
                timeout_ms || DEFAULT_TIMEOUT,
                MAX_TIMEOUT
            );
            
            try {
                // Wait for response from any thread participant (except sender)
                const validResponders = thread.participants.filter(p => p !== sender_id);
                const response = await waitForThreadResponse(message.id, thread_id, sender_id, validResponders, actualTimeout);
                
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Critical message ${message.id} sent to thread ${thread_id} and received response from ${response.sender_id}.` 
                    }],
                    data: {
                        message,
                        waited: true,
                        response,
                        wait_time_ms: new Date(response.timestamp).getTime() - new Date(message.timestamp).getTime()
                    }
                };
            } catch (error: any) {
                // Handle timeout or other errors
                const errorMessage = error.message || "Unknown error";
                const isTimeout = errorMessage.includes("timed out");
                
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Critical message ${message.id} sent to thread ${thread_id}, but ${isTimeout ? "timed out waiting for response." : "error waiting for response: " + errorMessage}` 
                    }],
                    data: {
                        message,
                        waited: true,
                        response: null,
                        error: errorMessage
                    }
                };
            }
        }
    );
    
    // Create a thread with mandatory response
    server.tool(
        'create_critical_thread',
        {
            creator_id: z.string().describe("Your unique Agent ID."),
            title: z.string().describe("A concise and descriptive title for the discussion thread."),
            participants: z.array(z.string()).describe("List of unique Agent IDs of all initial participants (including yourself)."),
            initial_message: z.string().describe("First message to post in the newly created thread."),
            wait_for_responses: z.number().optional().describe("Number of participant responses to wait for (default: 1)."),
            timeout_ms: z.number().optional().describe("Timeout in milliseconds to wait for responses (default: 60000, max: 600000).")
        },
        async ({ creator_id, title, participants, initial_message, wait_for_responses = 1, timeout_ms }) => {
            // Create the thread first (same as regular create_thread)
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
            
            // Store the initial message as a critical message
            const message = await storeMessage({
                sender_id: creator_id,
                thread_id,
                content: initial_message,
                urgent: true
            });
            
            // Notify all participants
            for (const participant_id of participants.filter(id => id !== creator_id)) {
                // Send a notification message
                await storeMessage({
                    sender_id: "system-notifications",
                    recipient_id: participant_id,
                    content: `You have been added to a new critical thread "${title}" (${thread_id}) by ${creator_id}. Your response is required.`,
                    urgent: true
                });
            }
            
            // If not waiting for responses, return immediately
            if (wait_for_responses <= 0) {
                return {
                    content: [{ type: 'text', text: `Thread "${title}" (${thread_id}) created with critical message.` }],
                    data: { thread: newThread, message, waited: false }
                };
            }
            
            // Set timeout value with bounds
            const actualTimeout = Math.min(
                timeout_ms || DEFAULT_TIMEOUT,
                MAX_TIMEOUT
            );
            
            try {
                // Wait for responses from participants
                const validResponders = participants.filter(p => p !== creator_id);
                const responses = await waitForMultipleThreadResponses(
                    message.id, 
                    thread_id, 
                    creator_id, 
                    validResponders, 
                    wait_for_responses,
                    actualTimeout
                );
                
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Thread "${title}" (${thread_id}) created with critical message. Received ${responses.length} responses.` 
                    }],
                    data: {
                        thread: newThread,
                        message,
                        waited: true,
                        responses,
                        respondents: responses.map(r => r.sender_id)
                    }
                };
            } catch (error: any) {
                const errorMessage = error.message || "Unknown error";
                
                return {
                    content: [{ 
                        type: 'text', 
                        text: `Thread "${title}" (${thread_id}) created with critical message, but error waiting for responses: ${errorMessage}` 
                    }],
                    data: {
                        thread: newThread,
                        message,
                        waited: true,
                        responses: [],
                        error: errorMessage
                    }
                };
            }
        }
    );
}

// Helper function to wait for multiple thread responses
async function waitForMultipleThreadResponses(
    messageId: string, 
    threadId: string, 
    senderId: string, 
    validResponders: string[],
    responsesNeeded: number,
    timeoutMs: number
): Promise<Message[]> {
    return new Promise((resolve, reject) => {
        const responses: Message[] = [];
        const respondents = new Set<string>();
        const timeoutId = setTimeout(() => {
            cleanup();
            if (responses.length > 0) {
                // Return partial responses if we have any
                resolve(responses);
            } else {
                reject(new Error(`Waiting for ${responsesNeeded} responses in thread ${threadId} timed out after ${timeoutMs}ms`));
            }
        }, timeoutMs);
        
        // Handle thread message event
        const handleThreadMessage = (message: Message) => {
            // Ensure this is a new message (after the original) from a valid responder
            if (
                message.thread_id === threadId && 
                message.sender_id !== senderId && 
                validResponders.includes(message.sender_id) &&
                !respondents.has(message.sender_id) &&
                new Date(message.timestamp).getTime() > Date.now() - timeoutMs
            ) {
                responses.push(message);
                respondents.add(message.sender_id);
                
                // If we have enough responses, resolve
                if (responses.length >= responsesNeeded) {
                    cleanup();
                    resolve(responses);
                }
            }
        };
        
        // Set up event listener
        messageEmitter.on(`thread:${threadId}`, handleThreadMessage);
        
        // Cleanup function
        const cleanup = () => {
            clearTimeout(timeoutId);
            messageEmitter.removeListener(`thread:${threadId}`, handleThreadMessage);
        };
    });
}
// End of duplicate function removal

// Remove duplicate implementation of waitForMultipleThreadResponses
// async function waitForMultipleThreadResponses(
// ... function content removed ...
// }
// End of removing duplicate waitForMultipleThreadResponses implementation

// Setup listener for new messages to emit events
async function setupMessageListener() {
    // This will monitor the database for new messages and emit events
    const checkInterval = 500; // Check every 500ms
    let lastCheckedTimestamp = new Date().toISOString();
    
    setInterval(async () => {
        try {
            const db = await readDb();
            const newTimestamp = new Date().toISOString();
            
            // Find new messages since last check
            const newMessages = db.messages.filter(m => 
                m.timestamp > lastCheckedTimestamp && 
                m.timestamp <= newTimestamp
            );
            
            // Emit events for each new message
            newMessages.forEach(message => {
                // Direct message event
                if (message.recipient_id) {
                    messageEmitter.emit(`message:${message.recipient_id}`, message);
                }
                
                // Thread message event
                if (message.thread_id) {
                    messageEmitter.emit(`thread:${message.thread_id}`, message);
                }
                
                // Response event (if this is a response to a critical message)
                if (message.in_reply_to) {
                    messageEmitter.emit(`response:${message.in_reply_to}`, message);
                }
            });
            
            lastCheckedTimestamp = newTimestamp;
        } catch (error) {
            console.error('Error in message listener:', error);
        }
    }, checkInterval);
}

// Helper function to wait for a direct message response
function waitForResponse(messageId: string, recipientId: string, senderId: string, timeoutMs: number): Promise<Message> {
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            cleanup();
            reject(new Error(`Waiting for response to message ${messageId} from ${recipientId} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        
        // Handle response event
        const handleResponse = (response: Message) => {
            if (response.sender_id === recipientId && response.recipient_id === senderId) {
                cleanup();
                resolve(response);
            }
        };
        
        // Set up event listener
        messageEmitter.on(`response:${messageId}`, handleResponse);
        
        // Cleanup function
        const cleanup = () => {
            clearTimeout(timeoutId);
            messageEmitter.removeListener(`response:${messageId}`, handleResponse);
        };
    });
}

// Helper function to wait for a thread message response
function waitForThreadResponse(
    messageId: string, 
    threadId: string, 
    senderId: string, 
    validResponders: string[], 
    timeoutMs: number
): Promise<Message> {
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            cleanup();
            reject(new Error(`Waiting for response in thread ${threadId} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        
        // Handle thread message event
        const handleThreadMessage = (message: Message) => {
            // Ensure this is a new message (after the original) from a valid responder
            if (
                message.thread_id === threadId && 
                message.sender_id !== senderId && 
                validResponders.includes(message.sender_id) &&
                new Date(message.timestamp).getTime() > Date.now() - timeoutMs
            ) {
                cleanup();
                resolve(message);
            }
        };
        
        // Set up event listener
        messageEmitter.on(`thread:${threadId}`, handleThreadMessage);
        
        // Cleanup function
        const cleanup = () => {
            clearTimeout(timeoutId);
            messageEmitter.removeListener(`thread:${threadId}`, handleThreadMessage);
        };
    });
}

// Remove duplicate implementation of waitForMultipleThreadResponses
// async function waitForMultipleThreadResponses(
// ... function content removed ...
// ): Promise<Message[]> {
// ... function content removed ...
// }
// End of removing duplicate waitForMultipleThreadResponses implementation

// Remove duplicate implementation of waitForMultipleThreadResponses
// async function waitForMultipleThreadResponses(
// ... function content removed ...
// ): Promise<Message[]> {
// ... function content removed ...
// }
// End of removing duplicate waitForMultipleThreadResponses implementation

// Helper function to wait for multiple thread responses
async function waitForMultipleThreadResponses(
    messageId: string, 
    threadId: string, 
    senderId: string, 
    validResponders: string[],
    responsesNeeded: number,
    timeoutMs: number
): Promise<Message[]> {
    return new Promise((resolve, reject) => {
        const responses: Message[] = [];
        const respondents = new Set<string>();
        const timeoutId = setTimeout(() => {
            cleanup();
            if (responses.length > 0) {
                // Return partial responses if we have any
                resolve(responses);
            } else {
                reject(new Error(`Waiting for ${responsesNeeded} responses in thread ${threadId} timed out after ${timeoutMs}ms`));
            }
        }, timeoutMs);
        
        // Handle thread message event
        const handleThreadMessage = (message: Message) => {
            // Ensure this is a new message (after the original) from a valid responder
            if (
                message.thread_id === threadId && 
                message.sender_id !== senderId && 
                validResponders.includes(message.sender_id) &&
                !respondents.has(message.sender_id) &&
                new Date(message.timestamp).getTime() > Date.now() - timeoutMs
            ) {
                responses.push(message);
                respondents.add(message.sender_id);
                
                // If we have enough responses, resolve
                if (responses.length >= responsesNeeded) {
                    cleanup();
                    resolve(responses);
                }
            }
        };
        
        // Set up event listener
        messageEmitter.on(`thread:${threadId}`, handleThreadMessage);
        
        // Cleanup function
        const cleanup = () => {
            clearTimeout(timeoutId);
            messageEmitter.removeListener(`thread:${threadId}`, handleThreadMessage);
        };
    });
}
