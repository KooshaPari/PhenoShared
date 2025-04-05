/**
 * Claude Desktop XML-Based MCP Tool Integration
 * 
 * This module provides comprehensive integration for Claude Desktop with MCP tools
 * using XML-based patterns for precise tool usage and structured reasoning.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerXmlTemplateGenerator } from './xml-templates';
import { registerReasoningFramework } from './reasoning-framework';
import { registerErrorHandlingProtocols } from './error-handling';
import { registerSequentialToolPatterns } from './sequential-patterns';
import { registerSpecializedPrompts } from './specialized-prompts';

/**
 * Register all Claude Desktop XML integration components with an MCP server
 */
export function registerClaudeDesktopIntegration(server: McpServer) {
  // Register XML template generator
  registerXmlTemplateGenerator(server);
  
  // Register reasoning framework provider
  registerReasoningFramework(server);
  
  // Register error handling protocols
  registerErrorHandlingProtocols(server);
  
  // Register sequential tool usage patterns
  registerSequentialToolPatterns(server);
  
  // Register specialized prompts
  registerSpecializedPrompts(server);
  
  console.log('Claude Desktop XML-Based MCP Tool Integration registered successfully');
}
