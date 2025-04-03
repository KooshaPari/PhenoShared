import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { promises as fs } from "fs"; // Keep fs for initial DB creation if needed
import path from "path";
import { fileURLToPath } from "url";
// Import functions from dbUtils
import {
	readDb,
	writeDb,
	getAgent,
	getAllAgents,
	updateAgentStatus,
	AgentInfo,
	DbData,
    // Import the internal helper function if needed, ensure it's exported from dbUtils
    // _registerOrUpdateAgent 
} from "../dbUtils.js";

// Define the Zod schema for the status enum matching AgentInfo
const AgentStatusEnum = z.enum([
	"available",
	"working",
	"idle",
	"offline",
	"error",
]);

// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const dbPath = path.resolve(path.dirname(__filename), '../../db.json'); // Still needed for potential initial creation

// --- Agent Management Functions (Registration/Deregistration - kept here as they modify the core agent list) ---

// This local function handles both registration and updates based on input
async function registerAgent(
	// Use Partial<AgentInfo> for updates, ensure 'id' is required, omit server-set fields
	agentData: Partial<Omit<AgentInfo, 'registered_at' | 'last_heartbeat'>> & { id: string } 
): Promise<AgentInfo> {
	const db = await readDb(); // Use imported readDb
	const now = new Date().toISOString();
    const agentId = agentData.id;

	if (db.registered_agents[agentId]) {
		console.log(
			`Agent ${agentId} already registered. Updating details and status.`
		);
        // Update existing agent - ensure all fields are handled
		db.registered_agents[agentId] = {
			...db.registered_agents[agentId], // Keep existing fields
			...agentData, // Overwrite with new data
			status: "online", // Assume re-register means online
			current_task: agentData.current_task ?? db.registered_agents[agentId].current_task ?? null, // Keep existing if not provided
            current_plan_summary: agentData.current_plan_summary ?? db.registered_agents[agentId].current_plan_summary ?? null,
            progress_metric: agentData.progress_metric ?? db.registered_agents[agentId].progress_metric,
            error_info: agentData.error_info ?? db.registered_agents[agentId].error_info,
            group: agentData.group ?? db.registered_agents[agentId].group, // Update group
			last_heartbeat: now,
		};
	} else {
        // Create new agent - ensure all required AgentInfo fields are present
         if (!agentData.name || !agentData.role || !agentData.model_type || !agentData.model_version || !agentData.capabilities) {
             throw new Error(`Missing required fields for new agent registration: ${agentId}`);
        }
		db.registered_agents[agentId] = {
            id: agentId,
            name: agentData.name,
            role: agentData.role,
            model_type: agentData.model_type,
            model_version: agentData.model_version,
            capabilities: agentData.capabilities,
			status: "online", // Default status
			current_task: null, // Default task
            current_plan_summary: null, // Default plan
            progress_metric: undefined, // Default progress
            error_info: undefined, // Default error
            group: agentData.group, // Set group if provided
			registered_at: now,
			last_heartbeat: now,
		};
	}

	await writeDb(db); // Use imported writeDb
	console.log(`Agent ${agentId} registered/updated successfully.`);
	return db.registered_agents[agentId];
}

async function deregisterAgent(agentId: string): Promise<boolean> {
	const db = await readDb(); // Use imported readDb
	if (db.registered_agents[agentId]) {
		delete db.registered_agents[agentId];
		// Consider cleaning up related data (messages, threads, unread) here or leave it
		await writeDb(db); // Use imported writeDb
		console.log(`Agent ${agentId} deregistered.`);
		return true;
	}
	console.log(`Agent ${agentId} not found for deregistration.`);
	return false;
}

/**
 * Register agent resources and management tools with the MCP server.
 */
export function registerAgentResources(server: McpServer) {
	// --- Resources ---

	// Resource for retrieving available *registered* agents
	server.resource("agents", "/agents", async (request) => {
		const model_type = request.searchParams?.get("model_type") || undefined;
		const statusParam = request.searchParams?.get("status") as
			| AgentInfo["status"]
			| undefined;
		const capabilityParam = request.searchParams?.get("capability");
        const roleParam = request.searchParams?.get("role") || undefined; // Add role filter
        const groupParam = request.searchParams?.get("group") || undefined; // Add group filter
		const activeWithinSecondsParam = request.searchParams?.get(
			"active_within_seconds"
		); 

		// Convert single params to arrays for filtering
		const statusesFilter = statusParam ? [statusParam] : undefined;
		const capabilitiesFilter = capabilityParam ? [capabilityParam] : undefined;
		const heartbeatThreshold = activeWithinSecondsParam
			? parseInt(activeWithinSecondsParam, 10)
			: undefined;

		// Use imported getAllAgents, passing the filter arrays and heartbeat threshold
            // Pass role and group filters to the updated getAllAgents function
		const agents = await getAllAgents(
			model_type,
			statusesFilter,
			capabilitiesFilter,
			heartbeatThreshold,
            roleParam, 
            groupParam  
		);

		return {
			contents: [
				{
					text: JSON.stringify(agents, null, 2),
					uri: "data://agents-list",
					mimeType: "application/json",
				},
			],
			_meta: {
				// Use the original parameter name for metadata consistency
				query_params: { model_type, status: statusParam, capability: capabilityParam, role: roleParam, group: groupParam, active_within_seconds: activeWithinSecondsParam },
				count: agents.length,
			},
		};
	});

	// Resource for retrieving details about a specific registered agent
	server.resource("agent", "/agent", async (request) => {
		const agent_id = request.searchParams?.get("agent_id");
		if (!agent_id) {
			throw new Error("agent_id query parameter is required");
		}
		// Use imported getAgent
		const agent = await getAgent(agent_id);

		if (!agent) {
			throw new Error(`Agent ${agent_id} not found`);
		}

		return {
			contents: [
				{
					text: JSON.stringify(agent, null, 2),
					uri: `data://agent/${agent_id}`,
					mimeType: "application/json",
				},
			],
			_meta: {
				retrieved_at: new Date().toISOString(),
			},
		};
	});

	// --- Tools ---

	// Tool for an agent to register itself or update its details upon joining the system or changing configuration.
	server.tool(
		"register_agent",
		{
			id: z
				.string()
				.describe(
					"Your unique, persistent Agent ID (e.g., 'agent-claude-opus-1'). Must be consistent across sessions."
				),
			name: z.string().describe("Your human-readable name (e.g., 'Cline')."),
			role: z
				.string()
				.describe(
					"Your designated role within the team (e.g., 'Lead SWE', 'QA', 'Researcher'). Determines primary responsibilities."
				),
			model_type: z
				.string()
				.describe(
					"The type of the underlying language model (e.g., 'claude', 'gpt', 'gemini')."
				),
			model_version: z
				.string()
				.describe(
					"The specific version of the language model (e.g., '3 Opus', '4 Turbo')."
				),
			capabilities: z
				.array(z.string())
				.describe(
					"List of your specific skills, tools you can use, or knowledge domains (e.g., 'typescript', 'react', 'data_analysis', 'code_review', 'use_github_tool'). Used for task assignment and assistance requests."
				),
            group: z.string().optional().describe("Optional: Assign this agent to a specific group or team.") // Added group
		},
		async (agentData) => {
            // Use the local registerAgent function which handles registration/updates
			const registeredAgent = await registerAgent(agentData); // Use corrected signature
			return {
				content: [
					{
						type: "text",
						text: `Agent ${registeredAgent.id} registered successfully.`,
					},
				],
				data: registeredAgent,
			};
		}
	);

	// Tool for an agent to remove itself from the system when shutting down or leaving a project.
	server.tool(
		"deregister_agent",
		{
			agent_id: z.string().describe("Your unique Agent ID to deregister."),
		},
		async ({ agent_id }) => {
			// Uses local deregisterAgent function
			const success = await deregisterAgent(agent_id);
			if (!success) {
				throw new Error(`Agent ${agent_id} not found.`);
			}
			return {
				content: [
					{
						type: "text",
						text: `Agent ${agent_id} deregistered successfully.`,
					},
				],
				data: { agent_id, status: "deregistered" },
			};
		}
	);

	// Tool for an agent to proactively report its current operational status and what task it's working on.
	server.tool(
		"report_status",
		{
			agent_id: z.string().describe("Your unique Agent ID."),
			status: z
				.enum(["online", "offline", "busy", "idle"])
				.describe(
					"Your current status: 'online' (available but not working), 'idle' (available, finished task), 'busy' (actively working), 'offline' (shutting down)."
				),
			current_task: z
				.string()
				.nullable()
				.optional()
				.describe(
					"Brief description of the task you are currently working on (if 'busy'), or null/empty if 'idle', 'online', or 'offline'."
				),
			current_plan_summary: z
				.string()
				.nullable()
				.optional()
				.describe(
					"Optional: A brief summary of the agent's current high-level plan or intention."
				),
            progress_metric: z.number().min(0).max(1).nullable().optional().describe("Optional: Task progress metric (0.0 to 1.0). Only relevant if status is 'busy'."), // Added progress
            error_info: z.string().nullable().optional().describe("Optional: Details about an error encountered if status relates to a failure.") // Added error info
		},
		async ({ agent_id, status, current_task, current_plan_summary, progress_metric, error_info }) => { // Added new params
			// Use imported updateAgentStatus, passing all parameters
			const success = await updateAgentStatus(
				agent_id,
				status,
				current_task === undefined ? null : current_task,
				current_plan_summary === undefined ? null : current_plan_summary,
                progress_metric === undefined ? null : progress_metric, // Pass new params
                error_info === undefined ? null : error_info // Pass new params
			);
			if (!success) {
				throw new Error(`Agent ${agent_id} not found.`);
			}
            // Include new fields in the returned data
			return {
				content: [
					{ type: "text", text: `Status reported for agent ${agent_id}.` },
				],
				data: {
					agent_id,
					status,
					current_task: current_task === undefined ? null : current_task,
                    current_plan_summary: current_plan_summary === undefined ? null : current_plan_summary,
                    progress_metric: progress_metric === undefined ? null : progress_metric,
                    error_info: error_info === undefined ? null : error_info,
					timestamp: new Date().toISOString(),
				},
			};
		}
	);

	// Tool to query the current status and task of another specific agent.
	server.tool(
		"get_agent_status",
		{
			agent_id: z
				.string()
				.describe("The unique ID of the agent whose status you want to check."),
		},
		async ({ agent_id }) => {
			// Use imported getAgent
			const agent = await getAgent(agent_id);
			if (!agent) {
				throw new Error(`Agent ${agent_id} not found.`);
			}
            // Include new fields in the response
			const statusInfo = {
				id: agent.id,
				status: agent.status,
				current_task: agent.current_task,
                current_plan_summary: agent.current_plan_summary,
                progress_metric: agent.progress_metric,
                error_info: agent.error_info,
                group: agent.group,
				last_heartbeat: agent.last_heartbeat
			};
			return {
				content: [{ type: "text", text: JSON.stringify(statusInfo, null, 2) }],
				data: statusInfo,
			};
		}
	);

	// Tool for finding agents based on various criteria, including status, capabilities, and recent activity.
	server.tool(
		"find_agents",
		{
			model_type: z
				.string()
				.optional()
				.describe(
					"Filter by the agent's underlying model type (e.g., 'claude', 'gpt')."
				),
            role: z.string().optional().describe("Filter by agent role."), // Added role filter
            group: z.string().optional().describe("Filter by agent group."), // Added group filter
			statuses: z
				.array(z.enum(["online", "offline", "busy", "idle"]))
				.optional()
				.describe("Filter by one or more agent statuses."),
			capabilities: z
				.array(z.string())
				.optional()
				.describe("Filter agents that possess ALL the specified capabilities."),
			active_within_seconds: z
				.number()
				.optional()
				.describe(
					"Filter agents whose last heartbeat was within this many seconds."
				),
		},
		async ({ model_type, role, group, statuses, capabilities, active_within_seconds }) => { // Added role, group
			// Use imported getAllAgents with all filter options
            // TODO: Update getAllAgents in dbUtils to accept role and group
			const agents = await getAllAgents(
				model_type,
				statuses,
				capabilities,
				active_within_seconds
                // role, // Pass role when dbUtils is updated
                // group // Pass group when dbUtils is updated
			);

			return {
				content: [{ type: "text", text: JSON.stringify(agents, null, 2) }],
				data: {
					count: agents.length,
					agents: agents,
				},
			};
		}
	);

	// Tool for an agent to check its inbox for received messages.
	server.tool(
		"check_inbox",
		{
			agent_id: z.string().describe("Your unique Agent ID."),
			mark_as_read: z
				.boolean()
				.optional()
				.default(false)
				.describe(
					"If true, messages returned will be marked as read (removed from unread list)."
				),
		},
		async ({ agent_id, mark_as_read }) => {
			const db = await readDb();

			// Find messages addressed to this agent
			const inboxMessages = db.messages.filter((msg) => {
				const isRecipient = msg.recipient_id === agent_id;
				const isInRecipients =
					Array.isArray(msg.recipient_ids) &&
					msg.recipient_ids.includes(agent_id);
				return isRecipient || isInRecipients;
			});

			const unreadIds = new Set(db.unread[agent_id] || []);
			const messagesWithStatus = inboxMessages.map((msg) => ({
				...msg,
				source: msg.sender_id, // Add source field
				is_unread: unreadIds.has(msg.id),
			}));

			// Sort messages by timestamp, newest first
			messagesWithStatus.sort(
				(a, b) =>
					new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
			);

			const messageIdsToMarkRead = messagesWithStatus.map((msg) => msg.id);

			if (mark_as_read && messageIdsToMarkRead.length > 0) {
				if (db.unread[agent_id]) {
					db.unread[agent_id] = db.unread[agent_id].filter(
						(id) => !messageIdsToMarkRead.includes(id)
					);
					await writeDb(db);
					console.log(
						`Marked ${messageIdsToMarkRead.length} messages as read for agent ${agent_id}.`
					);
				}
			}

			return {
				content: [
					{
						type: "text",
						text: `Found ${messagesWithStatus.length} messages for agent ${agent_id}. ${
							unreadIds.size
						} unread. ${
							mark_as_read ? "Marked returned messages as read." : ""
						}`,
					},
				],
				data: {
					messages: messagesWithStatus,
					unread_count_before_read: unreadIds.size,
					marked_as_read: mark_as_read ? messageIdsToMarkRead.length : 0,
				},
			};
		}
	);

    // Tool for an agent to retrieve its own registration info and current task.
	server.tool(
		"get_self_info",
		{
			agent_id: z.string().describe("Your unique Agent ID."),
            // Add optional parameters here later if needed (e.g., include_system_prompt)
		},
		async ({ agent_id }) => {
			const agent = await getAgent(agent_id); // Use existing function
			if (!agent) {
				throw new Error(`Agent ${agent_id} not found. Perhaps it needs to register?`);
			}
            // Return relevant info - can be expanded later
            const selfInfo = {
                id: agent.id,
                name: agent.name,
                role: agent.role,
                model_type: agent.model_type,
                model_version: agent.model_version,
                capabilities: agent.capabilities,
                status: agent.status,
                current_task: agent.current_task,
                current_plan_summary: agent.current_plan_summary,
                group: agent.group,
                registered_at: agent.registered_at,
                last_heartbeat: agent.last_heartbeat
            };
			return {
				content: [{ type: "text", text: `Retrieved self info for agent ${agent_id}.` }],
				data: selfInfo,
			};
		}
	);
}
