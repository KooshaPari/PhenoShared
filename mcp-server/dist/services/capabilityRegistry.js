"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCapabilityRegistry = exports.CapabilityRegistry = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
// Capability Registry class
class CapabilityRegistry {
    constructor(redisClient) {
        this.redisClient = redisClient;
        logger_1.default.info('Capability Registry initialized');
    }
    // Register a capability
    async registerCapability(capability) {
        try {
            // Store capability in Redis
            await this.redisClient.hSet(`capability:${capability.name}`, capability);
            // Add capability to category set
            await this.redisClient.sAdd(`capability:category:${capability.category}`, capability.name);
            logger_1.default.info(`Capability registered: ${capability.name}`);
            return true;
        }
        catch (error) {
            logger_1.default.error(`Error registering capability: ${error}`);
            return false;
        }
    }
    // Get a capability by name
    async getCapability(name) {
        const capability = await this.redisClient.hGetAll(`capability:${name}`);
        if (!capability || Object.keys(capability).length === 0) {
            return null;
        }
        // Parse parameters if they exist
        if (capability.parameters) {
            capability.parameters = JSON.parse(capability.parameters);
        }
        return capability;
    }
    // Register agent capability
    async registerAgentCapability(agentCapability) {
        try {
            // Check if capability exists
            const capability = await this.getCapability(agentCapability.capability);
            if (!capability) {
                logger_1.default.warn(`Capability not found: ${agentCapability.capability}`);
                return false;
            }
            // Store agent capability in Redis
            await this.redisClient.hSet(`agent:capability:${agentCapability.agent_id}:${agentCapability.capability}`, {
                agent_id: agentCapability.agent_id,
                capability: agentCapability.capability,
                proficiency: agentCapability.proficiency || 1,
                registered_at: agentCapability.registered_at || new Date().toISOString(),
            });
            // Add capability to agent's capability set
            await this.redisClient.sAdd(`agent:capabilities:${agentCapability.agent_id}`, agentCapability.capability);
            // Add agent to capability's agent set
            await this.redisClient.sAdd(`capability:agents:${agentCapability.capability}`, agentCapability.agent_id);
            logger_1.default.info(`Agent capability registered: ${agentCapability.agent_id} - ${agentCapability.capability}`);
            return true;
        }
        catch (error) {
            logger_1.default.error(`Error registering agent capability: ${error}`);
            return false;
        }
    }
    // Get agent capabilities
    async getAgentCapabilities(agentId) {
        return await this.redisClient.sMembers(`agent:capabilities:${agentId}`);
    }
    // Get agents with capability
    async getAgentsWithCapability(capability) {
        return await this.redisClient.sMembers(`capability:agents:${capability}`);
    }
    // Get agents with all capabilities
    async getAgentsWithAllCapabilities(capabilities) {
        if (capabilities.length === 0) {
            return [];
        }
        // Get agents for first capability
        const agentsWithFirstCapability = await this.getAgentsWithCapability(capabilities[0]);
        if (capabilities.length === 1) {
            return agentsWithFirstCapability;
        }
        // Filter agents that have all capabilities
        const result = [];
        for (const agentId of agentsWithFirstCapability) {
            const agentCapabilities = await this.getAgentCapabilities(agentId);
            // Check if agent has all required capabilities
            const hasAllCapabilities = capabilities.every(capability => agentCapabilities.includes(capability));
            if (hasAllCapabilities) {
                result.push(agentId);
            }
        }
        return result;
    }
    // Get agents with any capability
    async getAgentsWithAnyCapability(capabilities) {
        if (capabilities.length === 0) {
            return [];
        }
        const agentSets = await Promise.all(capabilities.map(capability => this.getAgentsWithCapability(capability)));
        // Combine all agent sets and remove duplicates
        return [...new Set(agentSets.flat())];
    }
    // Remove agent capability
    async removeAgentCapability(agentId, capability) {
        try {
            // Remove agent capability from Redis
            await this.redisClient.del(`agent:capability:${agentId}:${capability}`);
            // Remove capability from agent's capability set
            await this.redisClient.sRem(`agent:capabilities:${agentId}`, capability);
            // Remove agent from capability's agent set
            await this.redisClient.sRem(`capability:agents:${capability}`, agentId);
            logger_1.default.info(`Agent capability removed: ${agentId} - ${capability}`);
            return true;
        }
        catch (error) {
            logger_1.default.error(`Error removing agent capability: ${error}`);
            return false;
        }
    }
    // Get all capabilities
    async getAllCapabilities() {
        const capabilityKeys = await this.redisClient.keys('capability:*');
        const capabilities = [];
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
    async getCapabilitiesByCategory(category) {
        const capabilityNames = await this.redisClient.sMembers(`capability:category:${category}`);
        const capabilities = [];
        for (const name of capabilityNames) {
            const capability = await this.getCapability(name);
            if (capability) {
                capabilities.push(capability);
            }
        }
        return capabilities;
    }
}
exports.CapabilityRegistry = CapabilityRegistry;
// Export singleton instance
const createCapabilityRegistry = (redisClient) => {
    return new CapabilityRegistry(redisClient);
};
exports.createCapabilityRegistry = createCapabilityRegistry;
//# sourceMappingURL=capabilityRegistry.js.map