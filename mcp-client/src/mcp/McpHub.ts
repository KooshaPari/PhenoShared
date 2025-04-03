import { Client, ClientOptions } from '@modelcontextprotocol/sdk/client';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio';
import { CallToolResponse, ListServersResponse, ListToolsResponse, ListResourcesResponse, ReadResourceResponse, McpError, ErrorCode, ServerInfo } from '@modelcontextprotocol/sdk/types';
// Using SDK types directly where possible, assuming mcp_shared_types might be removed later
// import { McpServer, McpTool, McpResource } from './mcp_shared_types';
import { setTimeout as setTimeoutPromise } from "node:timers/promises";
import { spawn } from 'child_process'; // Needed for launching servers
import path from 'path'; // Needed for resolving paths potentially
import fs from 'fs/promises'; // Import fs for reading config file
import { fileURLToPath } from 'url'; // Needed for __dirname in ES modules

// Define __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface McpClientServerConfig {
    name: string;
    command: string;
    args?: string[];
    env?: { [key: string]: string };
}

export class McpHub {
    private clients: Map<string, { client: Client; process?: ReturnType<typeof spawn> }> = new Map(); // Store client and process
    private serverConfigs: Map<string, McpClientServerConfig> = new Map();
    public isConnecting: boolean = false;
    private connectionErrors: Map<string, string> = new Map(); // Store connection errors
    // Define config file path relative to the McpHub.ts file location (src/mcp/)
    private configFilePath = path.resolve(__dirname, '../../../mcp_config.json');

    constructor() {
        // Load configurations asynchronously, but don't block constructor
        this.loadServerConfigurations().catch(err => {
             console.error("McpHub: Failed to load server configurations during initialization:", err);
        });
        console.log("McpHub Initialized.");
    }

    private async loadServerConfigurations() {
        console.log(`McpHub: Loading server configurations from ${this.configFilePath}...`);
        this.serverConfigs.clear(); // Clear any existing configs (e.g., from previous loads or stubs)
        try {
            const configFileContent = await fs.readFile(this.configFilePath, 'utf-8');
            const configJson = JSON.parse(configFileContent);

            if (configJson && typeof configJson.mcpServers === 'object' && configJson.mcpServers !== null) {
                for (const serverName in configJson.mcpServers) {
                    // Ensure it's an own property, not from prototype chain
                    if (Object.prototype.hasOwnProperty.call(configJson.mcpServers, serverName)) {
                        const serverConfig = configJson.mcpServers[serverName];
                        // Basic validation (could be more robust with Zod or similar)
                        if (serverConfig && typeof serverConfig.command === 'string') {
                            this.serverConfigs.set(serverName, {
                                name: serverName, // Use the key from the JSON as the name
                                command: serverConfig.command,
                                args: Array.isArray(serverConfig.args) ? serverConfig.args : [],
                                env: typeof serverConfig.env === 'object' ? serverConfig.env : {}
                            });
                        } else {
                             console.warn(`McpHub: Invalid configuration for server '${serverName}' in ${this.configFilePath}. Skipping.`);
                        }
                    }
                }
                 console.log(`McpHub: Loaded ${this.serverConfigs.size} server configurations from file.`);
            } else {
                 console.warn(`McpHub: 'mcpServers' object not found or invalid in ${this.configFilePath}. No servers loaded.`);
            }
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                console.warn(`McpHub: Configuration file not found at ${this.configFilePath}. No servers loaded.`);
            } else {
                console.error(`McpHub: Error reading or parsing configuration file ${this.configFilePath}:`, error.message);
            }
            // Keep serverConfigs empty if file reading fails
            this.serverConfigs.clear();
        }
    }


    async connectAllServers() {
        if (this.isConnecting) {
            console.log("McpHub: Connection already in progress.");
            return;
        }
         // Ensure configurations are loaded before connecting
        if (this.serverConfigs.size === 0) {
            await this.loadServerConfigurations(); // Attempt to load again if empty
            if (this.serverConfigs.size === 0) {
                 console.warn("McpHub: No server configurations loaded. Cannot connect.");
                 return;
            }
        }

        this.isConnecting = true;
        this.connectionErrors.clear();
        console.log("McpHub: Connecting to all configured servers...");

        const connectionPromises = Array.from(this.serverConfigs.values()).map(async (config) => {
            try {
                console.log(`McpHub: Spawning server process for ${config.name}: ${config.command} ${config.args?.join(' ')}`);
                const serverProcess = spawn(config.command, config.args || [], {
                    stdio: ['pipe', 'pipe', 'pipe'], // stdin, stdout, stderr
                    env: { ...process.env, ...config.env },
                    shell: true // Use shell to handle commands like npx correctly
                });

                serverProcess.stderr?.on('data', (data) => {
                    console.error(`[MCP Server STDERR - ${config.name}]: ${data.toString().trim()}`);
                });

                serverProcess.on('error', (err) => {
                    console.error(`[MCP Server Process Error - ${config.name}]: Failed to start process: ${err.message}`);
                    this.connectionErrors.set(config.name, `Failed to start process: ${err.message}`);
                    // Ensure process is cleaned up if it exists in the map
                     if (this.clients.has(config.name)) {
                        this.clients.delete(config.name);
                    }
                });

                 serverProcess.on('exit', (code, signal) => {
                    console.log(`[MCP Server Process Exit - ${config.name}]: Exited with code ${code}, signal ${signal}`);
                    // Clean up client if process exits unexpectedly
                    if (this.clients.has(config.name)) {
                        console.log(`   Removing client entry for ${config.name}.`);
                        this.clients.get(config.name)?.client.close();
                        this.clients.delete(config.name);
                    }
                });


                if (!serverProcess.stdin || !serverProcess.stdout) {
                     throw new Error("Failed to get stdio streams from spawned process.");
                }

                const transport = new StdioClientTransport(serverProcess.stdin, serverProcess.stdout);
                const client = new Client({ name: `cline-mcp-client-for-${config.name}`, version: "0.1.0" }); // Client identifies itself

                client.onerror = (error) => {
                    console.error(`[MCP Client Error - ${config.name}]:`, error);
                    this.connectionErrors.set(config.name, error.message || 'Unknown client error');
                     // Clean up on client error
                    serverProcess.kill();
                    if (this.clients.has(config.name)) {
                        this.clients.delete(config.name);
                    }
                };

                console.log(`McpHub: Attempting to connect client to ${config.name}...`);
                await client.connect(transport);
                console.log(`McpHub: Client connected successfully to ${config.name}.`);
                this.clients.set(config.name, { client, process: serverProcess });

            } catch (error: any) {
                console.error(`McpHub: Failed to connect to server ${config.name}:`, error.message);
                this.connectionErrors.set(config.name, error.message || 'Unknown connection error');
            }
        });

        await Promise.all(connectionPromises);
        this.isConnecting = false;
        console.log("McpHub: Finished connection attempts.");
        if (this.connectionErrors.size > 0) {
            console.warn("McpHub: Some servers failed to connect:", this.connectionErrors);
        }
    }

    async disconnectAllServers() {
        console.log("McpHub: Disconnecting from all servers...");
        for (const [name, { client, process }] of this.clients.entries()) {
            try {
                console.log(`   Disconnecting from ${name}...`);
                await client.close();
                if (process && !process.killed) {
                     console.log(`   Killing process for ${name}...`);
                    process.kill();
                }
            } catch (error: any) {
                 console.error(`   Error disconnecting/killing ${name}:`, error.message);
            }
        }
        this.clients.clear();
        console.log("McpHub: All servers disconnected.");
    }

    getClient(serverName: string): Client | undefined {
        return this.clients.get(serverName)?.client;
    }

     // Updated to use SDK's ServerInfo type
    async listServers(): Promise<ListServersResponse['result']> {
        console.log("McpHub: Listing servers...");
        const servers: ServerInfo[] = [];
        for (const [name, { client, process }] of this.clients.entries()) {
            try {
                // Attempt to get server info if connected
                const info = client.getServerInfo(); // Assuming getServerInfo is synchronous or cached
                servers.push({
                    name: info?.name || name,
                    version: info?.version || 'unknown',
                    status: 'connected', // If it's in the map, it was connected
                });
            } catch (e) {
                 // If getting info fails, mark as potentially disconnected or error state
                 servers.push({ name, version: 'unknown', status: 'error' });
            }
        }
         // Add servers that failed to connect
        for (const [name, errorMsg] of this.connectionErrors.entries()) {
            if (!this.clients.has(name)) {
                 servers.push({ name, version: 'unknown', status: 'error', error: errorMsg });
            }
        }
        // Add servers from config that haven't attempted connection yet (if any)
         for (const name of this.serverConfigs.keys()) {
            if (!this.clients.has(name) && !this.connectionErrors.has(name)) {
                 servers.push({ name, version: 'unknown', status: 'disconnected' });
            }
        }
        return { servers };
    }

    async listTools(serverName: string): Promise<ListToolsResponse['result']> {
        console.log(`McpHub: Listing tools for ${serverName}...`);
        const client = this.getClient(serverName);
        if (!client) {
            throw new McpError(ErrorCode.ConnectionError, `Client not connected for server: ${serverName}`);
        }
        try {
            const response = await client.listTools({});
            return response.result;
        } catch (error: any) {
             console.error(`Error listing tools for ${serverName}:`, error);
             throw new McpError(ErrorCode.NetworkError, `Failed to list tools for ${serverName}: ${error.message}`);
        }
	}

     async listResources(serverName: string): Promise<ListResourcesResponse['result']> {
        console.log(`McpHub: Listing resources for ${serverName}...`);
        const client = this.getClient(serverName);
         if (!client) {
            throw new McpError(ErrorCode.ConnectionError, `Client not connected for server: ${serverName}`);
        }
         try {
            const response = await client.listResources({});
            return response.result;
        } catch (error: any) {
             console.error(`Error listing resources for ${serverName}:`, error);
             throw new McpError(ErrorCode.NetworkError, `Failed to list resources for ${serverName}: ${error.message}`);
        }
	}

    async callTool(serverName: string, toolName: string, args: any): Promise<CallToolResponse['result']> {
        console.log(`McpHub: Calling tool: ${serverName}/${toolName} with args:`, args);
        const client = this.getClient(serverName);
        if (!client) {
             console.error(`McpHub: Client not found for server: ${serverName}`);
             throw new McpError(ErrorCode.ConnectionError, `Client not connected for server: ${serverName}`);
        }
        try {
            const response = await client.callTool({ name: toolName, arguments: args });
            // TODO: Handle potential errors within the response itself (isError flag)
            return response.result;
        } catch (error: any) {
            console.error(`Error calling tool ${serverName}/${toolName}:`, error);
             // More specific error handling could be added here based on error type
             throw new McpError(ErrorCode.NetworkError, `Failed to call tool ${serverName}/${toolName}: ${error.message}`);
        }
    }

    async accessResource(serverName: string, uri: string): Promise<ReadResourceResponse['result']> {
        console.log(`McpHub: Accessing resource: ${serverName} - ${uri}`);
         const client = this.getClient(serverName);
         if (!client) {
             console.error(`McpHub: Client not found for server: ${serverName}`);
             throw new McpError(ErrorCode.ConnectionError, `Client not connected for server: ${serverName}`);
         }
        try {
            const response = await client.readResource({ uri: uri });
            return response.result;
        } catch (error: any) {
            console.error(`Error accessing resource ${uri} on ${serverName}:`, error);
            throw new McpError(ErrorCode.NetworkError, `Failed to access resource ${uri} on ${serverName}: ${error.message}`);
        }
    }
}
