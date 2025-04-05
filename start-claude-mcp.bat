@echo off
echo Starting Claude Desktop MCP Server...
cd /d %~dp0
node scripts/start-claude-mcp.js
