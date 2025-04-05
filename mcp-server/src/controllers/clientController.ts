import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import logger from '../utils/logger';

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
  apiKey?: string;
  capabilities?: string[];
}

// Store clients in memory
const clients: Map<string, Client> = new Map();
const clientProcesses: Map<string, any> = new Map();

// Get all clients
export const getAllClients = (req: Request, res: Response) => {
  try {
    const clientList = Array.from(clients.values());
    res.status(200).json(clientList);
  } catch (error) {
    logger.error(`Error getting clients: ${error}`);
    res.status(500).json({ error: 'Failed to get clients' });
  }
};

// Get client by ID
export const getClientById = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    res.status(200).json(client);
  } catch (error) {
    logger.error(`Error getting client: ${error}`);
    res.status(500).json({ error: 'Failed to get client' });
  }
};

// Register a new client
export const registerClient = (req: Request, res: Response) => {
  try {
    const config: ClientConfig = req.body;
    
    // Validate required fields
    if (!config.type || !config.name || !config.command) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Generate client ID
    const id = uuidv4();
    
    // Create client object
    const client: Client = {
      id,
      name: config.name,
      type: config.type as ClientType,
      status: ClientStatus.STOPPED,
      config,
    };
    
    // Store client
    clients.set(id, client);
    
    logger.info(`Client registered: ${client.name} (${client.id})`);
    res.status(201).json(client);
  } catch (error) {
    logger.error(`Error registering client: ${error}`);
    res.status(500).json({ error: 'Failed to register client' });
  }
};

// Start a client
export const startClient = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    if (client.status === ClientStatus.RUNNING) {
      return res.status(400).json({ error: 'Client already running' });
    }
    
    // Update client status
    client.status = ClientStatus.STARTING;
    clients.set(id, client);
    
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
    
    // Store process
    clientProcesses.set(id, childProcess);
    
    // Update client information
    client.pid = childProcess.pid;
    client.startedAt = new Date();
    client.lastHeartbeat = new Date();
    client.status = ClientStatus.RUNNING;
    clients.set(id, client);
    
    // Handle process events
    childProcess.on('error', (error) => {
      logger.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
      client.status = ClientStatus.ERROR;
      clients.set(id, client);
    });
    
    childProcess.on('exit', (code, signal) => {
      logger.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
      client.status = ClientStatus.STOPPED;
      client.pid = undefined;
      clients.set(id, client);
      clientProcesses.delete(id);
    });
    
    // Handle stdout and stderr
    childProcess.stdout?.on('data', (data) => {
      logger.debug(`[${client.name}] stdout: ${data.toString().trim()}`);
    });
    
    childProcess.stderr?.on('data', (data) => {
      logger.debug(`[${client.name}] stderr: ${data.toString().trim()}`);
    });
    
    logger.info(`Client started: ${client.name} (${client.id}), PID: ${client.pid}`);
    res.status(200).json(client);
  } catch (error) {
    logger.error(`Error starting client: ${error}`);
    res.status(500).json({ error: 'Failed to start client' });
  }
};

// Stop a client
export const stopClient = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    if (client.status !== ClientStatus.RUNNING) {
      return res.status(400).json({ error: 'Client not running' });
    }
    
    const childProcess = clientProcesses.get(id);
    if (!childProcess) {
      return res.status(500).json({ error: 'Client process not found' });
    }
    
    // Send SIGTERM to process
    childProcess.kill('SIGTERM');
    
    // Update client status
    client.status = ClientStatus.STOPPED;
    client.pid = undefined;
    clients.set(id, client);
    
    logger.info(`Client stopped: ${client.name} (${client.id})`);
    res.status(200).json(client);
  } catch (error) {
    logger.error(`Error stopping client: ${error}`);
    res.status(500).json({ error: 'Failed to stop client' });
  }
};

// Restart a client
export const restartClient = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    // Stop client if running
    if (client.status === ClientStatus.RUNNING) {
      const childProcess = clientProcesses.get(id);
      if (childProcess) {
        childProcess.kill('SIGTERM');
      }
    }
    
    // Update client status
    client.status = ClientStatus.STARTING;
    clients.set(id, client);
    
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
    
    // Store process
    clientProcesses.set(id, childProcess);
    
    // Update client information
    client.pid = childProcess.pid;
    client.startedAt = new Date();
    client.lastHeartbeat = new Date();
    client.status = ClientStatus.RUNNING;
    clients.set(id, client);
    
    // Handle process events
    childProcess.on('error', (error) => {
      logger.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
      client.status = ClientStatus.ERROR;
      clients.set(id, client);
    });
    
    childProcess.on('exit', (code, signal) => {
      logger.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
      client.status = ClientStatus.STOPPED;
      client.pid = undefined;
      clients.set(id, client);
      clientProcesses.delete(id);
    });
    
    logger.info(`Client restarted: ${client.name} (${client.id}), PID: ${client.pid}`);
    res.status(200).json(client);
  } catch (error) {
    logger.error(`Error restarting client: ${error}`);
    res.status(500).json({ error: 'Failed to restart client' });
  }
};

// Remove a client
export const removeClient = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    // Stop client if running
    if (client.status === ClientStatus.RUNNING) {
      const childProcess = clientProcesses.get(id);
      if (childProcess) {
        childProcess.kill('SIGTERM');
      }
    }
    
    // Remove client
    clients.delete(id);
    clientProcesses.delete(id);
    
    logger.info(`Client removed: ${client.name} (${client.id})`);
    res.status(200).json({ success: true });
  } catch (error) {
    logger.error(`Error removing client: ${error}`);
    res.status(500).json({ error: 'Failed to remove client' });
  }
};

// Get client status
export const getClientStatus = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    res.status(200).json({
      id: client.id,
      name: client.name,
      type: client.type,
      status: client.status,
      pid: client.pid,
      startedAt: client.startedAt,
      lastHeartbeat: client.lastHeartbeat,
    });
  } catch (error) {
    logger.error(`Error getting client status: ${error}`);
    res.status(500).json({ error: 'Failed to get client status' });
  }
};

// Update client heartbeat
export const updateClientHeartbeat = (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = clients.get(id);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    client.lastHeartbeat = new Date();
    clients.set(id, client);
    
    res.status(200).json({ success: true });
  } catch (error) {
    logger.error(`Error updating client heartbeat: ${error}`);
    res.status(500).json({ error: 'Failed to update client heartbeat' });
  }
};

// Launch a client with specific type
export const launchClient = (req: Request, res: Response) => {
  try {
    const { type, name, apiKey } = req.body;
    
    if (!type || !name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Generate client ID
    const id = uuidv4();
    
    // Configure client based on type
    let config: ClientConfig;
    
    switch (type) {
      case ClientType.CLAUDE:
        config = {
          type: ClientType.CLAUDE,
          name,
          command: 'node',
          args: ['./clients/claude-client.js'],
          env: {
            ANTHROPIC_API_KEY: apiKey,
          },
          capabilities: ['text_generation', 'code_generation', 'reasoning'],
        };
        break;
        
      case ClientType.GPT:
        config = {
          type: ClientType.GPT,
          name,
          command: 'node',
          args: ['./clients/gpt-client.js'],
          env: {
            OPENAI_API_KEY: apiKey,
          },
          capabilities: ['text_generation', 'code_generation', 'reasoning'],
        };
        break;
        
      case ClientType.GEMINI:
        config = {
          type: ClientType.GEMINI,
          name,
          command: 'node',
          args: ['./clients/gemini-client.js'],
          env: {
            GOOGLE_API_KEY: apiKey,
          },
          capabilities: ['text_generation', 'code_generation', 'reasoning'],
        };
        break;
        
      case ClientType.ROOCODE:
        config = {
          type: ClientType.ROOCODE,
          name,
          command: 'node',
          args: ['./clients/roocode-client.js'],
          env: {
            ROOCODE_API_KEY: apiKey,
          },
          capabilities: ['code_generation', 'code_execution'],
        };
        break;
        
      default:
        return res.status(400).json({ error: 'Invalid client type' });
    }
    
    // Create client object
    const client: Client = {
      id,
      name,
      type: type as ClientType,
      status: ClientStatus.STOPPED,
      config,
    };
    
    // Store client
    clients.set(id, client);
    
    // Start client
    client.status = ClientStatus.STARTING;
    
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
    
    // Store process
    clientProcesses.set(id, childProcess);
    
    // Update client information
    client.pid = childProcess.pid;
    client.startedAt = new Date();
    client.lastHeartbeat = new Date();
    client.status = ClientStatus.RUNNING;
    clients.set(id, client);
    
    // Handle process events
    childProcess.on('error', (error) => {
      logger.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
      client.status = ClientStatus.ERROR;
      clients.set(id, client);
    });
    
    childProcess.on('exit', (code, signal) => {
      logger.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
      client.status = ClientStatus.STOPPED;
      client.pid = undefined;
      clients.set(id, client);
      clientProcesses.delete(id);
    });
    
    logger.info(`Client launched: ${client.name} (${client.id}), Type: ${client.type}, PID: ${client.pid}`);
    res.status(201).json(client);
  } catch (error) {
    logger.error(`Error launching client: ${error}`);
    res.status(500).json({ error: 'Failed to launch client' });
  }
};

// Clean up all clients on server shutdown
export const cleanupClients = () => {
  for (const [id, process] of clientProcesses.entries()) {
    try {
      process.kill('SIGTERM');
      logger.info(`Stopped client process: ${id}`);
    } catch (error) {
      logger.error(`Error stopping client process: ${id}: ${error}`);
    }
  }
};
