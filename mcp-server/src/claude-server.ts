/**
 * Claude Desktop MCP Server
 * 
 * This file provides a specialized MCP server for Claude Desktop integration
 * with XML-based tool format and structured reasoning.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
// import { Tool } from '@modelcontextprotocol/sdk/tool/tool.js'; // Removed unused import
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import logger from './utils/logger';

// Load environment variables
dotenv.config();

// Create a dedicated Claude MCP server instance
const claudeServer = new McpServer({
  name: 'claude-desktop-mcp',
  version: '1.0.0',
});

// Function to load tools from the tools directory
async function loadTools() {
  const toolsDir = path.join(__dirname, 'tools');
  
  try {
    if (!fs.existsSync(toolsDir)) {
      logger.warn(`Tools directory not found: ${toolsDir}`);
      return;
    }
    
    const files = fs.readdirSync(toolsDir);
    
    for (const file of files) {
      if (file.endsWith('.js') || file.endsWith('.ts')) {
        try {
          const toolPath = path.join(toolsDir, file);
          const toolModule = await import(toolPath);
          
          if (toolModule.default) {
            // Register the tool with the Claude server
            const tool = toolModule.default;
            claudeServer.tool(tool.name, tool.description, tool.handler, tool.schema);
            logger.info(`Registered tool: ${tool.name}`);
          } else {
            logger.warn(`No default export found in tool file: ${file}`);
          }
        } catch (error) {
          logger.error(`Error loading tool from file ${file}: ${error}`);
        }
      }
    }
  } catch (error) {
    logger.error(`Error loading tools: ${error}`);
  }
}

// Function to register Claude-specific prompts
function registerClaudePrompts() {
  // XML Templates Prompt
  claudeServer.prompt(
    "claude_xml_templates",
    "Provides XML templates for all available MCP tools with proper Claude format",
    (extra: any) => {
      const available_tools = extra.parameters?.available_tools ?? [];
      
      // Generate template content
      let templateContent = "# XML Templates for MCP Tools\n\n";
      templateContent += "Use these templates when invoking MCP tools through Claude's XML interface:\n\n";
      
      available_tools.forEach((tool: any) => {
        const toolName = tool.name || "[TOOL_NAME]";
        const parameters = tool.parameters?.properties || {};
        const required = tool.parameters?.required || [];
        
        templateContent += `## ${toolName}\n\n\`\`\`xml\n<function_calls>\n<invoke name="${toolName}">\n`;
        
        // Add parameters
        Object.keys(parameters).forEach(param => {
          const isRequired = required.includes(param);
          const paramType = parameters[param].type || "string";
          
          // Generate appropriate example value based on type
          let exampleValue = "[VALUE]";
          switch (paramType) {
            case 'string': exampleValue = "[TEXT]"; break;
            case 'number': exampleValue = "42"; break;
            case 'boolean': exampleValue = "true"; break;
            case 'array': exampleValue = `["item1", "item2"]`; break;
            case 'object': exampleValue = `{"key": "value"}`; break;
          }
          
          templateContent += `    <parameter name="${param}">${exampleValue}</parameter>\n`; // Added closing tag and newline
        }); // <-- Add missing closing brace for inner forEach

        // Finalize template content for this tool
        templateContent += `</invoke>\n</function_calls>\n\`\`\`\n\n`;
      }); // <-- Add missing closing brace for outer forEach

      // Return the generated content in the expected format
      return { text: templateContent };
    } // <-- Add final closing brace for the callback
  );
} // <-- Add missing closing brace for registerClaudePrompts function
