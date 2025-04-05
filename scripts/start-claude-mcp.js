#!/usr/bin/env node

/**
 * Claude Desktop MCP Server Launcher
 * 
 * This script launches a dedicated MCP server for Claude Desktop with XML-based tool integration.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Get the directory name of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define paths
const toolsDir = path.join(__dirname, '../mcp-server/dist/tools');
const promptsDir = path.join(__dirname, '../docs/claude_desktop');

// Create the Claude Desktop MCP server
const server = new McpServer({
  name: 'claude-desktop-mcp',
  version: '1.0.0'
});

// Function to load tools
async function loadTools() {
  console.log(`Loading tools from: ${toolsDir}`);
  
  try {
    if (!fs.existsSync(toolsDir)) {
      console.warn(`Tools directory not found: ${toolsDir}`);
      return;
    }
    
    const files = fs.readdirSync(toolsDir);
    
    for (const file of files) {
      if (file.endsWith('.js')) {
        try {
          const toolPath = path.join(toolsDir, file);
          console.log(`Loading tool from: ${toolPath}`);
          
          const toolModule = await import(toolPath);
          
          if (toolModule.default) {
            // Register the tool with the server
            const tool = toolModule.default;
            server.tool(tool.name, tool.description, tool.handler, tool.schema);
            console.log(`Registered tool: ${tool.name}`);
          } else {
            console.warn(`No default export found in tool file: ${file}`);
          }
        } catch (error) {
          console.error(`Error loading tool from file ${file}:`, error);
        }
      }
    }
  } catch (error) {
    console.error(`Error loading tools:`, error);
  }
}

// Function to register Claude-specific prompts
function registerPrompts() {
  console.log("Registering Claude Desktop specialized prompts");
  
  // XML Templates Prompt
  server.prompt(
    "claude_xml_templates",
    "Provides XML templates for all available MCP tools with proper Claude format",
    (extra) => {
      return "# Claude Desktop XML Templates\nTemplates for available MCP tools";
    }
  );
  
  // Reasoning Framework Prompt
  server.prompt(
    "claude_reasoning_framework",
    "Provides a structured reasoning framework for selecting MCP tools",
    (extra) => {
      return "# Claude Desktop Reasoning Framework\nStructured approach for tool selection";
    }
  );
  
  // Error Handling Prompt
  server.prompt(
    "claude_error_handling",
    "Provides error handling protocols for MCP tools",
    (extra) => {
      return "# Claude Desktop Error Handling\nProtocols for handling tool errors";
    }
  );
  
  // Sequential Tool Usage Prompt
  server.prompt(
    "claude_sequential_patterns",
    "Provides patterns for sequential tool usage",
    (extra) => {
      return "# Claude Desktop Sequential Patterns\nPatterns for using tools in sequence";
    }
  );
}

// Start the server
async function startServer() {
  try {
    // Load tools
    await loadTools();
    
    // Register prompts
    registerPrompts();
    
    // Start the server
    await server.start();
    console.log("Claude Desktop MCP server started successfully");
    
  } catch (error) {
    console.error("Error starting Claude Desktop MCP server:", error);
    process.exit(1);
  }
}

// Run the server
startServer();
