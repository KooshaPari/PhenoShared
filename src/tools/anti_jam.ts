import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { readDb, getAgent } from "../dbUtils.js"; // Import necessary db functions

// --- Zod Schemas ---

const CheckResponsivenessInputSchema = z.object({
    agent_id: z.string().describe("The unique ID of the agent to check."),
    threshold_seconds: z.number().int().positive().default(300) // Default to 5 minutes
        .describe("The maximum time in seconds since the last heartbeat to consider the agent responsive."),
});
type CheckResponsivenessInput = z.infer<typeof CheckResponsivenessInputSchema>;

const CheckRecipientStatusInputSchema = z.object({
    sender_id: z.string().describe("The unique ID of the agent whose sent messages' recipients will be checked."),
    time_window_seconds: z.number().int().positive().default(600) // Default to 10 minutes
        .describe("How far back in seconds to look for messages sent by the sender."),
    responsiveness_threshold_seconds: z.number().int().positive().default(300) // Default to 5 minutes
        .describe("The maximum time in seconds since a recipient's last heartbeat to consider them responsive."),
});
type CheckRecipientStatusInput = z.infer<typeof CheckRecipientStatusInputSchema>;

const CheckMessageFrequencyInputSchema = z.object({
    agent_id: z.string().describe("The unique ID of the agent whose message frequency will be checked."),
    time_window_seconds: z.number().int().positive().default(60) // Default to 1 minute
        .describe("How far back in seconds to look for messages sent by the agent."),
    frequency_threshold: z.number().int().positive().default(10) // Default to 10 messages
        .describe("The maximum number of messages allowed within the time window before flagging as potential spam."),
});
type CheckMessageFrequencyInput = z.infer<typeof CheckMessageFrequencyInputSchema>;


// --- Tool Registration ---

/**
 * Register anti-jamming tools.
 */
export function registerAntiJamTools(server: McpServer) {

    server.tool(
        'check_agent_responsiveness',
        CheckResponsivenessInputSchema.shape,
        async ({ agent_id, threshold_seconds }: CheckResponsivenessInput) => {
            const agent = await getAgent(agent_id); // Use existing function

            if (!agent) {
                // Agent not registered is considered unresponsive
                return {
                    content: [{ type: 'text', text: `Agent ${agent_id} is not registered.` }],
                    data: { agent_id, is_responsive: false, reason: "Agent not registered", last_heartbeat: null }
                };
            }

            const lastHeartbeatTime = new Date(agent.last_heartbeat).getTime();
            const now = Date.now();
            const timeDiffSeconds = (now - lastHeartbeatTime) / 1000;

            const isResponsive = timeDiffSeconds <= threshold_seconds;

            return {
                content: [{
                    type: 'text',
                    text: `Agent ${agent_id} is ${isResponsive ? 'responsive' : 'unresponsive'}. Last heartbeat: ${agent.last_heartbeat} (${timeDiffSeconds.toFixed(1)}s ago). Threshold: ${threshold_seconds}s.`
                }],
                data: {
                    agent_id,
                    is_responsive: isResponsive,
                    last_heartbeat: agent.last_heartbeat,
                    seconds_since_heartbeat: timeDiffSeconds,
                    threshold_seconds: threshold_seconds,
                    reason: isResponsive ? "Within threshold" : "Exceeded threshold"
                }
            };
        }
    );

    server.tool(
        'check_message_recipient_status',
        CheckRecipientStatusInputSchema.shape,
        async ({ sender_id, time_window_seconds, responsiveness_threshold_seconds }: CheckRecipientStatusInput) => {
            const db = await readDb();
            const now = Date.now();
            const windowStartTime = now - (time_window_seconds * 1000);

            // Find recent messages sent by the sender
            const recentSentMessages = db.messages.filter(msg =>
                msg.sender_id === sender_id &&
                new Date(msg.timestamp).getTime() >= windowStartTime
            );

            if (recentSentMessages.length === 0) {
                return {
                    content: [{ type: 'text', text: `No messages found sent by ${sender_id} in the last ${time_window_seconds} seconds.` }],
                    data: { sender_id, recipients_checked: 0, unresponsive_recipients: [] }
                };
            }

            // Collect unique recipients
            const recipients = new Set<string>();
            recentSentMessages.forEach(msg => {
                if (msg.recipient_id) {
                    recipients.add(msg.recipient_id);
                }
                if (Array.isArray(msg.recipient_ids)) {
                    msg.recipient_ids.forEach(id => recipients.add(id));
                }
            });

            const recipientStatuses: Array<{ agent_id: string; is_responsive: boolean; last_heartbeat: string | null; seconds_since_heartbeat: number | null; reason: string }> = [];

            for (const recipient_id of recipients) {
                const agent = db.registered_agents[recipient_id];
                if (!agent) {
                    recipientStatuses.push({
                        agent_id: recipient_id,
                        is_responsive: false,
                        last_heartbeat: null,
                        seconds_since_heartbeat: null,
                        reason: "Agent not registered"
                    });
                    continue;
                }

                const lastHeartbeatTime = new Date(agent.last_heartbeat).getTime();
                const timeDiffSeconds = (now - lastHeartbeatTime) / 1000;
                const isResponsive = timeDiffSeconds <= responsiveness_threshold_seconds;

                recipientStatuses.push({
                    agent_id: recipient_id,
                    is_responsive: isResponsive,
                    last_heartbeat: agent.last_heartbeat,
                    seconds_since_heartbeat: timeDiffSeconds,
                    reason: isResponsive ? "Within threshold" : "Exceeded threshold"
                });
            }

            const unresponsiveRecipients = recipientStatuses.filter(r => !r.is_responsive);

            return {
                content: [{
                    type: 'text',
                    text: `Checked ${recipients.size} recipients of messages sent by ${sender_id} in the last ${time_window_seconds}s. Found ${unresponsiveRecipients.length} unresponsive recipient(s).`
                }],
                data: {
                    sender_id,
                    recipients_checked: recipients.size,
                    unresponsive_recipients: unresponsiveRecipients,
                    all_recipient_statuses: recipientStatuses // Include all statuses for detail
                }
            };
        }
    );

     server.tool(
        'check_message_frequency',
        CheckMessageFrequencyInputSchema.shape,
        async ({ agent_id, time_window_seconds, frequency_threshold }: CheckMessageFrequencyInput) => {
            const db = await readDb();
            const now = Date.now();
            const windowStartTime = now - (time_window_seconds * 1000);

            // Find recent messages sent by the agent
            const recentSentMessages = db.messages.filter(msg =>
                msg.sender_id === agent_id &&
                new Date(msg.timestamp).getTime() >= windowStartTime
            );

            const messageCount = recentSentMessages.length;
            const isPotentiallySpamming = messageCount > frequency_threshold;

            return {
                content: [{
                    type: 'text',
                    text: `Agent ${agent_id} sent ${messageCount} messages in the last ${time_window_seconds}s. Threshold: ${frequency_threshold}. Potential spam: ${isPotentiallySpamming}.`
                }],
                data: {
                    agent_id,
                    message_count: messageCount,
                    time_window_seconds,
                    frequency_threshold,
                    is_potentially_spamming: isPotentiallySpamming
                }
            };
        }
    );

    // --- Add other anti-jam tools here later ---
    // TODO: Add tool to force-deregister unresponsive agents? (Requires careful consideration)

}
