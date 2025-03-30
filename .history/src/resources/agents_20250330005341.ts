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
    const status = request.searchParams?.get("status") || undefined;
    const capability = request.searchParams?.get("capability") || undefined;

    // Use imported getAllAgents
    const agents = await getAllAgents(model_type, status, capability);

    return {
      contents: [
        {
          text: JSON.stringify(agents, null, 2),
          uri: "data://agents-list",
          mimeType: "application/json",
        },
      ],
      _meta: {
        query_params: { model_type, status, capability },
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

  // Tool for an agent to register itself with the system
  server.tool(
      'register_agent',
      {
          id: z.string().describe("Unique Agent ID (e.g., 'agent-claude-opus-1')"),
          name: z.string().describe("Human-readable name (e.g., 'Cline')"),
          role: z.string().describe("Agent's role (e.g., 'Lead SWE', 'QA')"),
          model_type: z.string().describe("Underlying model provider (e.g., 'claude')"),
          model_version: z.string().describe("Specific model version (e.g., '3 Opus')"),
          capabilities: z.array(z.string()).describe("List of agent's skills/capabilities")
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

  // Tool for an agent to deregister itself
  server.tool(
      'deregister_agent',
      {
          agent_id: z.string().describe("ID of the agent to deregister")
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

  // Tool for an agent to report its current status and task
  server.tool(
      'report_status',
      {
          agent_id: z.string().describe("ID of the agent reporting status"),
          status: z.enum(["online", "offline", "busy", "idle"]).describe("Current status"),
          current_task: z.string().nullable().optional().describe("Description of the current task, or null if idle/offline")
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

   // Tool to get the status of a specific agent
  server.tool(
      'get_agent_status',
      {
          agent_id: z.string().describe("ID of the agent whose status is requested")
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
