#!/bin/bash

# Start the MCP Central Server for the hub-and-spoke model
# This script starts the central WebSocket server that all MCP agents will connect to

# Default values
PORT=8080
HEARTBEAT=30

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --port=*)
      PORT="${1#*=}"
      shift
      ;;
    --heartbeat=*)
      HEARTBEAT="${1#*=}"
      shift
      ;;
    *)
      echo "Unknown option: $1"
      echo "Usage: $0 [--port=PORT] [--heartbeat=SECONDS]"
      exit 1
      ;;
  esac
done

echo "Starting MCP Central Server..."
echo "Port: $PORT"
echo "Heartbeat interval: $HEARTBEAT seconds"

# Start the central server
node dist/centralServer.js --port=$PORT --heartbeat=$HEARTBEAT
