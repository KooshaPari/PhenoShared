import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

/**
 * Register agent resources with the MCP server
 * These resources provide information about available agents and their capabilities
 */
export function registerAgentResources(server: McpServer) {
  // Resource for retrieving available agents
  // Provides a list of known agents, filterable by type, status, or capability.
  // Useful for discovering potential collaborators.
  // TODO: Implement a more robust discovery mechanism (e.g., registration service)
  server.resource("agents", "/agents", async (request) => {
    // Extract query parameters using searchParams
    const model_type = request.searchParams?.get("model_type") || undefined;
    const status = request.searchParams?.get("status") || undefined;
    const capability = request.searchParams?.get("capability") || undefined;

    // Retrieve agents from our database based on query parameters
    const agents = await getAgents(model_type, status, capability);

    return {
      contents: [
        {
          // Provide structured data directly in contents
          text: JSON.stringify(agents, null, 2),
          uri: "data://agents-list",
          mimeType: "application/json",
        },
      ],
      _meta: {
        // Metadata can still hold supplementary info if needed
        query_params: { model_type, status, capability },
        count: agents.length,
      },
    };
  });

  // Resource for retrieving details about a specific agent by its ID.
  // Provides information like name, model type, version, status, and capabilities.
  server.resource("agent", "/agent", async (request) => {
    // Extract query parameters
    const agent_id = request.searchParams?.get("agent_id");

    // Retrieve agent details from our database
    const agent = await getAgentDetails(agent_id || "");

    if (!agent) {
      throw new Error(`Agent ${agent_id} not found`);
    }

    return {
      contents: [
        {
          // Provide structured data directly
          text: JSON.stringify(agent, null, 2),
          uri: `data://agent/${agent_id}`,
          mimeType: "application/json",
        },
      ],
      _meta: {
        // Keep minimal metadata if the main data is in contents
        retrieved_at: new Date().toISOString(),
      },
    };
  });

  // Resource for retrieving the specific capabilities of a known agent by its ID.
  server.resource(
    "agent_capabilities",
    "/agent_capabilities",
    async (request) => {
      // Extract query parameters
      const agent_id = request.searchParams?.get("agent_id");

      // Retrieve agent capabilities from our database
      const capabilities = await getAgentCapabilities(agent_id || "");

      return {
        contents: [
          {
            // Provide structured data directly
            text: JSON.stringify({ agent_id, capabilities }, null, 2),
            uri: `data://agent/${agent_id}/capabilities`,
            mimeType: "application/json",
          },
        ],
        _meta: {
          count: capabilities.length,
        },
      };
    }
  );

  // Resource for retrieving communication channels (threads/groups) an agent is part of.
  server.resource("channels", "/channels", async (request) => {
    // Extract query parameters
    const agent_id = request.searchParams?.get("agent_id");

    // Retrieve channels from our database
    // Use nullish coalescing to convert null to undefined for getChannels
    const channels = await getChannels(agent_id ?? undefined);
    return {
      contents: [
        {
          // Provide structured data directly
          text: JSON.stringify(channels, null, 2),
          uri: `data://channels${agent_id ? `?agent=${agent_id}` : ""}`,
          mimeType: "application/json",
        },
      ],
      _meta: {
        count: channels.length,
      },
    };
  });

  // Resource for retrieving threads within a specific communication channel.
  server.resource("threads", "/threads", async (request) => {
    // Extract query parameters
    const channel_id = request.searchParams?.get("channel_id");

    // Retrieve threads from our database
    const threads = await getThreads(channel_id || "");

    return {
      contents: [
        {
          // Provide structured data directly
          text: JSON.stringify(threads, null, 2),
          uri: `data://channel/${channel_id}/threads`,
          mimeType: "application/json",
        },
      ],
      _meta: {
        channel_id: channel_id,
        count: threads.length,
      },
    };
  });
}

// --- Mock Database Functions ---
// (These would interact with a real database or state management system)

// Define a more structured Agent type
interface Agent {
  id: string; // Unique, stable identifier (e.g., agent-claude-opus-1)
  name: string; // Human-readable name
  role: string; // Role within the team (e.g., 'Lead SWE', 'SWE', 'QA')
  model_type: string; // Underlying model provider (e.g., 'claude', 'gemini')
  model_version: string; // Specific model version (e.g., '3 Opus', 'pro')
  status: "online" | "offline" | "busy"; // Current status
  capabilities: string[]; // List of skills/functions
  last_active: string; // ISO timestamp
}

// Mock agent data with improved structure
const mockAgents: Agent[] = [
  {
    id: "agent-cline-lead-1", // More descriptive ID
    name: "Cline",
    role: "Lead SWE", // Added role
    model_type: "claude", // Assuming Cline is Claude-based
    model_version: "3 Opus",
    status: "online",
    capabilities: [
      "project_management",
      "code_review",
      "system_design",
      "task_decomposition",
      "multi_agent_coordination",
      "typescript",
      "react",
    ],
    last_active: new Date().toISOString(),
  },
  {
    id: "agent-roogemini-swe-1", // More descriptive ID
    name: "RooGemini",
    role: "SWE", // Added role
    model_type: "gemini", // Assuming RooGemini is Gemini-based
    model_version: "pro",
    status: "online",
    capabilities: [
      "code_generation",
      "debugging",
      "dart", // Specific language capability
      "flutter", // Specific framework capability
      "testing",
      "documentation",
    ],
    last_active: new Date().toISOString(),
  },
  {
    id: "agent-deepseek-coder-1",
    name: "DeepSeek Coder",
    role: "Specialist SWE (Code Gen)",
    model_type: "deepseek",
    model_version: "7B",
    status: "online",
    capabilities: ["code_generation", "debugging", "optimization", "python"],
    last_active: new Date().toISOString(),
  },
  {
    id: "agent-gpt-writer-1",
    name: "GPT Writer",
    role: "Technical Writer",
    model_type: "openai",
    model_version: "gpt-4",
    status: "busy",
    capabilities: ["text_generation", "creative_writing", "summarization", "documentation"],
    last_active: new Date().toISOString(),
  },
  {
    id: "agent-claude-analyst-1",
    name: "Claude Analyst",
    role: "Data Analyst",
    model_type: "claude",
    model_version: "3 Sonnet",
    status: "offline",
    capabilities: ["data_analysis", "report_generation", "research", "sql"],
    last_active: new Date(Date.now() - 3600000).toISOString(),
  },
];

async function getAgents(
  modelType?: string,
  status?: string,
  capability?: string
): Promise<Agent[]> {
  console.error(
    `Retrieving agents${modelType ? ` of type ${modelType}` : ""}${
      status ? ` with status ${status}` : ""
    }${capability ? ` with capability ${capability}` : ""}`
  );

  // Filter agents based on query parameters
  return mockAgents.filter((agent) => {
    if (modelType && agent.model_type !== modelType) return false;
    if (status && agent.status !== status) return false;
    if (capability && !agent.capabilities.includes(capability)) return false;
    return true;
  });
}

async function getAgentDetails(agentId: string): Promise<Agent | undefined> {
  console.error(`Retrieving details for agent ${agentId}`);
  return mockAgents.find((agent) => agent.id === agentId);
}

async function getAgentCapabilities(agentId: string): Promise<string[]> {
  console.error(`Retrieving capabilities for agent ${agentId}`);
  const agent = await getAgentDetails(agentId);
  return agent?.capabilities || [];
}

async function getChannels(agentId?: string): Promise<any[]> {
  console.error(`Retrieving channels${agentId ? ` for agent ${agentId}` : ""}`);

  // Mock channels using updated agent IDs
  const allChannels = [
    {
      id: "channel-general",
      name: "General",
      description: "General discussion channel",
      members: [
        "agent-cline-lead-1",
        "agent-roogemini-swe-1",
        "agent-deepseek-coder-1",
        "agent-gpt-writer-1",
      ],
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: "channel-code",
      name: "Code Collaboration",
      description: "Channel for code collaboration",
      members: ["agent-cline-lead-1", "agent-roogemini-swe-1", "agent-deepseek-coder-1"],
      created_at: new Date(Date.now() - 43200000).toISOString(),
    },
    {
      id: "channel-docs",
      name: "Documentation",
      description: "Channel for documentation and writing",
      members: ["agent-cline-lead-1", "agent-gpt-writer-1", "agent-claude-analyst-1"],
      created_at: new Date(Date.now() - 21600000).toISOString(),
    },
  ];

  // Filter channels based on agent ID
  if (agentId) {
    return allChannels.filter((channel) => channel.members.includes(agentId));
  }

  return allChannels;
}

async function getThreads(channelId: string): Promise<any[]> {
  console.error(`Retrieving threads for channel ${channelId}`);

  // Mock threads using updated agent IDs
  const potentialParticipants = [
    "agent-cline-lead-1",
    "agent-roogemini-swe-1",
    "agent-deepseek-coder-1",
    "agent-gpt-writer-1",
    "agent-claude-analyst-1",
  ];

  return Array.from({ length: 3 }, (_, i) => ({
    id: `thread-${channelId}-${i + 1}`,
    title: `Thread ${i + 1} in ${channelId}`,
    created_by: potentialParticipants[Math.floor(Math.random() * potentialParticipants.length)],
    created_at: new Date(Date.now() - i * 3600000).toISOString(),
    last_message_at: new Date(Date.now() - i * 1800000).toISOString(),
    message_count: Math.floor(Math.random() * 10) + 1,
    participants: potentialParticipants.slice(
      0,
      Math.floor(Math.random() * potentialParticipants.length) + 1
    ),
  }));
}
