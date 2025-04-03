export { parseAssistantMessage } from "./parse-assistant-message"; // Will copy this next
export const toolUseNames = [
    "execute_command",
    "read_file",
    "write_to_file",
    "replace_in_file",
    "search_files",
    "list_files",
    "list_code_definition_names",
    "browser_action", // This will likely be replaced by specific browser MCP tools
    "use_mcp_tool",
    "access_mcp_resource",
    "ask_followup_question", // This will be replaced by MCP message exchange
    "plan_mode_respond", // This will be replaced by MCP message exchange
    "attempt_completion",
];
export const toolParamNames = [
    "command",
    "requires_approval",
    "path",
    "content",
    "diff",
    "regex",
    "file_pattern",
    "recursive",
    "action", // browser_action param
    "url", // browser_action param
    "coordinate", // browser_action param
    "text", // browser_action param
    "server_name", // mcp param
    "tool_name", // mcp param
    "arguments", // mcp param
    "uri", // mcp param
    "question", // ask_followup_question param
    "options", // ask_followup_question param
    "response", // plan_mode_respond param
    "result", // attempt_completion param
];
