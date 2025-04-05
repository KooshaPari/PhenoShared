@echo off
echo Running Claude Desktop XML-Based MCP Tool Integration Test...
cd /d %~dp0
node tests/claude-desktop-integration-test.js
