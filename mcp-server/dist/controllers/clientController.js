"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanupClients = exports.launchClient = exports.updateClientHeartbeat = exports.getClientStatus = exports.removeClient = exports.restartClient = exports.stopClient = exports.startClient = exports.registerClient = exports.getClientById = exports.getAllClients = exports.ClientStatus = exports.ClientType = void 0;
const uuid_1 = require("uuid");
const child_process_1 = require("child_process");
const logger_1 = __importDefault(require("../utils/logger"));
// Client types
var ClientType;
(function (ClientType) {
    ClientType["CLAUDE"] = "claude";
    ClientType["GPT"] = "gpt";
    ClientType["GEMINI"] = "gemini";
    ClientType["ROOCODE"] = "roocode";
    ClientType["CUSTOM"] = "custom";
})(ClientType || (exports.ClientType = ClientType = {}));
// Client status
var ClientStatus;
(function (ClientStatus) {
    ClientStatus["STARTING"] = "starting";
    ClientStatus["RUNNING"] = "running";
    ClientStatus["STOPPED"] = "stopped";
    ClientStatus["ERROR"] = "error";
})(ClientStatus || (exports.ClientStatus = ClientStatus = {}));
// Store clients in memory
const clients = new Map();
const clientProcesses = new Map();
// Get all clients
const getAllClients = (req, res) => {
    try {
        const clientList = Array.from(clients.values());
        res.status(200).json(clientList);
    }
    catch (error) {
        logger_1.default.error(`Error getting clients: ${error}`);
        res.status(500).json({ error: 'Failed to get clients' });
    }
};
exports.getAllClients = getAllClients;
// Get client by ID
const getClientById = (req, res) => {
    try {
        const { id } = req.params;
        const client = clients.get(id);
        if (!client) {
            return res.status(404).json({ error: 'Client not found' });
        }
        res.status(200).json(client);
    }
    catch (error) {
        logger_1.default.error(`Error getting client: ${error}`);
        res.status(500).json({ error: 'Failed to get client' });
    }
};
exports.getClientById = getClientById;
// Register a new client
const registerClient = (req, res) => {
    try {
        const config = req.body;
        // Validate required fields
        if (!config.type || !config.name || !config.command) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        // Generate client ID
        const id = (0, uuid_1.v4)();
        // Create client object
        const client = {
            id,
            name: config.name,
            type: config.type,
            status: ClientStatus.STOPPED,
            config,
        };
        // Store client
        clients.set(id, client);
        logger_1.default.info(`Client registered: ${client.name} (${client.id})`);
        res.status(201).json(client);
    }
    catch (error) {
        logger_1.default.error(`Error registering client: ${error}`);
        res.status(500).json({ error: 'Failed to register client' });
    }
};
exports.registerClient = registerClient;
// Start a client
const startClient = (req, res) => {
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
        const childProcess = (0, child_process_1.spawn)(client.config.command, client.config.args, {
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
            logger_1.default.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
            client.status = ClientStatus.ERROR;
            clients.set(id, client);
        });
        childProcess.on('exit', (code, signal) => {
            logger_1.default.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
            client.status = ClientStatus.STOPPED;
            client.pid = undefined;
            clients.set(id, client);
            clientProcesses.delete(id);
        });
        // Handle stdout and stderr
        childProcess.stdout?.on('data', (data) => {
            logger_1.default.debug(`[${client.name}] stdout: ${data.toString().trim()}`);
        });
        childProcess.stderr?.on('data', (data) => {
            logger_1.default.debug(`[${client.name}] stderr: ${data.toString().trim()}`);
        });
        logger_1.default.info(`Client started: ${client.name} (${client.id}), PID: ${client.pid}`);
        res.status(200).json(client);
    }
    catch (error) {
        logger_1.default.error(`Error starting client: ${error}`);
        res.status(500).json({ error: 'Failed to start client' });
    }
};
exports.startClient = startClient;
// Stop a client
const stopClient = (req, res) => {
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
        logger_1.default.info(`Client stopped: ${client.name} (${client.id})`);
        res.status(200).json(client);
    }
    catch (error) {
        logger_1.default.error(`Error stopping client: ${error}`);
        res.status(500).json({ error: 'Failed to stop client' });
    }
};
exports.stopClient = stopClient;
// Restart a client
const restartClient = (req, res) => {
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
        const childProcess = (0, child_process_1.spawn)(client.config.command, client.config.args, {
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
            logger_1.default.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
            client.status = ClientStatus.ERROR;
            clients.set(id, client);
        });
        childProcess.on('exit', (code, signal) => {
            logger_1.default.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
            client.status = ClientStatus.STOPPED;
            client.pid = undefined;
            clients.set(id, client);
            clientProcesses.delete(id);
        });
        logger_1.default.info(`Client restarted: ${client.name} (${client.id}), PID: ${client.pid}`);
        res.status(200).json(client);
    }
    catch (error) {
        logger_1.default.error(`Error restarting client: ${error}`);
        res.status(500).json({ error: 'Failed to restart client' });
    }
};
exports.restartClient = restartClient;
// Remove a client
const removeClient = (req, res) => {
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
        logger_1.default.info(`Client removed: ${client.name} (${client.id})`);
        res.status(200).json({ success: true });
    }
    catch (error) {
        logger_1.default.error(`Error removing client: ${error}`);
        res.status(500).json({ error: 'Failed to remove client' });
    }
};
exports.removeClient = removeClient;
// Get client status
const getClientStatus = (req, res) => {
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
    }
    catch (error) {
        logger_1.default.error(`Error getting client status: ${error}`);
        res.status(500).json({ error: 'Failed to get client status' });
    }
};
exports.getClientStatus = getClientStatus;
// Update client heartbeat
const updateClientHeartbeat = (req, res) => {
    try {
        const { id } = req.params;
        const client = clients.get(id);
        if (!client) {
            return res.status(404).json({ error: 'Client not found' });
        }
        client.lastHeartbeat = new Date();
        clients.set(id, client);
        res.status(200).json({ success: true });
    }
    catch (error) {
        logger_1.default.error(`Error updating client heartbeat: ${error}`);
        res.status(500).json({ error: 'Failed to update client heartbeat' });
    }
};
exports.updateClientHeartbeat = updateClientHeartbeat;
// Launch a client with specific type
const launchClient = (req, res) => {
    try {
        const { type, name, apiKey } = req.body;
        if (!type || !name) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        // Generate client ID
        const id = (0, uuid_1.v4)();
        // Configure client based on type
        let config;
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
        const client = {
            id,
            name,
            type: type,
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
        const childProcess = (0, child_process_1.spawn)(client.config.command, client.config.args, {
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
            logger_1.default.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
            client.status = ClientStatus.ERROR;
            clients.set(id, client);
        });
        childProcess.on('exit', (code, signal) => {
            logger_1.default.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
            client.status = ClientStatus.STOPPED;
            client.pid = undefined;
            clients.set(id, client);
            clientProcesses.delete(id);
        });
        logger_1.default.info(`Client launched: ${client.name} (${client.id}), Type: ${client.type}, PID: ${client.pid}`);
        res.status(201).json(client);
    }
    catch (error) {
        logger_1.default.error(`Error launching client: ${error}`);
        res.status(500).json({ error: 'Failed to launch client' });
    }
};
exports.launchClient = launchClient;
// Clean up all clients on server shutdown
const cleanupClients = () => {
    for (const [id, process] of clientProcesses.entries()) {
        try {
            process.kill('SIGTERM');
            logger_1.default.info(`Stopped client process: ${id}`);
        }
        catch (error) {
            logger_1.default.error(`Error stopping client process: ${id}: ${error}`);
        }
    }
};
exports.cleanupClients = cleanupClients;
//# sourceMappingURL=clientController.js.map