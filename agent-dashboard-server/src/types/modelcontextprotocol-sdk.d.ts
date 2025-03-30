// Type declarations for @modelcontextprotocol/sdk
declare module '@modelcontextprotocol/sdk' {
  export class Server {
    constructor(info: any, capabilities: any);
    setRequestHandler(schema: any, handler: any): void;
    connect(transport: any): Promise<void>;
    close(): Promise<void>;
    onerror: (error: any) => void;
  }

  export class StdioServerTransport {
    constructor();
  }

  export class McpError extends Error {
    code: ErrorCode;
    constructor(code: ErrorCode, message: string);
  }

  export enum ErrorCode {
    InvalidParams,
    MethodNotFound,
    InternalError,
    // Add other error codes as needed
  }

  export const CallToolRequestSchema: any;
  export const ListToolsRequestSchema: any;
  export const ToolCallContentPartSchema: any;

  // Add interfaces for the types
  export interface CallToolRequest {
    params: {
      name: string;
      arguments: any;
    };
  }

  export interface ListToolsRequest {
    // Add properties as needed
  }

  export interface ListToolsResponse {
    tools: ToolDefinition[];
  }

  export interface CallToolResponse {
    content: any[];
  }

  export interface ToolDefinition {
    name: string;
    description: string;
    inputSchema: any;
  }
}
