#!/bin/bash
echo "Running Claude Desktop XML-Based MCP Tool Integration Test..."
cd "$(dirname "$0")"
node tests/claude-desktop-integration-test.js
