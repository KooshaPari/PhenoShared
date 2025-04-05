"use strict";
/**
 * Claude Desktop MCP Server
 *
 * This file provides a specialized MCP server for Claude Desktop integration
 * with XML-based tool format and structured reasoning.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
// import { Tool } from '@modelcontextprotocol/sdk/tool/tool.js'; // Removed unused import
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const logger_1 = __importDefault(require("./utils/logger"));
// Load environment variables
dotenv_1.default.config();
// Create a dedicated Claude MCP server instance
const claudeServer = new mcp_js_1.McpServer({
    name: 'claude-desktop-mcp',
    version: '1.0.0',
});
// Function to load tools from the tools directory
async function loadTools() {
    const toolsDir = path_1.default.join(__dirname, 'tools');
    try {
        if (!fs_1.default.existsSync(toolsDir)) {
            logger_1.default.warn(`Tools directory not found: ${toolsDir}`);
            return;
        }
        const files = fs_1.default.readdirSync(toolsDir);
        for (const file of files) {
            if (file.endsWith('.js') || file.endsWith('.ts')) {
                try {
                    const toolPath = path_1.default.join(toolsDir, file);
                    const toolModule = await Promise.resolve(`${toolPath}`).then(s => __importStar(require(s)));
                    if (toolModule.default) {
                        // Register the tool with the Claude server
                        const tool = toolModule.default;
                        claudeServer.tool(tool.name, tool.description, tool.handler, tool.schema);
                        logger_1.default.info(`Registered tool: ${tool.name}`);
                    }
                    else {
                        logger_1.default.warn(`No default export found in tool file: ${file}`);
                    }
                }
                catch (error) {
                    logger_1.default.error(`Error loading tool from file ${file}: ${error}`);
                }
            }
        }
    }
    catch (error) {
        logger_1.default.error(`Error loading tools: ${error}`);
    }
}
// Function to register Claude-specific prompts
function registerClaudePrompts() {
    // XML Templates Prompt
    claudeServer.prompt("claude_xml_templates", "Provides XML templates for all available MCP tools with proper Claude format", (extra) => {
        const available_tools = extra.parameters?.available_tools ?? [];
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
                const paramType = parameters[param].type || "string";
                // Generate appropriate example value based on type
                let exampleValue = "[VALUE]";
                switch (paramType) {
                    case 'string':
                        exampleValue = "[TEXT]";
                        break;
                    case 'number':
                        exampleValue = "42";
                        break;
                    case 'boolean':
                        exampleValue = "true";
                        break;
                    case 'array':
                        exampleValue = `["item1", "item2"]`;
                        break;
                    case 'object':
                        exampleValue = `{"key": "value"}`;
                        break;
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
//# sourceMappingURL=claude-server.js.map