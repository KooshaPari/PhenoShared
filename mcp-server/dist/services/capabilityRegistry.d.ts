import { RedisClientType } from 'redis';
export interface Capability {
    name: string;
    description: string;
    category: string;
    version?: string;
    parameters?: Record<string, any>;
}
export interface AgentCapability {
    agent_id: string;
    capability: string;
    proficiency?: number;
    registered_at: string;
}
export declare class CapabilityRegistry {
    private redisClient;
    constructor(redisClient: RedisClientType);
    registerCapability(capability: Capability): Promise<boolean>;
    getCapability(name: string): Promise<Capability | null>;
    registerAgentCapability(agentCapability: AgentCapability): Promise<boolean>;
    getAgentCapabilities(agentId: string): Promise<string[]>;
    getAgentsWithCapability(capability: string): Promise<string[]>;
    getAgentsWithAllCapabilities(capabilities: string[]): Promise<string[]>;
    getAgentsWithAnyCapability(capabilities: string[]): Promise<string[]>;
    removeAgentCapability(agentId: string, capability: string): Promise<boolean>;
    getAllCapabilities(): Promise<Capability[]>;
    getCapabilitiesByCategory(category: string): Promise<Capability[]>;
}
export declare const createCapabilityRegistry: (redisClient: RedisClientType) => CapabilityRegistry;
