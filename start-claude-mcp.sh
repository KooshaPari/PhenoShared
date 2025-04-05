#!/bin/bash
echo "Starting Claude Desktop MCP Server..."
cd "$(dirname "$0")"
node scripts/start-claude-mcp.js
