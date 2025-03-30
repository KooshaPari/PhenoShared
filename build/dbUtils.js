import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
// Adjust path assuming dbUtils.ts is in src/
const dbPath = path.resolve(path.dirname(__filename), '../db.json');
// --- Database Helpers ---
export async function readDb() {
    try {
        const data = await fs.readFile(dbPath, 'utf-8');
        const parsedData = JSON.parse(data);
        return {
            messages: parsedData.messages || [],
            threads: parsedData.threads || {},
            unread: parsedData.unread || {},
            registered_agents: parsedData.registered_agents || {}
        };
    }
    catch (error) {
        if (error.code === 'ENOENT') {
            console.warn(`Database file not found at ${dbPath}. Creating a new one.`);
            const defaultData = { messages: [], threads: {}, unread: {}, registered_agents: {} };
            await writeDb(defaultData);
            return defaultData;
        }
        console.error("Error reading DB:", error);
        return { messages: [], threads: {}, unread: {}, registered_agents: {} };
    }
}
export async function writeDb(data) {
    try {
        await fs.writeFile(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    }
    catch (error) {
        console.error("Error writing DB:", error);
    }
}
// --- Agent Management Functions (Moved from agents.ts) ---
export async function getAgent(agentId) {
    const db = await readDb();
    return db.registered_agents[agentId];
}
export async function getAllAgents(modelType, statuses, // Changed from single status to array
capabilities) {
    const db = await readDb();
    const allAgents = Object.values(db.registered_agents);
    return allAgents.filter((agent) => {
        if (!agent)
            return false;
        if (modelType && agent.model_type !== modelType)
            return false;
        // Check if agent status is one of the allowed statuses
        if (statuses && statuses.length > 0 && !statuses.includes(agent.status))
            return false;
        // Check if agent has ALL required capabilities
        if (capabilities && capabilities.length > 0) {
            if (!capabilities.every(cap => agent.capabilities.includes(cap))) {
                return false;
            }
        }
        return true;
    });
}
export async function updateAgentStatus(agentId, status, currentTask) {
    const db = await readDb();
    if (db.registered_agents[agentId]) {
        db.registered_agents[agentId].status = status;
        // Update task only if provided (allows setting task to null explicitly)
        if (currentTask !== undefined) {
            db.registered_agents[agentId].current_task = currentTask;
        }
        db.registered_agents[agentId].last_heartbeat = new Date().toISOString();
        await writeDb(db);
        console.log(`Agent ${agentId} status updated to ${status} ${currentTask !== undefined ? `(Task: ${currentTask ?? 'None'})` : ''}`);
        return true;
    }
    console.log(`Agent ${agentId} not found for status update.`);
    return false;
}
// --- Message Functions (Moved/Adapted from communication.ts) ---
export async function storeMessage(message) {
    const db = await readDb();
    const newMessage = {
        ...message,
        id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        timestamp: new Date().toISOString(),
    };
    db.messages.push(newMessage);
    // Update unread status
    const recipients = message.recipient_id ? [message.recipient_id] : message.recipient_ids || [];
    recipients.forEach(recipientId => {
        if (!db.unread[recipientId]) {
            db.unread[recipientId] = [];
        }
        // Avoid duplicate unread entries if somehow possible
        if (!db.unread[recipientId].includes(newMessage.id)) {
            db.unread[recipientId].push(newMessage.id);
        }
    });
    await writeDb(db);
    return newMessage;
}
