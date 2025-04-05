"use strict";
/**
 * Claude Desktop XML-Based MCP Tool Integration
 *
 * This file provides integration for the Claude Desktop XML-based MCP tools.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupClaudeDesktopIntegration = setupClaudeDesktopIntegration;
const logger_1 = __importDefault(require("./utils/logger"));
// Remove incorrect type imports
// import { RequestHandlerExtra, CallToolResponse, ListToolsResponse } from '@modelcontextprotocol/sdk/types.js'; 
// Restore the getExampleValue function definition
function getExampleValue(type, example) {
    if (example !== undefined)
        return String(example);
    switch (type) {
        case 'string': return '[VALUE]';
        case 'number': return '42';
        case 'boolean': return 'true';
        case 'array': return '["item1", "item2"]';
        case 'object': return '{"key": "value"}';
        default: return '[VALUE]';
    }
}
/**
 * Register Claude Desktop XML integration with the MCP server
 */
function setupClaudeDesktopIntegration(server) {
    logger_1.default.info('Setting up Claude Desktop XML-based MCP tool integration...');
    try {
        // 1. Register XML Template Generator as a TOOL
        server.tool("generate_claude_xml_templates", // Tool name
        "Generates XML templates for available MCP tools in Claude's format.", // Description
        {}, // No input arguments needed for this version
        // Use generic 'any' types for callback signature temporarily
        async (args, extra) => {
            let available_tools = []; // Use generic array type
            try {
                // Fetch tools using the provided server instance in extra
                // Assume listTools() returns an array of tool definitions
                available_tools = await extra.mcpServer.listTools();
            }
            catch (listError) {
                logger_1.default.error("Failed to list tools for XML template generation:", listError);
                return {
                    content: [{ type: 'text', text: 'Error: Could not retrieve tool list.' }],
                    isError: true,
                };
            }
            // Generate template content
            let templateContent = "# XML Templates for MCP Tools\n\n";
            templateContent += "Use these templates when invoking MCP tools through Claude's XML interface:\n\n";
            available_tools.forEach((tool) => {
                const toolName = tool.name || "[TOOL_NAME]";
                const parameters = tool.parameters?.properties || {};
                const required = tool.parameters?.required || [];
                templateContent += `## ${toolName}\n\n\`\`\`xml\n<function_calls>\n<invoke name="${toolName}">\n`;
                // Add parameters
                Object.keys(parameters).forEach(param => {
                    const isRequired = required.includes(param);
                    const paramLabel = isRequired ? `${param} (required)` : param;
                    // Remove duplicated declarations
                    const paramType = parameters[param].type || "string";
                    const paramExample = getExampleValue(paramType, parameters[param].example);
                    templateContent += `    <parameter name="${param}">${paramExample}</parameter> <!-- Type: ${paramType}${isRequired ? ', Required' : ''} -->\n`;
                }); // Corrected closing brace location
                templateContent += `</invoke>\n</function_calls>\n\`\`\`\n\n`;
            });
            // Return the generated content as a text response
            return {
                content: [{ type: 'text', text: templateContent }]
            };
        });
        // TODO: Add handlers for structured reasoning, error handling, sequential usage if needed
        // server.tool(...) or server.prompt(...)
    }
    catch (error) {
        logger_1.default.error('Error setting up Claude Desktop integration:', error);
    }
}
//# sourceMappingURL=claude-integration.js.map