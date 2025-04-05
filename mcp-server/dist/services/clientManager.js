"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientManager = exports.ClientStatus = exports.ClientType = void 0;
const child_process_1 = require("child_process");
const uuid_1 = require("uuid");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const logger_1 = __importDefault(require("../utils/logger"));
const events_1 = require("events");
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
// Client manager class
class ClientManager extends events_1.EventEmitter {
    constructor() {
        super();
        this.clients = new Map();
        this.restartCounts = new Map();
        this.healthCheckIntervals = new Map();
        logger_1.default.info('Client Manager initialized');
    }
    // Get all clients
    getClients() {
        return Array.from(this.clients.values());
    }
    // Get client by ID
    getClient(id) {
        return this.clients.get(id);
    }
    // Register a new client
    registerClient(config) {
        const id = (0, uuid_1.v4)();
        const client = {
            id,
            name: config.name,
            type: config.type,
            status: ClientStatus.STOPPED,
            config,
        };
        this.clients.set(id, client);
        this.restartCounts.set(id, 0);
        logger_1.default.info(`Client registered: ${client.name} (${client.id})`);
        return client;
    }
    // Start a client
    async startClient(id) {
        const client = this.clients.get(id);
        if (!client) {
            throw new Error(`Client not found: ${id}`);
        }
        if (client.status === ClientStatus.RUNNING) {
            logger_1.default.info(`Client already running: ${client.name} (${client.id})`);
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
            const childProcess = (0, child_process_1.spawn)(client.config.command, client.config.args, {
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
                logger_1.default.error(`Client process error: ${client.name} (${client.id}): ${error.message}`);
                client.status = ClientStatus.ERROR;
                this.emit('client:error', { client, error });
            });
            childProcess.on('exit', (code, signal) => {
                logger_1.default.info(`Client process exited: ${client.name} (${client.id}): code=${code}, signal=${signal}`);
                client.status = ClientStatus.STOPPED;
                client.process = undefined;
                client.pid = undefined;
                this.emit('client:exit', { client, code, signal });
                // Handle auto-restart
                if (client.config.autoRestart) {
                    const restartCount = this.restartCounts.get(id) || 0;
                    if (restartCount < (client.config.maxRestarts || 3)) {
                        logger_1.default.info(`Auto-restarting client: ${client.name} (${client.id}), attempt ${restartCount + 1}`);
                        this.restartCounts.set(id, restartCount + 1);
                        setTimeout(() => {
                            this.startClient(id).catch(error => {
                                logger_1.default.error(`Failed to restart client: ${client.name} (${client.id}): ${error.message}`);
                            });
                        }, client.config.restartDelay || 5000);
                    }
                    else {
                        logger_1.default.warn(`Maximum restart attempts reached for client: ${client.name} (${client.id})`);
                    }
                }
            });
            // Handle stdout and stderr
            childProcess.stdout?.on('data', (data) => {
                logger_1.default.debug(`[${client.name}] stdout: ${data.toString().trim()}`);
                this.emit('client:stdout', { client, data: data.toString() });
            });
            childProcess.stderr?.on('data', (data) => {
                logger_1.default.debug(`[${client.name}] stderr: ${data.toString().trim()}`);
                this.emit('client:stderr', { client, data: data.toString() });
            });
            // Setup health check if configured
            if (client.config.healthCheckEndpoint && client.config.healthCheckInterval) {
                this.setupHealthCheck(client);
            }
            // Update client in map
            this.clients.set(id, client);
            this.emit('client:started', { client });
            logger_1.default.info(`Client started: ${client.name} (${client.id}), PID: ${client.pid}`);
            return client;
        }
        catch (error) {
            logger_1.default.error(`Failed to start client: ${client.name} (${client.id}): ${error.message}`);
            client.status = ClientStatus.ERROR;
            this.clients.set(id, client);
            this.emit('client:error', { client, error });
            throw error;
        }
    }
    // Stop a client
    async stopClient(id) {
        const client = this.clients.get(id);
        if (!client) {
            throw new Error(`Client not found: ${id}`);
        }
        if (client.status !== ClientStatus.RUNNING || !client.process) {
            logger_1.default.info(`Client not running: ${client.name} (${client.id})`);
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
            await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    logger_1.default.warn(`Client stop timeout: ${client.name} (${client.id})`);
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
            logger_1.default.info(`Client stopped: ${client.name} (${client.id})`);
            return client;
        }
        catch (error) {
            logger_1.default.error(`Failed to stop client: ${client.name} (${client.id}): ${error.message}`);
            throw error;
        }
    }
    // Restart a client
    async restartClient(id) {
        try {
            await this.stopClient(id);
            return await this.startClient(id);
        }
        catch (error) {
            logger_1.default.error(`Failed to restart client: ${id}: ${error.message}`);
            throw error;
        }
    }
    // Remove a client
    async removeClient(id) {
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
        logger_1.default.info(`Client removed: ${client.name} (${client.id})`);
        return true;
    }
    // Setup health check for a client
    setupHealthCheck(client) {
        if (this.healthCheckIntervals.has(client.id)) {
            clearInterval(this.healthCheckIntervals.get(client.id));
        }
        const interval = setInterval(async () => {
            try {
                // Implement health check logic here
                // This could be an HTTP request to the client's health endpoint
                // or checking if the process is still running
                if (!client.process || client.process.killed) {
                    logger_1.default.warn(`Health check failed: ${client.name} (${client.id}) - Process not running`);
                    client.status = ClientStatus.ERROR;
                    this.emit('client:unhealthy', { client, reason: 'Process not running' });
                    return;
                }
                // Update last heartbeat
                client.lastHeartbeat = new Date();
                this.clients.set(client.id, client);
            }
            catch (error) {
                logger_1.default.error(`Health check error: ${client.name} (${client.id}): ${error.message}`);
                this.emit('client:unhealthy', { client, reason: error.message });
            }
        }, client.config.healthCheckInterval || 30000);
        this.healthCheckIntervals.set(client.id, interval);
    }
    // Load client configurations from a directory
    loadClientConfigs(configDir) {
        try {
            if (!fs_1.default.existsSync(configDir)) {
                logger_1.default.warn(`Client config directory not found: ${configDir}`);
                return;
            }
            const files = fs_1.default.readdirSync(configDir);
            const configFiles = files.filter(file => file.endsWith('.json'));
            for (const file of configFiles) {
                try {
                    const filePath = path_1.default.join(configDir, file);
                    const configData = fs_1.default.readFileSync(filePath, 'utf8');
                    const config = JSON.parse(configData);
                    this.registerClient(config);
                }
                catch (error) {
                    logger_1.default.error(`Failed to load client config from ${file}: ${error.message}`);
                }
            }
            logger_1.default.info(`Loaded ${this.clients.size} client configurations`);
        }
        catch (error) {
            logger_1.default.error(`Failed to load client configs: ${error.message}`);
        }
    }
    // Start all registered clients
    async startAllClients() {
        const clientIds = Array.from(this.clients.keys());
        logger_1.default.info(`Starting all ${clientIds.length} clients...`);
        for (const id of clientIds) {
            try {
                await this.startClient(id);
            }
            catch (error) {
                logger_1.default.error(`Failed to start client ${id}: ${error.message}`);
            }
        }
    }
    // Stop all running clients
    async stopAllClients() {
        const runningClients = Array.from(this.clients.values())
            .filter(client => client.status === ClientStatus.RUNNING)
            .map(client => client.id);
        logger_1.default.info(`Stopping all ${runningClients.length} running clients...`);
        for (const id of runningClients) {
            try {
                await this.stopClient(id);
            }
            catch (error) {
                logger_1.default.error(`Failed to stop client ${id}: ${error.message}`);
            }
        }
    }
}
// Export singleton instance
exports.clientManager = new ClientManager();
exports.default = exports.clientManager;
//# sourceMappingURL=clientManager.js.map