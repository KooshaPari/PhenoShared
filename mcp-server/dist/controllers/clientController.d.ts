import { Request, Response } from 'express';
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
    apiKey?: string;
    capabilities?: string[];
}
export declare const getAllClients: (req: Request, res: Response) => void;
export declare const getClientById: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const registerClient: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const startClient: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const stopClient: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const restartClient: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const removeClient: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const getClientStatus: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const updateClientHeartbeat: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const launchClient: (req: Request, res: Response) => Response<any, Record<string, any>>;
export declare const cleanupClients: () => void;
