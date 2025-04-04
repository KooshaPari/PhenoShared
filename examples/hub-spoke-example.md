# Hub-and-Spoke Model Example

This example demonstrates how to set up and use the hub-and-spoke WebSocket architecture with automatic agent identification.

## Setup

1. First, start the central WebSocket server:

```bash
# Start the central server on port 8080
./scripts/start-central-server.sh --port=8080
```

2. Then, start multiple MCP agents in client mode:

### Claude Agent
```bash
# Start a Claude agent that connects to the central server
./scripts/start-mcp-client.sh --server=ws://localhost:8080 --agent-type=claude
```

### Gemini Agent
```bash
# Start a Gemini agent that connects to the central server
./scripts/start-mcp-client.sh --server=ws://localhost:8080 --agent-type=gemini
```

### GPT Agent
```bash
# Start a GPT agent that connects to the central server
./scripts/start-mcp-client.sh --server=ws://localhost:8080 --agent-type=gpt
```

## How It Works

1. The central server starts and listens for WebSocket connections on port 8080
2. Each agent connects to the central server as a client
3. Agents automatically identify themselves with unique IDs based on their type, hostname, and timestamp
4. The central server routes messages between agents
5. Heartbeats keep connections alive and detect disconnections
6. If an agent disconnects, it will automatically attempt to reconnect

## Benefits

- No port conflicts: Only one WebSocket server runs on a known port
- Simplified configuration: Agents just need to know the central server address
- Automatic identification: No need to manually configure agent IDs
- Improved reliability: Better reconnection handling and heartbeat mechanism
- Centralized management: Single point for monitoring and managing connections

## Monitoring

You can monitor the central server's console output to see:
- Connected clients
- Message routing
- Agent identification
- Heartbeats

## Configuration

You can customize the behavior with environment variables:

```bash
# Central server
export MCP_PORT=9000
export MCP_HEARTBEAT_INTERVAL=60  # seconds

# Agent clients
export MCP_MODE=client
export MCP_SERVER_URL=ws://localhost:9000
export MCP_AUTO_IDENTIFY=true
export AGENT_ID=custom_agent_id  # optional
export AGENT_TYPE=custom_type    # optional
```

For more details, see the [Hub-and-Spoke Model Documentation](../docs/hub-spoke-model.md).
