/**
 * Claude Desktop Error Handling Protocols
 * 
 * This module provides error handling and debugging protocols for MCP tools.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import fs from 'fs';
import path from 'path';

/**
 * Register error handling protocols with MCP server
 */
export function registerErrorHandlingProtocols(server: McpServer) {
  server.prompt(
    "claude_error_handling",
    "Provides error handling and debugging protocols for MCP tools",
    (extra: any) => {
      const available_tools = extra.parameters?.available_tools ?? [];
      
      // Base protocol content - load from docs if exists, or use default
      let protocolContent = "";
      try {
        protocolContent = fs.readFileSync(
          path.join(__dirname, '../../docs/claude_desktop/error_handling.md'),
          'utf8'
        );
      } catch (error) {
        // Fallback content if file doesn't exist
        protocolContent = `# Error Handling and Debugging Protocols

This document outlines standard procedures for handling errors when using MCP tools with Claude Desktop.

## Error Classification

### 1. Tool Availability Errors
- **Tool Not Found**: The specified tool doesn't exist or isn't accessible
- **Tool Initialization Failure**: The tool exists but failed to initialize correctly

### 2. Parameter Errors
- **Missing Required Parameter**: A required parameter was not provided
- **Invalid Parameter Type**: Parameter value doesn't match expected type
- **Invalid Parameter Value**: Parameter value is outside acceptable range

### 3. Execution Errors
- **Timeout Error**: Tool execution exceeded time limit
- **Resource Limitation**: Memory or processing constraints affected execution
- **External Service Failure**: Dependent external service unavailable or failed

### 4. Output Processing Errors
- **Invalid Response Format**: Tool returned improperly formatted data
- **Missing Expected Data**: Tool response missing critical fields
- **Data Conversion Error**: Unable to process or parse returned data`;
      }
      
      // Add tool-specific error handling patterns
      protocolContent += "\n\n## Tool-Specific Error Handling Patterns\n\n";
      
      available_tools.forEach((tool: any) => {
        const toolName = tool.name;
        const parameters = tool.parameters?.properties || {};
        const required = tool.parameters?.required || [];
        
        protocolContent += `### ${toolName}\n\n`;
        protocolContent += "#### Common Errors\n\n";
        
        // Tool availability error
        protocolContent += "**Tool Not Found**\n\n";
        protocolContent += "```xml\n<function_calls>\n<invoke name=\"" + toolName + "\">\n";
        
        // Add example parameters
        Object.keys(parameters).slice(0, 2).forEach(param => {
          if (required.includes(param)) {
            protocolContent += `<parameter name="${param}">[EXAMPLE_VALUE]