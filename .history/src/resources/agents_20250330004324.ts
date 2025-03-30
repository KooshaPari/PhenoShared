import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from 'zod';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const dbPath = path.resolve(path.dirname(__filename), '../../db.json'); // Assumes db.json is at the root

// --- Interfaces ---
interface AgentInfo {
  id: string;
  name: string;
  role: string;
  model_type: string;
  model_version: string;
  capabilities: string[];
  status: "online" | "offline" | "busy" | "idle"; // Added 'idle'
  current_task: string | null;
  registered_at: string;
  last_heartbeat: string;
}

interface Message { // Keep for reference if communication tools are in the same file later
  id: string;
  sender_id: string;
  recipient_id?: string;
  recipient_ids?: string[];
  content: string;
  thread_id?: string;
  urgent: boolean;
  timestamp: string;
}

interface Thread { // Keep for reference
  id: string;
  title: string;
  participants: string[];
  created_at: string;
}

interface DbData {
  messages: Message[];
  threads: { [key: string]: Thread };
  unread: { [agentId: string]: string[] };
  registered_agents: { [agentId: string]: AgentInfo }; // New section for registered agents
}

// --- Database Helpers ---
async function readDb(): Promise<DbData> {
  try {
    const data = await fs.readFile(dbPath, 'utf-8');
    const parsedData = JSON.parse(data);
    // Ensure default structure if parts are missing
    return {
        messages: parsedData.messages || [],
        threads: parsedData.threads || {},
        unread: parsedData.unread || {},
        registered_agents: parsedData.registered_agents || {}
    };
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      console.warn(`Database file not found at ${dbPath}. Creating a new one.`);
      const defaultData: DbData = { messages: [], threads: {}, unread: {}, registered_agents: {} };
      await writeDb(defaultData);
      return defaultData;
    }
    console.error("Error reading DB:", error);
    // Return default structure on other read errors
    return { messages: [], threads: {}, unread: {}, registered_agents: {} };
  }
}

async function writeDb(data: DbData): Promise<void> {
  try {
    await fs.writeFile(dbPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error("Error writing DB:", error);
  }
}

// --- Agent Management Functions ---

async function registerAgent(agentData: Omit<AgentInfo, 'registered_at' | 'last_heartbeat' | 'status' | 'current_task'>): Promise<AgentInfo> {
    const db = await readDb();
    const now = new Date().toISOString();

    if (db.registered_agents[agentData.id]) {
        // Agent already exists, update its details and reset status
        console.log(`Agent ${agentData.id} already registered. Updating details and status.`);
        db.registered_agents[agentData.id] = {
            ...db.registered_agents[agentData.id], // Keep existing registration time
            ...agentData, // Update other details
            status: "online", // Set status to online on re-registration/update
            current_task: null,
            last_heartbeat: now,
        };
    } else {
        // New registration
        db.registered_agents[agentData.id] = {
            ...agentData,
            status: "online",
            current_task: null,
            registered_at: now,
            last_heartbeat: now,
        };
    }

    await writeDb(db);
    console.log(`Agent ${agentData.id} registered/updated successfully.`);
    return db.registered_agents[agentData.id];
}

async function deregisterAgent(agentId: string): Promise<boolean> {
    const db = await readDb();
    if (db.registered_agents[agentId]) {
        delete db.registered_agents[agentId];
        // Optionally clean up unread messages, threads etc.
        await writeDb(db);
        console.log(`Agent ${agentId} deregistered.`);
        return true;
    }
    console.log(`Agent ${agentId} not found for deregistration.`);
    return false; // Agent not found
}

async function updateAgentStatus(agentId: string, status: AgentInfo['status'], currentTask?: string | null): Promise<boolean> {
    const db = await readDb();
    if (db.registered_agents[agentId]) {
        db.registered_agents[agentId].status = status;
        db.registered_agents[agentId].current_task = currentTask === undefined ? db.registered_agents[agentId].current_task : currentTask; // Update task only if provided
        db.registered_agents[agentId].last_heartbeat = new Date().toISOString();
        await writeDb(db);
        console.log(`Agent ${agentId} status updated to ${status} ${currentTask ? `(Task: ${currentTask})` : ''}`);
        return true;
    }
    console.log(`Agent ${agentId} not found for status update.`);
    return false; // Agent not found
}

async function getAgent(agentId: string): Promise<AgentInfo | undefined> {
    const db = await readDb();
    return db.registered_agents[agentId];
}

async function getAllAgents(
    modelType?: string,
	status?: string,
	capability?: string
): Promise<AgentInfo[]> {
    const db = await readDb();
    const allAgents = Object.values(db.registered_agents);

    // Filter agents based on query parameters
	return allAgents.filter((agent) => {
		if (modelType && agent.model_type !== modelType) return false;
		if (status && agent.status !== status) return false;
		if (capability && !agent.capabilities.includes(capability)) return false;
		return true;
	});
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
          const success = await updateAgentStatus(agent_id, status, current_task);
           if (!success) {
              throw new Error(`Agent ${agent_id} not found.`);
          }
          return {
              content: [{ type: 'text', text: `Status reported for agent ${agent_id}.` }],
              data: { agent_id, status, current_task, timestamp: new Date().toISOString() }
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

  // Note: Communication channel/thread resources are removed from this file
  // They should reside in communication.ts or a dedicated channel management file.
}
