/**
 * Claude Desktop Reasoning Framework
 * 
 * This module provides a structured reasoning framework for tool selection.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import fs from 'fs';
import path from 'path';

/**
 * Register reasoning framework with MCP server
 */
export function registerReasoningFramework(server: McpServer) {
  server.prompt(
    "claude_reasoning_framework",
    "Provides a structured reasoning framework for selecting appropriate MCP tools",
    (extra: any) => {
      const available_tools = extra.parameters?.available_tools ?? [];
      
      // Base framework content - load from docs if exists, or use default
      let frameworkContent = "";
      try {
        frameworkContent = fs.readFileSync(
          path.join(__dirname, '../../docs/claude_desktop/reasoning_framework.md'),
          'utf8'
        );
      } catch (error) {
        // Fallback content if file doesn't exist
        frameworkContent = `# Structured Reasoning Framework for Tool Selection

This framework provides a structured approach for selecting appropriate MCP tools based on task requirements.

## Decision Flow Process

1. **Analyze Task Requirements**
   - Identify the primary objective of the task
   - Determine required capabilities (communication, computation, research, etc.)
   - Note any constraints or special requirements

2. **Match Task to Tool Category**
   - Communication tasks → team_message, send_team_message, create_thread_with_notification
   - Computational tasks → calculate_fibonacci
   - External model integration → gemini_generate
   - Research tasks → brave_search
   - Infrastructure setup → create_brave_search_mcp_server, create_windows_mcp_config
   - Diagnostics → diagnose_mcp_issues

3. **Select Specific Tool**
   - Consider required parameters
   - Evaluate capability match
   - Check for potential errors or edge cases
   - Prepare fallback options

4. **Validate Selection**
   - Ensure all required parameters are available
   - Confirm tool handles expected output format
   - Prepare for potential error scenarios`;
      }
      
      // Add dynamic tool categorization based on available tools
      frameworkContent += "\n\n## Available Tool Categories\n\n";
      
      // Define tool categories
      const categories = {
        "Communication": ["team_message", "send_team_message", "create_thread_with_notification", "broadcast_thread_creation"],
        "Computation": ["calculate_fibonacci"],
        "External Model Integration": ["gemini_generate"],
        "Research": ["brave_search"],
        "Infrastructure": ["create_brave_search_mcp_server", "create_windows_mcp_config", "create_mcp_brave_search"],
        "Diagnostics": ["diagnose_mcp_issues"]
      };
      
      // Group available tools by category
      const availableByCategory: Record<string, string[]> = {};
      
      available_tools.forEach((tool: any) => {
        const toolName = tool.name;
        
        // Find category for tool
        let category = "Other";
        for (const [cat, tools] of Object.entries(categories)) {
          if (tools.includes(toolName)) {
            category = cat;
            break;
          }
        }
        
        // Add to category
        if (!availableByCategory[category]) {
          availableByCategory[category] = [];
        }
        
        availableByCategory[category].push(toolName);
      });
      
      // Add categorized tools to framework content
      Object.entries(availableByCategory).forEach(([category, tools]) => {
        frameworkContent += `### ${category} Tools\n\n`;
        tools.forEach(tool => {
          frameworkContent += `- ${tool}\n`;
        });
        frameworkContent += "\n";
      });
      
      return frameworkContent;
    }
  );
}
