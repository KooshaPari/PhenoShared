import { Request, Response, NextFunction } from 'express';
export declare const getAllAgents: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const getAgentById: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
export declare const createAgent: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const updateAgent: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
export declare const deleteAgent: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
export declare const updateAgentStatus: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
export declare const getAgentStatus: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
export declare const updateAgentHeartbeat: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>>>;
