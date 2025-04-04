# Model Context Protocol (MCP) Implementation

This project implements the official Model Context Protocol (MCP) standard for cross-agent communication between various AI models including Claude, DeepSeek, OpenAI, and Gemini instances.

## Overview

The Model Context Protocol (MCP) is a standardized communication protocol designed to facilitate interactions between Large Language Model (LLM) applications and external services. This implementation focuses on enabling different AI models to communicate and collaborate effectively for better teamwork and problem solving.

## Features

- **Cross-Agent Communication**: Send and receive messages between different AI models
- **Multi-Model Collaboration**: Tools for task decomposition, assignment, and result merging
- **Model-Agnostic Design**: Support for Claude, DeepSeek, OpenAI, and Gemini models
- **Multiple Transport Mechanisms**: Support for both stdio and SSE transports
- **Collaboration Tools**: Task decomposition, subtask assignment, and result merging
- **Collaboration Prompts**: Structured prompts for effective multi-model collaboration
- **Agent Resources**: Information about available agents and their capabilities
- **Thread Notifications**: Automatic notifications for thread participants
- **Critical Communication**: Blocking thread communication with mandatory responses

## Project Structure

- `src/`: Source code for the MCP server
  - `index.ts`: Main server entry point
  - `tools/`: Tool implementations
    - `communication.ts`: Tools for agent-to-agent communication
    - `collaboration.ts`: Tools for multi-model collaboration
  - `resources/`: Resource implementations
    - `agents.ts`: Resources for agent information
  - `prompts/`: Prompt implementations
    - `collaboration.ts`: Prompts for multi-model collaboration
- `examples/`: Example client implementations
  - `claude-desktop-client.js`: Client for Claude Desktop
  - `roocode-cli-client.js`: Client for command-line instances
- `docs/`: Documentation
- `tests/`: Test files

## Installation

### Prerequisites

- Node.js 18 or later
- npm

### Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the project:
   ```bash
   npm run build
   ```

## Usage

### Hub-and-Spoke Architecture

This implementation supports a hub-and-spoke architecture for WebSocket communication:

1. **Central Server Mode**: Run a single WebSocket server that all agents connect to
2. **Client Mode**: Connect to the central server as a client
3. **Standalone Mode**: Run a self-contained server with its own WebSocket server (legacy mode)

For detailed information about the hub-and-spoke model, see [Hub-and-Spoke Model Documentation](docs/hub-spoke-model.md).

### Hub-and-Spoke Architecture

This implementation supports a hub-and-spoke architecture for WebSocket communication:

1. **Central Server Mode**: Run a single WebSocket server that all agents connect to
2. **Client Mode**: Connect to the central server as a client
3. **Standalone Mode**: Run a self-contained server with its own WebSocket server (legacy mode)

### Starting the Central Server

To start the central WebSocket server that all agents will connect to:

```bash
npm run start:server
# or with a custom port
npm run start:server -- --port=8080
```

You can also use the provided shell script:

```bash
./start-central-server.sh --port=8080
```

### Starting an Agent in Client Mode

To start an agent that connects to the central server:

```bash
npm run start:client
# or with a custom server URL
npm run start:client -- --ws-server=ws://localhost:8080
```

### Automatic Agent Identification

The system can automatically identify the agent type and generate a unique ID based on the environment:

```bash
npm run start:client -- --auto-identify=true
```

The auto-identification process:

1. Checks environment variables (CLAUDE_VERSION, ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY)
2. Examines the parent process name (VS Code, Chrome, etc.)
3. Generates a unique ID based on the detected type, hostname, and timestamp

This allows agents to connect to the central server without manual configuration.

### Starting in Standalone Mode (Legacy)

To start the server in standalone mode (with its own WebSocket server):

```bash
npm run start:standalone
# or with a custom port
npm run start:standalone -- --ws-port=8080
```

### Starting with stdio Transport (for command-line integration)

```bash
npm start
```

### Starting with SSE Transport (for web-based integration)

```bash
npm start sse
```

### Using the Claude Desktop Client

```bash
node examples/claude-desktop-client.js [client-id] [stdio|sse] [server-path] [server-url]
```

### Using the Roocode CLI Client

```bash
node examples/roocode-cli-client.js [client-id] [stdio|sse] [server-path] [server-url]
```

## Client Commands

Both clients support a variety of commands for cross-agent communication:

- `send <recipient> <message>`: Send a message to another agent
- `get-messages [thread-id]`: Get messages, optionally filtered by thread
- `create-thread <title> <participant1,participant2,...>`: Create a new thread
- `create-critical-thread <title> <participants> <message> [wait_for_responses] [timeout_ms]`: Create a thread with mandatory responses
- `agents [model-type]`: List available agents, optionally filtered by model type
- `channels`: List available channels
  - `collaborate <title> <description> <participant1,participant2,...>`: Create a collaboration session

### Agent Status Management

Agents can manage and report their operational status using the following tools:

- **`register_agent`**: Registers an agent with the server, setting its initial status to `available`. Also used to update agent details.
- **`set_agent_status`**: Allows an agent to explicitly set its status to `available`, `working`, `idle`, `offline`, or `error`. Can include an `error_info` message if the status is `error`.
- **`report_status`**: Allows an agent to report its status along with details like the current task, plan summary, progress metric (if `working`), or error information (if `error`). This implicitly updates the agent's status and last heartbeat.
- **`get_agent_status`**: Retrieves the current status and other details (task, plan, etc.) of a specific agent.
- **`find_agents`**: Searches for agents based on criteria including their current status (using the new enum values), capabilities, role, group, and recent activity.
- **`deregister_agent`**: Removes an agent from the system.

The agent status is also reflected in the `/agents` resource and the Agent Dashboard web interface.

## Extending the Implementation

### Thread Notifications

The system implements automatic notification for various thread operations:

- When a thread is created, all participants receive notifications
- When an agent joins a thread, they receive a confirmation message
- When an agent is added to a thread, they receive a notification
- Critical threads send urgent notifications to all participants

For more details, see the [Thread Notifications Documentation](./Documentation/thread_notifications.md).

### Adding New Tools

To add a new tool, create a new function in an appropriate file in the `tools/` directory and register it with the server:

```typescript
server.tool(
	"tool_name",
	{
		param1: z.string().describe("Parameter description"),
		param2: z.number().describe("Parameter description"),
	},
	async ({ param1, param2 }) => {
		// Tool implementation
		return {
			content: [{ type: "text", text: "Result text" }],
			data: {
				/* Result data */
			},
		};
	}
);
```

### Adding New Resources

To add a new resource, create a new function in an appropriate file in the `resources/` directory and register it with the server:

```typescript
server.resource(
	"resource_name",
	{
		query: z.object({
			param1: z.string().describe("Parameter description"),
		}),
	},
	async (query) => {
		// Resource implementation
		return {
			content: [{ type: "text", text: "Resource text" }],
			data: {
				/* Resource data */
			},
		};
	}
);
```

### Adding New Prompts

To add a new prompt, create a new function in an appropriate file in the `prompts/` directory and register it with the server:

```typescript
server.prompt(
	"prompt_name",
	{
		title: "Prompt Title",
		description: "Prompt description",
		parameters: {
			param1: z.string().describe("Parameter description"),
		},
	},
	({ param1 }) => {
		// Prompt template
		return `Prompt text with ${param1}`;
	}
);
```

## License

This project is licensed under the ISC License.
