import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
    readDb,
    writeDb,
    AgentInfo
} from "../dbUtils.js";

// Define a list of predefined roles (can be expanded)
const PREDEFINED_ROLES = [
    "Orchestrator",
    "Worker",
    "SWE", // Software Engineer
    "QA", // Quality Assurance
    "Researcher",
    "Data Analyst",
    "Planner",
    "Reviewer"
];

/**
 * Register role management tools.
 */
export function registerRoleTools(server: McpServer) {

    // Tool to list available roles
    server.tool(
        'list_roles',
        z.object({}).shape, // No input parameters
        async () => {
            return {
                content: [{ type: 'text', text: JSON.stringify(PREDEFINED_ROLES, null, 2) }],
                data: { roles: PREDEFINED_ROLES }
            };
        }
    );

    // Tool to assign or update an agent's role
    server.tool(
        'assign_role',
        z.object({
            agent_id: z.string().describe("The unique ID of the agent whose role is being assigned/updated."),
            role: z.string().describe("The new role to assign to the agent. Should ideally be from the predefined list."),
            assigning_agent_id: z.string().describe("Your unique Agent ID (acting as coordinator/admin).") // For potential authorization later
        }).shape,
        async ({ agent_id, role, assigning_agent_id }) => {
            // TODO: Add authorization check if needed (e.g., only Orchestrator can assign roles)
            
            const db = await readDb();
            const agent = db.registered_agents[agent_id];

            if (!agent) {
                // Use correct ErrorCode
                throw new McpError(ErrorCode.MethodNotFound, `Agent ${agent_id} not found.`); 
            }

            // Optional: Validate against predefined roles
            if (!PREDEFINED_ROLES.includes(role)) {
                 console.warn(`Assigning non-predefined role "${role}" to agent ${agent_id}.`);
            }

            agent.role = role;
            agent.last_heartbeat = new Date().toISOString(); // Update heartbeat as this is an interaction

            await writeDb(db);

            return {
                content: [{ type: 'text', text: `Role for agent ${agent_id} updated to "${role}".` }],
                data: { agent_id, role, status: 'updated' }
            };
        }
    );
}
