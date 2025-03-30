import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from 'zod';
import { promises as fs } from 'fs'; // Keep fs for initial DB creation if needed
import path from 'path';
import { fileURLToPath } from 'url';
// Import functions from dbUtils
import {
    readDb,
    writeDb,
    getAgent,
    getAllAgents,
    updateAgentStatus,
    AgentInfo,
    DbData
} from '../dbUtils.js';

// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const dbPath = path.resolve(path.dirname(__filename), '../../db.json'); // Still needed for potential initial creation

// --- Agent Management Functions (Registration/Deregistration - kept here as they modify the core agent list) ---

async function registerAgent(agentData: Omit<AgentInfo, 'registered_at' | 'last_heartbeat' | 'status' | 'current_task'>): Promise<AgentInfo> {
    const db = await readDb(); // Use imported readDb
    const now = new Date().toISOString();

    if (db.registered_agents[agentData.id]) {
        console.log(`Agent ${agentData.id} already registered. Updating details and status.`);
        db.registered_agents[agentData.id] = {
            ...db.registered_agents[agentData.id],
            ...agentData,
            status: "online",
            current_task: null,
            last_heartbeat: now,
        };
    } else {
        db.registered_agents[agentData.id] = {
            ...agentData,
            status: "online",
            current_task: null,
            registered_at: now,
            last_heartbeat: now,
        };
    }

    await writeDb(db); // Use imported writeDb
    console.log(`Agent ${agentData.id} registered/updated successfully.`);
    return db.registered_agents[agentData.id];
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
    const statusParam = request.searchParams?.get("status") as AgentInfo['status'] | undefined; // Get status param
    const capabilityParam = request.searchParams?.get("capability");

    // Convert single params to arrays for filtering
    const statusesFilter = statusParam ? [statusParam] : undefined;
    const capabilitiesFilter = capabilityParam ? [capabilityParam] : undefined;

    // Use imported getAllAgents, passing the filter arrays
    const agents = await getAllAgents(model_type, statusesFilter, capabilitiesFilter);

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
        query_params: { model_type, status, capability: capabilityParam },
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
  // Should be called once initially and potentially again if capabilities or role change.
  // Makes the agent discoverable by others via the '/agents' resource and tools like 'request_assistance'.
  server.tool(
      'register_agent',
      {
          id: z.string().describe("Your unique, persistent Agent ID (e.g., 'agent-claude-opus-1'). Must be consistent across sessions."),
          name: z.string().describe("Your human-readable name (e.g., 'Cline')."),
          role: z.string().describe("Your designated role within the team (e.g., 'Lead SWE', 'QA', 'Researcher'). Determines primary responsibilities."),
          model_type: z.string().describe("The type of the underlying language model (e.g., 'claude', 'gpt', 'gemini')."),
          model_version: z.string().describe("The specific version of the language model (e.g., '3 Opus', '4 Turbo')."),
          capabilities: z.array(z.string()).describe("List of your specific skills, tools you can use, or knowledge domains (e.g., 'typescript', 'react', 'data_analysis', 'code_review', 'use_github_tool'). Used for task assignment and assistance requests.")
      },
      async (agentData) => {
          // Uses local registerAgent function which now uses imported db helpers
          const registeredAgent = await registerAgent(agentData);
          return {
              content: [{ type: 'text', text: `Agent ${registeredAgent.id} registered successfully.` }],
              data: registeredAgent
          };
      }
  );

  // Tool for an agent to remove itself from the system when shutting down or leaving a project.
  // This removes the agent from the discoverable list.
  server.tool(
      'deregister_agent',
      {
          agent_id: z.string().describe("Your unique Agent ID to deregister.")
      },
      async ({ agent_id }) => {
          // Uses local deregisterAgent function which now uses imported db helpers
          const success = await deregisterAgent(agent_id);
          if (!success) {
              throw new Error(`Agent ${agent_id} not found.`);
          }
          return {
              content: [{ type: 'text', text: `Agent ${agent_id} deregistered successfully.` }],
              data: { agent_id, status: 'deregistered' }
          };
      }
  );

  // Tool for an agent to proactively report its current operational status and what task it's working on.
  // Should be used frequently: when starting a task, finishing a task, becoming idle, going offline, or coming online.
  // Crucial for coordination and workload visibility.
  server.tool(
      'report_status',
      {
          agent_id: z.string().describe("Your unique Agent ID."),
          status: z.enum(["online", "offline", "busy", "idle"]).describe("Your current status: 'online' (available but not working), 'idle' (available, finished task), 'busy' (actively working), 'offline' (shutting down)."),
          current_task: z.string().nullable().optional().describe("Brief description of the task you are currently working on (if 'busy'), or null/empty if 'idle', 'online', or 'offline'.")
      },
      async ({ agent_id, status, current_task }) => {
          // Use imported updateAgentStatus
           const success = await updateAgentStatus(agent_id, status, current_task === undefined ? null : current_task); // Pass null explicitly if undefined
           if (!success) {
              throw new Error(`Agent ${agent_id} not found.`);
          }
          return {
              content: [{ type: 'text', text: `Status reported for agent ${agent_id}.` }],
              data: { agent_id, status, current_task: current_task === undefined ? null : current_task, timestamp: new Date().toISOString() }
          };
      }
  );

   // Tool to query the current status and task of another specific agent.
   // Useful for coordinators checking on progress or agents needing to know if a collaborator is available.
  server.tool(
      'get_agent_status',
      {
          agent_id: z.string().describe("The unique ID of the agent whose status you want to check.")
      },
      async ({ agent_id }) => {
          // Use imported getAgent
          const agent = await getAgent(agent_id);
          if (!agent) {
              throw new Error(`Agent ${agent_id} not found.`);
          }
          const statusInfo = {
              id: agent.id,
              status: agent.status,
              current_task: agent.current_task,
              last_heartbeat: agent.last_heartbeat
          };
          return {
              content: [{ type: 'text', text: JSON.stringify(statusInfo, null, 2) }],
              data: statusInfo
          };
      }
  );
}
