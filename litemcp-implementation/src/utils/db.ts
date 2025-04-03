import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

// Database file path
const DB_FILE = process.env.DB_FILE || path.join(process.cwd(), 'db.json');

// Initial database structure
const initialDb = {
  agents: {},
  messages: [],
  threads: [],
  transfers: [],
  unread: {},
  workflows: [],
  knowledge: {},
  fileLocks: {}
};

// Interface for database structure
export interface DbStructure {
  agents: Record<string, any>;
  messages: Array<any>;
  threads: Array<any>;
  transfers: Array<any>;
  unread: Record<string, string[]>;
  workflows: Array<any>;
  knowledge: Record<string, any>;
  fileLocks: Record<string, any>;
  [key: string]: any;
}

/**
 * Get database content
 * Creates the database file if it doesn't exist
 */
export async function getDb(): Promise<DbStructure> {
  try {
    // Check if file exists
    try {
      await fs.access(DB_FILE);
    } catch (err) {
      // File doesn't exist, create it with initial structure
      await fs.writeFile(DB_FILE, JSON.stringify(initialDb, null, 2));
      return { ...initialDb };
    }
    
    // Read and parse file
    const data = await fs.readFile(DB_FILE, 'utf8');
    const db = JSON.parse(data);
    
    // Ensure all expected properties exist
    Object.keys(initialDb).forEach(key => {
      if (!db[key]) {
        db[key] = initialDb[key];
      }
    });
    
    return db;
  } catch (error) {
    console.error('Error getting database:', error);
    throw error;
  }
}

/**
 * Update database content
 */
export async function updateDb(db: DbStructure): Promise<void> {
  try {
    // Create a backup before writing
    try {
      const backupFile = `${DB_FILE}.backup`;
      await fs.copyFile(DB_FILE, backupFile);
    } catch (err) {
      // Ignore backup error if file doesn't exist yet
    }
    
    // Write updated database
    await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
  } catch (error) {
    console.error('Error updating database:', error);
    throw error;
  }
}

/**
 * Get a unique identifier
 */
export function generateId(prefix = 'id'): string {
  return `${prefix}-${uuidv4()}`;
}

/**
 * Lock database for writing
 * This is a simplified implementation without actual file locking
 * In a production environment, use proper database transactions
 */
export async function lockDb(): Promise<string> {
  const lockId = uuidv4();
  const lockFile = `${DB_FILE}.lock`;
  
  try {
    await fs.writeFile(lockFile, lockId);
    return lockId;
  } catch (error) {
    console.error('Error locking database:', error);
    throw error;
  }
}

/**
 * Release database lock
 */
export async function unlockDb(lockId: string): Promise<boolean> {
  const lockFile = `${DB_FILE}.lock`;
  
  try {
    const currentLockId = await fs.readFile(lockFile, 'utf8');
    
    if (currentLockId !== lockId) {
      return false;
    }
    
    await fs.unlink(lockFile);
    return true;
  } catch (error) {
    console.error('Error unlocking database:', error);
    return false;
  }
}

/**
 * Transaction wrapper for database operations
 */
export async function dbTransaction<T>(
  operation: (db: DbStructure) => Promise<T>
): Promise<T> {
  const lockId = await lockDb();
  
  try {
    const db = await getDb();
    const result = await operation(db);
    await updateDb(db);
    await unlockDb(lockId);
    return result;
  } catch (error) {
    await unlockDb(lockId);
    throw error;
  }
}

/**
 * Clean up old data from the database
 */
export async function cleanupDb(options: {
  messageRetentionDays?: number;
  threadRetentionDays?: number;
}): Promise<void> {
  const {
    messageRetentionDays = 30,
    threadRetentionDays = 90
  } = options;
  
  await dbTransaction(async (db) => {
    const now = new Date();
    
    // Clean up old messages
    if (db.messages && db.messages.length > 0) {
      const messageCutoff = new Date(now);
      messageCutoff.setDate(messageCutoff.getDate() - messageRetentionDays);
      
      db.messages = db.messages.filter(msg => {
        if (!msg.timestamp) return true;
        return new Date(msg.timestamp) >= messageCutoff;
      });
    }
    
    // Clean up old threads
    if (db.threads && db.threads.length > 0) {
      const threadCutoff = new Date(now);
      threadCutoff.setDate(threadCutoff.getDate() - threadRetentionDays);
      
      db.threads = db.threads.filter(thread => {
        if (!thread.created_at) return true;
        return new Date(thread.created_at) >= threadCutoff;
      });
    }
    
    return 'cleanup completed';
  });
}
