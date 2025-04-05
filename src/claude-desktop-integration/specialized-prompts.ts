/**
 * Claude Desktop Specialized Prompts
 * 
 * This module provides specialized prompts for code review and development.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import fs from 'fs';
import path from 'path';

/**
 * Register specialized prompts with MCP server
 */
export function registerSpecializedPrompts(server: McpServer) {
  // Code Review Prompt
  server.prompt(
    "claude_code_review",
    "Specialized prompt for code review using MCP tools",
    (extra: any) => {
      // Base prompt content - load from docs if exists, or use default
      let promptContent = "";
      try {
        promptContent = fs.readFileSync(
          path.join(__dirname, '../../docs/claude_desktop/specialized_prompts.md'),
          'utf8'
        );
      } catch (error) {
        // Fallback content if file doesn't exist
        promptContent = `# Specialized Prompts for Code Review and Development

## MCP Code Review Prompt

You're tasked with reviewing code for the MCP platform. Follow this structured approach to provide a comprehensive review:

1. First, examine the code for potential issues in these categories:
   - Functionality: Does the code accomplish its intended purpose?
   - Security: Are there any security vulnerabilities?
   - Performance: Are there any inefficiencies?
   - Reliability: How does the code handle errors?
   - Maintainability: Is the code clear and well-structured?

2. Use the appropriate MCP tools to analyze the code:

\`\`\`xml
<function_calls>
<invoke name="diagnose_mcp_issues">
<parameter name="log_content">[CODE_TO_REVIEW]