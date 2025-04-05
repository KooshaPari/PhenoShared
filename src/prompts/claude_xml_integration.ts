import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

/**
 * Helper function to generate example values based on parameter type
 */
function getExampleValue(type: string, example: any): string {
    if (example !== undefined) return String(example);
    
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
 * Register Claude-specific XML-based MCP prompt templates with the MCP server
 * These prompts provide structured guidance for Claude Desktop to use XML-based MCP tool integration
 */
export function registerClaudeXmlPrompts(server: McpServer) {
    // Prompt for XML Tool Templates
    server.prompt(
        "claude_xml_templates",
        "Provides XML templates for all available MCP tools with proper Claude XML format",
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
                    const paramExample = getExampleValue(paramType, parameters[param].example);
                    const paramDesc = parameters[param].description || "";
                    
                    templateContent += `<parameter name="${param}">${paramExample}