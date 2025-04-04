import { spawn, ChildProcess } from 'child_process';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import logger from '../utils/logger';
import { EventEmitter } from 'events';

// Client types
export enum ClientType {
  CLAUDE = 'claude',
  GPT = 'gpt',
  GEMINI = 'gemini',
  ROOCODE = 'roocode',
  CUSTOM = 'custom',
}

// Client status
export enum ClientStatus {
  STARTING = 'starting',
  RUNNING = 'running',
  STOPPED = 'stopped',
  ERROR = 'error',
}

// Client interface
export interface Client {
  id: string;
  name: string;
  type: ClientType;
  status: ClientStatus;
  process?: ChildProcess;
  pid?: number;
  port?: number;
  startedAt?: Date;
  lastHeartbeat?: Date;
  config: ClientConfig;
}

// Client configuration
export interface ClientConfig {
  type: ClientType;
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
  workingDir?: string;
  autoRestart?: boolean;
  maxRestarts?: number;
  restartDelay?: number;
  healthCheckEndpoint?: string;
  healthCheckInterval?: number;
  apiKey?: string;
  capabilities?: string[];
}

// Client manager class
class ClientManager extends EventEmitter {
  private clients: Map<string, Client> = new Map();
  private restartCounts: Map<string, number> = new Map();
  private healthCheckIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    super();
    logger.info('Client Manager initialized');
  }

  // Get all clients
  public getClients(): Client[] {
    return Array.from(this.clients.values());
  }

  // Get client by ID
  public getClient(id: string): Client | undefined {
    return this.clients.get(id);
  }

  // Register a new client
  public registerClient(config: ClientConfig): Client {
    const id = uuidv4();
    const client: Client = {
      id,
      name: config.name,
      type: config.type,
      status: ClientStatus.STOPPED,
      config,
    };

    this.clients.set(id, client);
    this.restartCounts.set(id, 0);
    logger.info(`Client registered: ${client.name} (${client.id})`);
    
    return client;
  }

  // Start a client
  public async startClient(id: string): Promise<Client> {
    const client = this.clients.get(id);
    if (!client) {
      throw new Error(`Client not found: ${id}`);
    }

    if (client.status === ClientStatus.RUNNING) {
      logger.info(`Client already running: ${client.name} (${client.id})`);
      return client;
    }

    try {
      // Update client status
      client.status = ClientStatus.STARTING;
      this.clients.set(id, client);
      
      // Prepare environment variables
      const env = {
        ...process.env,
        ...client.config.env,
        MCP_CLIENT_ID: client.id,
        MCP_CLIENT_NAME: client.name,
        MCP_CLIENT_TYPE: client.type,
      };
      
      // Spawn process
      const childProcess = spawn(client.config.command, client.config.args, {
        env,
        cwd: client.config.workingDir || process.cwd(),
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: false,
      });
      
      // Store process information
      client.process = childProcess;
      client.pid = childProcess.pid;
      client.startedAt = new Date();
      client.lastHeartbeat = new Date();
      client.status = ClientStatus.RUNNING;
      
      // Handle process events
      childProcess.on('error', (error) => {
        logger.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
        client.status = ClientStatus.ERROR;
        this.emit('client:error', { client, error });
      });
      
      childProcess.on('exit', (code, signal) => {
        logger.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
        client.status = ClientStatus.STOPPED;
        client.process = undefined;
        client.pid = undefined;
        
        this.emit('client:exit', { client, code, signal });
        
        // Handle auto-restart
        if (client.config.autoRestart) {
          const restartCount = this.restartCounts.get(id) || 0;
          if (restartCount < (client.config.maxRestarts || 3)) {
            logger.info(`Auto-restarting client: ${client.name} (${client.id}), attempt ${restartCount + 1}`);
            this.restartCounts.set(id, restartCount + 1);
            
            setTimeout(() => {
              this.startClient(id).catch(error => {
                logger.error(`Failed to restart client: ${client.name} (${client.id}): ${error.message}`);
              });
            }, client.config.restartDelay || 5000);
          } else {
            logger.warn(`Maximum restart attempts reached for client: ${client.name} (${client.id})`);
          }
        }
      });
      
      // Handle stdout and stderr
      childProcess.stdout?.on('data', (data) => {
        logger.debug(`[${client.name}] stdout: ${data.toString().trim()}`);
        this.emit('client:stdout', { client, data: data.toString() });
      });
      
      childProcess.stderr?.on('data', (data) => {
        logger.debug(`[${client.name}] stderr: ${data.toString().trim()}`);
        this.emit('client:stderr', { client, data: data.toString() });
      });
      
      // Setup health check if configured
      if (client.config.healthCheckEndpoint && client.config.healthCheckInterval) {
        this.setupHealthCheck(client);
      }
      
      // Update client in map
      this.clients.set(id, client);
      this.emit('client:started', { client });
      
      logger.info(`Client started: ${client.name} (${client.id}), PID: ${client.pid}`);
      return client;
    } catch (error) {
      logger.error(`Failed to start client: ${client.name} (${client.id}): ${error.message}`);
      client.status = ClientStatus.ERROR;
      this.clients.set(id, client);
      this.emit('client:error', { client, error });
      throw error;
    }
  }

  // Stop a client
  public async stopClient(id: string): Promise<Client> {
    const client = this.clients.get(id);
    if (!client) {
      throw new Error(`Client not found: ${id}`);
    }

    if (client.status !== ClientStatus.RUNNING || !client.process) {
      logger.info(`Client not running: ${client.name} (${client.id})`);
      return client;
    }

    try {
      // Clear health check interval if exists
      if (this.healthCheckIntervals.has(id)) {
        clearInterval(this.healthCheckIntervals.get(id));
        this.healthCheckIntervals.delete(id);
      }
      
      // Send SIGTERM to process
      client.process.kill('SIGTERM');
      
      // Wait for process to exit (with timeout)
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          logger.warn(`Client stop timeout: ${client.name} (${client.id})`);
          if (client.process) {
            client.process.kill('SIGKILL');
          }
          resolve();
        }, 5000);
        
        client.process?.once('exit', () => {
          clearTimeout(timeout);
          resolve();
        });
      });
      
      client.status = ClientStatus.STOPPED;
      client.process = undefined;
      client.pid = undefined;
      
      this.clients.set(id, client);
      this.emit('client:stopped', { client });
      
      logger.info(`Client stopped: ${client.name} (${client.id})`);
      return client;
    } catch (error) {
      logger.error(`Failed to stop client: ${client.name} (${client.id}): ${error.message}`);
      throw error;
    }
  }

  // Restart a client
  public async restartClient(id: string): Promise<Client> {
    try {
      await this.stopClient(id);
      return await this.startClient(id);
    } catch (error) {
      logger.error(`Failed to restart client: ${id}: ${error.message}`);
      throw error;
    }
  }

  // Remove a client
  public async removeClient(id: string): Promise<boolean> {
    const client = this.clients.get(id);
    if (!client) {
      return false;
    }

    // Stop client if running
    if (client.status === ClientStatus.RUNNING) {
      await this.stopClient(id);
    }

    // Clean up resources
    this.clients.delete(id);
    this.restartCounts.delete(id);
    
    if (this.healthCheckIntervals.has(id)) {
      clearInterval(this.healthCheckIntervals.get(id));
      this.healthCheckIntervals.delete(id);
    }
    
    this.emit('client:removed', { client });
    logger.info(`Client removed: ${client.name} (${client.id})`);
    
    return true;
  }

  // Setup health check for a client
  private setupHealthCheck(client: Client): void {
    if (this.healthCheckIntervals.has(client.id)) {
      clearInterval(this.healthCheckIntervals.get(client.id));
    }
    
    const interval = setInterval(async () => {
      try {
        // Implement health check logic here
        // This could be an HTTP request to the client's health endpoint
        // or checking if the process is still running
        
        if (!client.process || client.process.killed) {
          logger.warn(`Health check failed: ${client.name} (${client.id}) - Process not running`);
          client.status = ClientStatus.ERROR;
          this.emit('client:unhealthy', { client, reason: 'Process not running' });
          return;
        }
        
        // Update last heartbeat
        client.lastHeartbeat = new Date();
        this.clients.set(client.id, client);
      } catch (error) {
        logger.error(`Health check error: ${client.name} (${client.id}): ${error.message}`);
        this.emit('client:unhealthy', { client, reason: error.message });
      }
    }, client.config.healthCheckInterval || 30000);
    
    this.healthCheckIntervals.set(client.id, interval);
  }

  // Load client configurations from a directory
  public loadClientConfigs(configDir: string): void {
    try {
      if (!fs.existsSync(configDir)) {
        logger.warn(`Client config directory not found: ${configDir}`);
        return;
      }
      
      const files = fs.readdirSync(configDir);
      const configFiles = files.filter(file => file.endsWith('.json'));
      
      for (const file of configFiles) {
        try {
          const filePath = path.join(configDir, file);
          const configData = fs.readFileSync(filePath, 'utf8');
          const config = JSON.parse(configData) as ClientConfig;
          
          this.registerClient(config);
        } catch (error) {
          logger.error(`Failed to load client config from ${file}: ${error.message}`);
        }
      }
      
      logger.info(`Loaded ${this.clients.size} client configurations`);
    } catch (error) {
      logger.error(`Failed to load client configs: ${error.message}`);
    }
  }

  // Start all registered clients
  public async startAllClients(): Promise<void> {
    const clientIds = Array.from(this.clients.keys());
    logger.info(`Starting all ${clientIds.length} clients...`);
    
    for (const id of clientIds) {
      try {
        await this.startClient(id);
      } catch (error) {
        logger.error(`Failed to start client ${id}: ${error.message}`);
      }
    }
  }

  // Stop all running clients
  public async stopAllClients(): Promise<void> {
    const runningClients = Array.from(this.clients.values())
      .filter(client => client.status === ClientStatus.RUNNING)
      .map(client => client.id);
    
    logger.info(`Stopping all ${runningClients.length} running clients...`);
    
    for (const id of runningClients) {
      try {
        await this.stopClient(id);
      } catch (error) {
        logger.error(`Failed to stop client ${id}: ${error.message}`);
      }
    }
  }
}

// Export singleton instance
export const clientManager = new ClientManager();
export default clientManager;
