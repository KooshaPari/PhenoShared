import { RedisClientType } from 'redis';
import logger from '../utils/logger';

// Capability interface
export interface Capability {
  name: string;
  description: string;
  category: string;
  version?: string;
  parameters?: Record<string, any>;
}

// Agent capability registration
export interface AgentCapability {
  agent_id: string;
  capability: string;
  proficiency?: number; // 0-1 scale
  registered_at: string;
}

// Capability Registry class
export class CapabilityRegistry {
  private redisClient: RedisClientType;
  
  constructor(redisClient: RedisClientType) {
    this.redisClient = redisClient;
    logger.info('Capability Registry initialized');
  }
  
  // Register a capability
  public async registerCapability(capability: Capability): Promise<boolean> {
    try {
      // Store capability in Redis
      await this.redisClient.hSet(`capability:${capability.name}`, capability as any);
      
      // Add capability to category set
      await this.redisClient.sAdd(`capability:category:${capability.category}`, capability.name);
      
      logger.info(`Capability registered: ${capability.name}`);
      return true;
    } catch (error) {
      logger.error(`Error registering capability: ${error}`);
      return false;
    }
  }
  
  // Get a capability by name
  public async getCapability(name: string): Promise<Capability | null> {
    const capability = await this.redisClient.hGetAll(`capability:${name}`);
    
    if (!capability || Object.keys(capability).length === 0) {
      return null;
    }
    
    // Parse parameters if they exist
    if (capability.parameters) {
      capability.parameters = JSON.parse(capability.parameters as string);
    }
    
    return capability as unknown as Capability;
  }
  
  // Register agent capability
  public async registerAgentCapability(agentCapability: AgentCapability): Promise<boolean> {
    try {
      // Check if capability exists
      const capability = await this.getCapability(agentCapability.capability);
      
      if (!capability) {
        logger.warn(`Capability not found: ${agentCapability.capability}`);
        return false;
      }
      
      // Store agent capability in Redis
      await this.redisClient.hSet(
        `agent:capability:${agentCapability.agent_id}:${agentCapability.capability}`,
        {
          agent_id: agentCapability.agent_id,
          capability: agentCapability.capability,
          proficiency: agentCapability.proficiency || 1,
          registered_at: agentCapability.registered_at || new Date().toISOString(),
        }
      );
      
      // Add capability to agent's capability set
      await this.redisClient.sAdd(`agent:capabilities:${agentCapability.agent_id}`, agentCapability.capability);
      
      // Add agent to capability's agent set
      await this.redisClient.sAdd(`capability:agents:${agentCapability.capability}`, agentCapability.agent_id);
      
      logger.info(`Agent capability registered: ${agentCapability.agent_id} - ${agentCapability.capability}`);
      return true;
    } catch (error) {
      logger.error(`Error registering agent capability: ${error}`);
      return false;
    }
  }
  
  // Get agent capabilities
  public async getAgentCapabilities(agentId: string): Promise<string[]> {
    return await this.redisClient.sMembers(`agent:capabilities:${agentId}`);
  }
  
  // Get agents with capability
  public async getAgentsWithCapability(capability: string): Promise<string[]> {
    return await this.redisClient.sMembers(`capability:agents:${capability}`);
  }
  
  // Get agents with all capabilities
  public async getAgentsWithAllCapabilities(capabilities: string[]): Promise<string[]> {
    if (capabilities.length === 0) {
      return [];
    }
    
    // Get agents for first capability
    const agentsWithFirstCapability = await this.getAgentsWithCapability(capabilities[0]);
    
    if (capabilities.length === 1) {
      return agentsWithFirstCapability;
    }
    
    // Filter agents that have all capabilities
    const result: string[] = [];
    
    for (const agentId of agentsWithFirstCapability) {
      const agentCapabilities = await this.getAgentCapabilities(agentId);
      
      // Check if agent has all required capabilities
      const hasAllCapabilities = capabilities.every(capability => 
        agentCapabilities.includes(capability)
      );
      
      if (hasAllCapabilities) {
        result.push(agentId);
      }
    }
    
    return result;
  }
  
  // Get agents with any capability
  public async getAgentsWithAnyCapability(capabilities: string[]): Promise<string[]> {
    if (capabilities.length === 0) {
      return [];
    }
    
    const agentSets = await Promise.all(
      capabilities.map(capability => this.getAgentsWithCapability(capability))
    );
    
    // Combine all agent sets and remove duplicates
    return [...new Set(agentSets.flat())];
  }
  
  // Remove agent capability
  public async removeAgentCapability(agentId: string, capability: string): Promise<boolean> {
    try {
      // Remove agent capability from Redis
      await this.redisClient.del(`agent:capability:${agentId}:${capability}`);
      
      // Remove capability from agent's capability set
      await this.redisClient.sRem(`agent:capabilities:${agentId}`, capability);
      
      // Remove agent from capability's agent set
      await this.redisClient.sRem(`capability:agents:${capability}`, agentId);
      
      logger.info(`Agent capability removed: ${agentId} - ${capability}`);
      return true;
    } catch (error) {
      logger.error(`Error removing agent capability: ${error}`);
      return false;
    }
  }
  
  // Get all capabilities
  public async getAllCapabilities(): Promise<Capability[]> {
    const capabilityKeys = await this.redisClient.keys('capability:*');
    const capabilities: Capability[] = [];
    
    for (const key of capabilityKeys) {
      // Skip category keys
      if (key.startsWith('capability:category:') || key.startsWith('capability:agents:')) {
        continue;
      }
      
      const capabilityName = key.replace('capability:', '');
      const capability = await this.getCapability(capabilityName);
      
      if (capability) {
        capabilities.push(capability);
      }
    }
    
    return capabilities;
  }
  
  // Get capabilities by category
  public async getCapabilitiesByCategory(category: string): Promise<Capability[]> {
    const capabilityNames = await this.redisClient.sMembers(`capability:category:${category}`);
    const capabilities: Capability[] = [];
    
    for (const name of capabilityNames) {
      const capability = await this.getCapability(name);
      
      if (capability) {
        capabilities.push(capability);
      }
    }
    
    return capabilities;
  }
}

// Export singleton instance
export const createCapabilityRegistry = (redisClient: RedisClientType): CapabilityRegistry => {
  return new CapabilityRegistry(redisClient);
};
