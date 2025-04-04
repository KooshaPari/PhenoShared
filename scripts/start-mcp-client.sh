#!/bin/bash

# Start an MCP agent in client mode, connecting to the central server
# This script starts an MCP agent that connects to the central WebSocket server

# Default values
SERVER_URL="ws://localhost:8080"
AUTO_IDENTIFY=true
AGENT_ID=""
AGENT_TYPE=""

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --server=*)
      SERVER_URL="${1#*=}"
      shift
      ;;
    --agent-id=*)
      AGENT_ID="${1#*=}"
      shift
      ;;
    --agent-type=*)
      AGENT_TYPE="${1#*=}"
      shift
      ;;
    --auto-identify=*)
      AUTO_IDENTIFY="${1#*=}"
      shift
      ;;
    *)
      echo "Unknown option: $1"
      echo "Usage: $0 [--server=URL] [--agent-id=ID] [--agent-type=TYPE] [--auto-identify=true|false]"
      exit 1
      ;;
  esac
done

# Set environment variables if provided
if [ -n "$AGENT_ID" ]; then
  export AGENT_ID="$AGENT_ID"
fi

if [ -n "$AGENT_TYPE" ]; then
  export AGENT_TYPE="$AGENT_TYPE"
fi

echo "Starting MCP agent in client mode..."
echo "Server URL: $SERVER_URL"
echo "Auto-identify: $AUTO_IDENTIFY"
if [ -n "$AGENT_ID" ]; then
  echo "Agent ID: $AGENT_ID"
fi
if [ -n "$AGENT_TYPE" ]; then
  echo "Agent Type: $AGENT_TYPE"
fi

# Start the MCP agent in client mode
node dist/index.js --mode=client --ws-server=$SERVER_URL --auto-identify=$AUTO_IDENTIFY
