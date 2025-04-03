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

    // --- Add other anti-jam tools here later ---

}
