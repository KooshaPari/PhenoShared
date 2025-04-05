import { ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
export declare enum ClientType {
    CLAUDE = "claude",
    GPT = "gpt",
    GEMINI = "gemini",
    ROOCODE = "roocode",
    CUSTOM = "custom"
}
export declare enum ClientStatus {
    STARTING = "starting",
    RUNNING = "running",
    STOPPED = "stopped",
    ERROR = "error"
}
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
declare class ClientManager extends EventEmitter {
    private clients;
    private restartCounts;
    private healthCheckIntervals;
    constructor();
    getClients(): Client[];
    getClient(id: string): Client | undefined;
    registerClient(config: ClientConfig): Client;
    startClient(id: string): Promise<Client>;
    stopClient(id: string): Promise<Client>;
    restartClient(id: string): Promise<Client>;
    removeClient(id: string): Promise<boolean>;
    private setupHealthCheck;
    loadClientConfigs(configDir: string): void;
    startAllClients(): Promise<void>;
    stopAllClients(): Promise<void>;
}
export declare const clientManager: ClientManager;
export default clientManager;
