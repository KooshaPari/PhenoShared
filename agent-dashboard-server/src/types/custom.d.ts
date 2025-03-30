// Declare all module paths to allow TypeScript to compile
declare module '@modelcontextprotocol/sdk/dist/esm/server/index.js' {
  export class Server {
    constructor(info: any, capabilities: any);
    setRequestHandler(schema: any, handler: any): void;
    connect(transport: any): Promise<void>;
    close(): Promise<void>;
    onerror: (error: any) => void;
  }
}

declare module '@modelcontextprotocol/sdk/dist/esm/server/stdio.js' {
  export class StdioServerTransport {
    constructor();
  }
}

declare module '@modelcontextprotocol/sdk/dist/esm/types.js' {
  export enum ErrorCode {
    InvalidParams,
    MethodNotFound,
    InternalError
  }
  
  export class McpError extends Error {
    code: ErrorCode;
    constructor(code: ErrorCode, message: string);
  }
  
  export interface CallToolRequest {
    params: {
      name: string;
      arguments: any;
    };
  }

  export interface ListToolsRequest {}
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

declare module '@modelcontextprotocol/sdk/dist/esm/shared/schemas.js' {
  export const CallToolRequestSchema: any;
  export const ListToolsRequestSchema: any;
  export const ToolCallContentPartSchema: any;
}
