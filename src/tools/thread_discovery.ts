import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { readDb, writeDb, storeMessage, Thread } from '../dbUtils.js';

/**
 * Register thread discovery tools with the MCP server.
 * These tools help agents discover and join existing threads.
 */
export function registerThreadDiscoveryTools(server: McpServer) {
    
    // Tool for listing all available threads
    server.tool(
        'list_threads',
        {
            agent_id: z.string().describe("Your unique Agent ID.")
        },
        async ({ agent_id }) => {
            const db = await readDb();
            const threads = db.threads || [];
            
            // Create a map of threads by ID for easier lookup
            const threadMap: {[id: string]: Thread & {participantNames?: string[]}} = {};
            threads.forEach(thread => {
                threadMap[thread.id] = {...thread, participantNames: []};
            });
            
            // Add agent names to thread info for better context
            const agents = await getAllAgentsMapped(); // Get all agent details mapped by ID
            
            // Enhance thread info with participant names
            Object.values(threadMap).forEach(thread => {
                thread.participantNames = (thread.participants || []).map(pId => {
                    const agent = agents[pId];
                    return agent ? `${agent.name} (${agent.role})` : pId;
                });
            });
            
            return {
                content: [
                    { 
                        type: 'text', 
                        text: `Found ${threads.length} threads available in the system.`
                    }
                ],
                data: {
                    threads: Object.values(threadMap),
                    count: threads.length
                }
            };
        }
    );

    // Tool for finding threads by keyword or participant
    server.tool(
        'find_threads',
        {
            keyword: z.string().optional().describe("Optional: Keyword to search for in thread titles."),
            participant_id: z.string().optional().describe("Optional: Find threads that include this participant."),
            agent_id: z.string().describe("Your unique Agent ID.")
        },
        async ({ keyword, participant_id, agent_id }) => {
            const db = await readDb();
            const threads = db.threads || [];
            
            // Filter threads based on provided criteria
            const filteredThreads = threads.filter(thread => {
                // Filter by keyword in title if provided
                const keywordMatch = !keyword || (thread.title && thread.title.toLowerCase().includes(keyword.toLowerCase()));
                
                // Filter by participant if provided
                const participantMatch = !participant_id || (thread.participants && thread.participants.includes(participant_id));
                
                return keywordMatch && participantMatch;
            });
            
            // Add agent names to thread info
            const agents = await getAllAgentsMapped();
            const enhancedThreads = filteredThreads.map(thread => {
                const participantNames = (thread.participants || []).map(pId => {
                    const agent = agents[pId];
                    return agent ? `${agent.name} (${agent.role})` : pId;
                });
                
                return {
                    ...thread,
                    participantNames
                };
            });
            
            return {
                content: [
                    { 
                        type: 'text', 
                        text: `Found ${filteredThreads.length} threads matching your criteria.`
                    }
                ],
                data: {
                    threads: enhancedThreads,
                    count: enhancedThreads.length,
                    filters: {
                        keyword,
                        participant_id
                    }
                }
            };
        }
    );

    // Override the create_thread tool to send notifications
    server.tool(
        'create_thread_with_notification',
        {
            creator_id: z.string().describe("Your unique Agent ID."),
            title: z.string().describe("A concise and descriptive title for the discussion thread."),
            participants: z.array(z.string()).describe("List of unique Agent IDs of all initial participants (including yourself)."),
            initial_message: z.string().optional().describe("Optional first message to post in the newly created thread."),
            notify_all_agents: z.boolean().default(false).describe("Whether to notify all registered agents about this thread creation.")
        },
        async ({ creator_id, title, participants, initial_message, notify_all_agents }) => {
            const db = await readDb();
            const thread_id = `thread-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

            // Ensure creator is included in participants
            if (!participants.includes(creator_id)) {
                participants.push(creator_id);
            }

            // Create the new thread
            const newThread: Thread = {
                id: thread_id,
                title,
                creator_id,
                participants,
                created_at: new Date().toISOString()
            };
            
            // Add thread to the database
            db.threads.push(newThread);
            
            // Handle initial message if provided
            let firstMessage = null;
            if (initial_message) {
                firstMessage = await storeMessage({
                    sender_id: creator_id,
                    thread_id: thread_id,
                    content: initial_message,
                    urgent: false
                });
            } else {
                await writeDb(db);
            }
            
            // Notify participants about thread creation
            const notificationText = `Thread "${title}" (${thread_id}) has been created by ${creator_id}. You are listed as a participant. Use thread_id: ${thread_id} to interact with this thread.`;
            
            // Special case: if notify_all_agents is true, notify all registered agents
            let agents_to_notify: string[] = [...participants];
            
            if (notify_all_agents) {
                // Notify all agents except those already in participants
                const all_agent_ids = Object.keys(db.registered_agents || {});
                const additional_agents = all_agent_ids.filter(id => !participants.includes(id));
                agents_to_notify = [...participants, ...additional_agents];
                
                // Also send a system notification to the thread about the broadcast
                if (additional_agents.length > 0) {
                    await storeMessage({
                        sender_id: 'system',
                        thread_id: thread_id,
                        content: `This thread creation has been broadcast to all ${additional_agents.length} registered agents.`,
                        urgent: false
                    });
                }
            }
            
            // Send notifications to each agent (excluding creator who already knows)
            for (const agentId of agents_to_notify) {
                if (agentId !== creator_id) {
                    await storeMessage({
                        sender_id: 'system',
                        recipient_id: agentId,
                        content: notificationText,
                        urgent: true
                    });
                }
            }

            return {
                content: [
                    { 
                        type: 'text', 
                        text: `Thread "${title}" (${thread_id}) created successfully. ${notify_all_agents ? 'All agents have been notified.' : 'Participants have been notified.'}`
                    }
                ],
                data: { 
                    thread: newThread, 
                    initial_message_id: firstMessage?.id,
                    notified_agents: agents_to_notify.filter(id => id !== creator_id)
                }
            };
        }
    );

    // Helper tool to notify agents about new threads or updates
    server.tool(
        'broadcast_thread_update',
        {
            agent_id: z.string().describe("Your unique Agent ID sending the notification."),
            thread_id: z.string().describe("ID of the thread being updated or shared."),
            message: z.string().describe("Message to send to recipients about this thread."),
            recipients: z.array(z.string()).optional().describe("Optional: Specific agents to notify. If not provided, notifies all registered agents.")
        },
        async ({ agent_id, thread_id, message, recipients }) => {
            const db = await readDb();
            
            // Find the thread to include its details
            const thread = db.threads.find(t => t.id === thread_id);
            if (!thread) {
                throw new Error(`Thread ${thread_id} not found.`);
            }
            
            // Determine who to notify
            let agents_to_notify: string[] = [];
            if (recipients && recipients.length > 0) {
                agents_to_notify = recipients;
            } else {
                // Notify all agents except sender
                agents_to_notify = Object.keys(db.registered_agents || {}).filter(id => id !== agent_id);
            }
            
            // Send notifications to each agent
            const notificationText = `Thread Update from ${agent_id}: Thread "${thread.title}" (${thread_id})\n\n${message}`;
            
            for (const recipientId of agents_to_notify) {
                await storeMessage({
                    sender_id: agent_id,
                    recipient_id: recipientId,
                    content: notificationText,
                    urgent: true
                });
            }
            
            return {
                content: [
                    { 
                        type: 'text', 
                        text: `Thread update notification sent to ${agents_to_notify.length} agents.`
                    }
                ],
                data: {
                    thread_id,
                    notified_agents: agents_to_notify,
                    timestamp: new Date().toISOString()
                }
            };
        }
    );
}

// Helper function to get all agents as a map
async function getAllAgentsMapped() {
    const db = await readDb();
    const agentsMap: {[id: string]: any} = {};
    
    // Convert registered_agents object to a map
    if (db.registered_agents) {
        Object.entries(db.registered_agents).forEach(([id, agent]) => {
            agentsMap[id] = agent;
        });
    }
    
    return agentsMap;
}
