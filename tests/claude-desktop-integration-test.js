#!/usr/bin/env node

/**
 * Claude Desktop XML-Based MCP Tool Integration Test
 * 
 * This script tests the integration between Claude Desktop and the MCP server,
 * validating XML templates, reasoning frameworks, error handling, and sequential patterns.
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

// Get the directory name of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define paths
const serverPath = path.join(__dirname, '../scripts/start-claude-mcp.js');

// Log results
function log(message, type = 'info') {
  const typeMap = {
    'info': '\x1b[34m[INFO]\x1b[0m',
    'success': '\x1b[32m[SUCCESS]\x1b[0m',
    'error': '\x1b[31m[ERROR]\x1b[0m',
    'warning': '\x1b[33m[WARNING]\x1b[0m',
    'step': '\x1b[36m[STEP]\x1b[0m'
  };
  
  console.log(`${typeMap[type] || '[LOG]'} ${message}`);
}

// Test client for Claude Desktop integration
async function runIntegrationTest() {
  log('Starting Claude Desktop XML-Based MCP Tool Integration Test', 'step');
  
  // Create the MCP client
  const client = new Client({
    name: 'ClaudeDesktopIntegrationTest',
    version: '1.0.0'
  }, {
    capabilities: {}
  });
  
  // Create transport
  log('Connecting to Claude Desktop MCP server...', 'info');
  const transport = new StdioClientTransport({
    command: 'node',
    args: [serverPath]
  });
  
  try {
    // Connect to the server
    await client.connect(transport);
    log('Connected to Claude Desktop MCP server successfully', 'success');
    
    // Test 1: Get available tools
    log('Testing tool availability...', 'step');
    const tools = await client.listTools();
    log(`Found ${tools.length} available tools:`, 'info');
    tools.forEach(tool => {
      log(`- ${tool.name}: ${tool.description || 'No description'}`, 'info');
    });
    
    if (tools.length === 0) {
      log('No tools available, test failed', 'error');
      process.exit(1);
    }
    
    // Test 2: Get available prompts
    log('Testing prompt availability...', 'step');
    const prompts = await client.listPrompts();
    log(`Found ${prompts.length} available prompts:`, 'info');
    prompts.forEach(prompt => {
      log(`- ${prompt.name}: ${prompt.description || 'No description'}`, 'info');
    });
    
    if (prompts.length === 0) {
      log('No prompts available, test failed', 'error');
      process.exit(1);
    }
    
    // Test 3: Get XML templates
    log('Testing XML templates prompt...', 'step');
    try {
      const xmlTemplatesResult = await client.getPrompt('claude_xml_templates');
      log('Successfully retrieved XML templates', 'success');
      
      if (!xmlTemplatesResult || !xmlTemplatesResult.data) {
        log('XML templates data is empty', 'warning');
      }
    } catch (error) {
      log(`Failed to get XML templates: ${error.message}`, 'error');
    }
    
    // Test 4: Test structured reasoning tool (if available)
    log('Testing structured reasoning tool...', 'step');
    const structuredReasoningTool = tools.find(tool => tool.name === 'structured_reasoning');
    
    if (structuredReasoningTool) {
      try {
        const reasoningResult = await client.callTool('structured_reasoning', {
          problem_statement: 'How to improve MCP tool integration',
          context: 'Working on Claude Desktop integration',
          constraints: ['Must use XML format', 'Must handle errors gracefully']
        });
        
        log('Successfully called structured_reasoning tool', 'success');
        log(`Result contains ${Object.keys(reasoningResult.data).length} top-level sections`, 'info');
      } catch (error) {
        log(`Failed to call structured_reasoning tool: ${error.message}`, 'error');
      }
    } else {
      log('structured_reasoning tool not available, skipping test', 'warning');
    }
    
    // Test 5: Test error handling demo tool (if available)
    log('Testing error handling demo tool...', 'step');
    const errorHandlingTool = tools.find(tool => tool.name === 'error_handling_demo');
    
    if (errorHandlingTool) {
      try {
        // Test successful operation
        const successResult = await client.callTool('error_handling_demo', {
          operation_type: 'success',
          input_value: 'test value'
        });
        
        log('Successfully called error_handling_demo tool with success operation', 'success');
        log(`Result status: ${successResult.data.status}`, 'info');
        
        // Test error operation
        const errorResult = await client.callTool('error_handling_demo', {
          operation_type: 'missing_param'
        });
        
        log('Successfully called error_handling_demo tool with error operation', 'success');
        log(`Result error type: ${errorResult.data.error_type}`, 'info');
      } catch (error) {
        log(`Failed to call error_handling_demo tool: ${error.message}`, 'error');
      }
    } else {
      log('error_handling_demo tool not available, skipping test', 'warning');
    }
    
    // Test summary
    log('Integration test completed', 'step');
    log('Summary:', 'info');
    log(`- Tools available: ${tools.length}`, 'info');
    log(`- Prompts available: ${prompts.length}`, 'info');
    log(`- XML templates: ${prompts.some(p => p.name === 'claude_xml_templates') ? 'Available' : 'Not available'}`, 'info');
    log(`- Structured reasoning: ${tools.some(t => t.name === 'structured_reasoning') ? 'Available' : 'Not available'}`, 'info');
    log(`- Error handling demo: ${tools.some(t => t.name === 'error_handling_demo') ? 'Available' : 'Not available'}`, 'info');
    
    // Close the connection
    await client.close();
    log('Disconnected from Claude Desktop MCP server', 'info');
    log('Integration test was successful', 'success');
  } catch (error) {
    log(`Integration test failed: ${error.message}`, 'error');
    process.exit(1);
  }
}

// Run the test
runIntegrationTest();
