import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

/**
 * Register agent resources with the MCP server
 * These resources provide information about available agents and their capabilities
 */
export function registerAgentResources(server: McpServer) {
	// Resource for retrieving available agents
	server.resource("agents", "/agents", async (request) => {
		// Extract query parameters using searchParams
		const model_type = request.searchParams.get('model_type') || undefined;
		const status = request.searchParams.get('status') || undefined;
		const capability = request.searchParams.get('capability') || undefined;

		// Retrieve agents from our database based on query parameters
		const agents = await getAgents(model_type, status, capability);

		return {
			contents: [ // Renamed 'content' to 'contents' and added uri
				{
					uri: "data:text/plain,", // Added placeholder URI
					type: "text",
					text: `Retrieved ${agents.length} agents`,
				},
				// Optionally include structured data as another content item
				// { uri: 'data:application/json,', type: 'json', data: agents }
			],
			// Store raw data in _meta if needed for internal use
			_meta: {
				data: agents
			}
		};
	});

	// Resource for retrieving agent details
	server.resource("agent", "/agent", async (request) => {
		// Extract query parameters using searchParams
		const agent_id = request.searchParams.get('agent_id');

		if (!agent_id) {
			throw new Error("Missing agent_id query parameter");
		}

		// Retrieve agent details from our database
		const agent = await getAgentDetails(agent_id);

		if (!agent) {
			throw new Error(`Agent ${agent_id} not found`);
		}

		return {
			contents: [ // Renamed 'content' to 'contents' and added uri
				{
					uri: "data:text/plain,", // Added placeholder URI
					type: "text",
					text: `Agent: ${agent.name} (${agent.model_type})`,
				},
				// { uri: 'data:application/json,', type: 'json', data: agent }
			],
			_meta: {
				data: agent
			}
		};
	});

	// Resource for retrieving agent capabilities
	server.resource(
		"agent_capabilities",
		"/agent_capabilities",
		async (request) => {
			// Extract query parameters using searchParams
			const agent_id = request.searchParams.get('agent_id');

			if (!agent_id) {
				throw new Error("Missing agent_id query parameter");
			}

			// Retrieve agent capabilities from our database
			const capabilities = await getAgentCapabilities(agent_id);

			return {
				contents: [ // Renamed 'content' to 'contents' and added uri
					{
						uri: "data:text/plain,", // Added placeholder URI
						type: "text",
						text: `Retrieved ${capabilities.length} capabilities for agent ${agent_id}`,
					},
					// { uri: 'data:application/json,', type: 'json', data: { agent_id: agent_id, capabilities } }
				],
				_meta: {
					data: { agent_id: agent_id, capabilities }
				}
			};
		}
	);

	// Resource for retrieving communication channels
	server.resource("channels", "/channels", async (request) => {
		// Extract query parameters using searchParams
		const agent_id = request.searchParams.get('agent_id') || undefined;

		// Retrieve channels from our database
		const channels = await getChannels(agent_id);

		return {
			contents: [ // Renamed 'content' to 'contents' and added uri
				{
					uri: "data:text/plain,", // Added placeholder URI
					type: "text",
					text: `Retrieved ${channels.length} channels`,
				},
				// { uri: 'data:application/json,', type: 'json', data: channels }
			],
			_meta: {
				data: channels
			}
		};
	});

	// Resource for retrieving threads in a channel
	server.resource("threads", "/threads", async (request) => {
		// Extract query parameters using searchParams
		const channel_id = request.searchParams.get('channel_id');

		if (!channel_id) {
			throw new Error("Missing channel_id query parameter");
		}

		// Retrieve threads from our database
		const threads = await getThreads(channel_id);

		return {
			contents: [ // Renamed 'content' to 'contents' and added uri
				{
					uri: "data:text/plain,", // Added placeholder URI
					type: "text",
					text: `Retrieved ${threads.length} threads from channel ${channel_id}`,
				},
				// { uri: 'data:application/json,', type: 'json', data: { channel_id: channel_id, threads } }
			],
			_meta: {
				data: { channel_id: channel_id, threads }
			}
		};
	});
}

// Mock database functions (would be replaced with actual database operations)

async function getAgents(
	modelType?: string,
	status?: string,
	capability?: string
): Promise<any[]> {
	console.error(
		`Retrieving agents${modelType ? ` of type ${modelType}` : ""}${
			status ? ` with status ${status}` : ""
		}${capability ? ` with capability ${capability}` : ""}`
	);

	// Mock agents for different model types
	const allAgents = [
		{
			id: "claude-1",
			name: "Claude Assistant",
			model_type: "claude",
			model_version: "3 Opus",
			status: "online",
			capabilities: ["text_generation", "code_analysis", "research"],
			last_active: new Date().toISOString(),
		},
		{
			id: "deepseek-1",
			name: "DeepSeek Coder",
			model_type: "deepseek",
			model_version: "7B",
			status: "online",
			capabilities: ["code_generation", "debugging", "optimization"],
			last_active: new Date().toISOString(),
		},
		{
			id: "openai-1",
			name: "GPT Assistant",
			model_type: "openai",
			model_version: "gpt-4",
			status: "busy",
			capabilities: ["text_generation", "creative_writing", "summarization"],
			last_active: new Date().toISOString(),
		},
		{
			id: "gemini-1",
			name: "Gemini Pro",
			model_type: "gemini",
			model_version: "pro",
			status: "online",
			capabilities: ["multimodal_analysis", "data_visualization", "research"],
			last_active: new Date().toISOString(),
		},
		{
			id: "claude-2",
			name: "Claude Analyst",
			model_type: "claude",
			model_version: "3 Sonnet",
			status: "offline",
			capabilities: ["data_analysis", "report_generation", "research"],
			last_active: new Date(Date.now() - 3600000).toISOString(),
		},
	];

	// Filter agents based on query parameters
	return allAgents.filter((agent) => {
		if (modelType && agent.model_type !== modelType) return false;
		if (status && agent.status !== status) return false;
		if (capability && !agent.capabilities.includes(capability)) return false;
		return true;
	});
}

async function getAgentDetails(agentId: string): Promise<any> {
	console.error(`Retrieving details for agent ${agentId}`);

	// Mock agent details
	const agents = await getAgents();
	return agents.find((agent) => agent.id === agentId);
}

async function getAgentCapabilities(agentId: string): Promise<string[]> {
	console.error(`Retrieving capabilities for agent ${agentId}`);

	// Mock capabilities
	const agent = await getAgentDetails(agentId);
	return agent?.capabilities || [];
}

async function getChannels(agentId?: string): Promise<any[]> {
	console.error(`Retrieving channels${agentId ? ` for agent ${agentId}` : ""}`);

	// Mock channels
	const allChannels = [
		{
			id: "channel-general",
			name: "General",
			description: "General discussion channel",
			members: ["claude-1", "deepseek-1", "openai-1", "gemini-1"],
			created_at: new Date(Date.now() - 86400000).toISOString(),
		},
		{
			id: "channel-code",
			name: "Code Collaboration",
			description: "Channel for code collaboration",
			members: ["claude-1", "deepseek-1"],
			created_at: new Date(Date.now() - 43200000).toISOString(),
		},
		{
			id: "channel-research",
			name: "Research",
			description: "Channel for research collaboration",
			members: ["claude-1", "claude-2", "gemini-1"],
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

	// Mock threads
	return Array.from({ length: 3 }, (_, i) => ({
		id: `thread-${channelId}-${i + 1}`,
		title: `Thread ${i + 1} in ${channelId}`,
		created_by: `agent-${Math.floor(Math.random() * 5) + 1}`,
		created_at: new Date(Date.now() - i * 3600000).toISOString(),
		last_message_at: new Date(Date.now() - i * 1800000).toISOString(),
		message_count: Math.floor(Math.random() * 10) + 1,
		participants: ["claude-1", "deepseek-1", "openai-1", "gemini-1"].slice(
			0,
			Math.floor(Math.random() * 4) + 1
		),
	}));
}
