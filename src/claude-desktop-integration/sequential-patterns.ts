/**
 * Claude Desktop Sequential Tool Usage Patterns
 * 
 * This module provides patterns for sequential tool usage in complex tasks.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import fs from 'fs';
import path from 'path';

/**
 * Register sequential tool usage patterns with MCP server
 */
export function registerSequentialToolPatterns(server: McpServer) {
  server.prompt(
    "claude_sequential_patterns",
    "Provides patterns for sequential tool usage in complex tasks",
    (extra: any) => {
      const available_tools = extra.parameters?.available_tools ?? [];
      
      // Base pattern content - load from docs if exists, or use default
      let patternContent = "";
      try {
        patternContent = fs.readFileSync(
          path.join(__dirname, '../../docs/claude_desktop/sequential_tool_usage.md'),
          'utf8'
        );
      } catch (error) {
        // Fallback content if file doesn't exist
        patternContent = `# Patterns for Sequential Tool Usage

This document outlines standardized patterns for using multiple MCP tools in sequence to accomplish complex tasks.

## Basic Sequential Pattern

The basic pattern involves using tools in a linear sequence, where each step may depend on the output of previous steps:

\`\`\`
Step 1: Tool A → Result A
Step 2: Tool B (using Result A) → Result B
Step 3: Tool C (using Result B) → Result C
\`\`\``;
      }
      
      // Add dynamic tool workflow examples based on available tools
      patternContent += "\n\n## Example Workflow Patterns\n\n";
      
      // Define common workflows based on tool availability
      const hasComm = available_tools.some(t => 
        ["team_message", "send_team_message", "create_thread_with_notification"].includes(t.name));
      const hasSearch = available_tools.some(t => 
        ["brave_search", "create_brave_search_mcp_server"].includes(t.name));
      const hasDiagnostics = available_tools.some(t => 
        ["diagnose_mcp_issues"].includes(t.name));
      const hasGeneration = available_tools.some(t => 
        ["gemini_generate"].includes(t.name));
      
      // Communication + Research workflow
      if (hasComm && hasSearch) {
        patternContent += "### Research and Communication Workflow\n\n";
        patternContent += "This pattern combines research tools with communication tools to share findings:\n\n";
        patternContent += "```xml\n<!-- Step 1: Perform research -->\n";
        patternContent += "<function_calls>\n<invoke name=\"brave_search\">\n";
        patternContent += "<parameter name=\"query\">latest MCP integration patterns