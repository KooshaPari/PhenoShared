import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { readDb, writeDb, FileLock } from "../dbUtils.js";

// --- Zod Schemas ---

const AcquireLockInputSchema = z.object({
    agent_id: z.string().describe("The unique ID of the agent requesting the lock."),
    file_path: z.string().describe("The absolute path of the file to lock."),
    // timeout_ms: z.number().optional().describe("Optional: Milliseconds to wait if the file is already locked by another agent."), // Timeout logic requires sleep tool integration, deferring for now
});
type AcquireLockInput = z.infer<typeof AcquireLockInputSchema>;

const ReleaseLockInputSchema = z.object({
    agent_id: z.string().describe("The unique ID of the agent releasing the lock."),
    file_path: z.string().describe("The absolute path of the file to unlock."),
});
type ReleaseLockInput = z.infer<typeof ReleaseLockInputSchema>;

const CheckLockInputSchema = z.object({
    file_path: z.string().describe("The absolute path of the file to check."),
});
type CheckLockInput = z.infer<typeof CheckLockInputSchema>;


/**
 * Register file locking tools.
 */
export function registerFileLockingTools(server: McpServer) {

    server.tool(
        'acquire_file_lock',
        AcquireLockInputSchema.shape,
        async ({ agent_id, file_path }: AcquireLockInput) => {
            const db = await readDb();
            const now = new Date().toISOString();
            const existingLock = db.file_locks?.[file_path];

            if (!existingLock) {
                // File not locked, acquire it
                db.file_locks[file_path] = { agent_id, timestamp: now };
                await writeDb(db);
                console.log(`Agent ${agent_id} acquired lock for file: ${file_path}`);
                return {
                    content: [{ type: 'text', text: `Successfully acquired lock for ${file_path}.` }],
                    data: { locked: true, agent_id: agent_id, timestamp: now }
                };
            } else if (existingLock.agent_id === agent_id) {
                // Already locked by the same agent, refresh timestamp
                existingLock.timestamp = now;
                await writeDb(db);
                 console.log(`Agent ${agent_id} refreshed lock for file: ${file_path}`);
                return {
                    content: [{ type: 'text', text: `Refreshed existing lock for ${file_path}.` }],
                    data: { locked: true, agent_id: agent_id, timestamp: now }
                };
            } else {
                // Locked by another agent
                console.log(`Agent ${agent_id} failed to acquire lock for ${file_path} (locked by ${existingLock.agent_id}).`);
                 // TODO: Implement wait logic using sleep tool if timeout_ms is provided
                throw new McpError(
                    ErrorCode.InvalidRequest, // Or a custom error code?
                    `File ${file_path} is currently locked by agent ${existingLock.agent_id} since ${existingLock.timestamp}.`
                );
            }
        }
    );

    server.tool(
        'release_file_lock',
        ReleaseLockInputSchema.shape,
        async ({ agent_id, file_path }: ReleaseLockInput) => {
            const db = await readDb();
            const existingLock = db.file_locks?.[file_path];

            if (!existingLock) {
                 console.log(`Agent ${agent_id} attempted to release lock for unlocked file: ${file_path}`);
                return {
                    content: [{ type: 'text', text: `File ${file_path} was not locked.` }],
                    data: { released: false, reason: "File not locked" }
                };
            } else if (existingLock.agent_id === agent_id) {
                // Locked by the requesting agent, release it
                delete db.file_locks[file_path];
                await writeDb(db);
                console.log(`Agent ${agent_id} released lock for file: ${file_path}`);
                return {
                    content: [{ type: 'text', text: `Successfully released lock for ${file_path}.` }],
                    data: { released: true }
                };
            } else {
                // Locked by another agent
                console.log(`Agent ${agent_id} failed to release lock for ${file_path} (locked by ${existingLock.agent_id}).`);
                 throw new McpError(
                    ErrorCode.InvalidRequest, // Or a custom error code?
                    `Cannot release lock for ${file_path}. It is held by agent ${existingLock.agent_id}.`
                );
            }
        }
    );

     server.tool(
        'check_file_lock',
        CheckLockInputSchema.shape,
        async ({ file_path }: CheckLockInput) => {
            const db = await readDb();
            const lockInfo = db.file_locks?.[file_path];

            if (lockInfo) {
                return {
                    content: [{ type: 'text', text: `File ${file_path} is locked by ${lockInfo.agent_id} since ${lockInfo.timestamp}.` }],
                    data: { locked: true, ...lockInfo }
                };
            } else {
                 return {
                    content: [{ type: 'text', text: `File ${file_path} is not locked.` }],
                    data: { locked: false }
                };
            }
        }
    );
}
