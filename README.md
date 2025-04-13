# Agent Dashboard

A comprehensive dashboard for managing AI agents, workflows, and the Jarvis assistant system.

## Features

- **Jarvis Chat Interface**: Interact with the Jarvis AI assistant directly within the UI
- **WebSocket Integration**: Real-time communication with the MCP server and Jarvis systems
- **Model Selection**: Choose between different LLM models (GPT-4o, Claude 3, etc.)
- **Server Connection Management**: Connect to different backend servers

## Getting Started

### Prerequisites

- Node.js 18+ and npm/pnpm
- Running MCP server (from the agslag codebase)
- Running Jarvis manager
- Running central router

### Installation

1. Clone the repository
2. Install dependencies

```bash
pnpm install
```

3. Run the development server

```bash
pnpm dev
```

## Connecting to Backend Services

The Agent Dashboard is designed to connect to the following backend components from the agslag codebase:

1. **MCP Server**: Main WebSocket and API server (default: http://localhost:8080)
2. **Jarvis Manager**: Manages Jarvis agent instances
3. **Central Router**: Routes messages between agents

### Configuration

You can configure the backend connections in the UI:

1. Click the server icon in the Jarvis interface
2. Enter the MCP server URL (default: http://localhost:8080)
3. Click Connect

All settings are persisted in localStorage.

## Starting Backend Services

Before using the Agent Dashboard, you need to start the backend services. Navigate to the agslag directory and run the following commands:

```bash
# Start MCP Server
cd mcp-server
npm run start

# Start Jarvis Manager
cd ../jarvis-manager
npm run start

# Start Central Router
cd ../central-router
npm run start
```

Alternatively, use the included batch/PowerShell scripts:

```bash
# Windows
.\start-mcp-and-jarvis.bat

# PowerShell
.\start-mcp-and-jarvis.ps1
```

## Troubleshooting

If you encounter connection issues:

1. Ensure all backend services are running
2. Check that the correct WebSocket URL is configured
3. Verify the MCP server is listening on the expected port
4. Check network permissions and firewall settings

## Contributing

Contributions welcome! Please feel free to submit a Pull Request.
