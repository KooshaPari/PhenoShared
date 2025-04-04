#!/bin/bash

# Start the MCP Central Server
# This script runs the central WebSocket server that all MCP agents connect to

# Build the project first
npm run build

# Run the central server
node build/centralServer.js "$@"
