/**
 * @fileoverview Database utilities for reading and writing agent, message, thread,
 * workflow, project, goal, and lock data to a JSON file (db.json).
 * Includes functions for managing agent registration, status updates, and data cleanup.
 */
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod"; // Import Zod
// Import types needed for the Project interface enhancement
import { TeamStructure, AgentAssignment, AssignmentFailure } from "./types/project_initialization.js";
// Determine the directory of the current module
const __filename = fileURLToPath(import.meta.url);
// Adjust path assuming dbUtils.ts is in src/
const dbPath = path.resolve(path.dirname(__filename), "../db.json");

// --- Interfaces ---
/**
 * Represents the information stored for a registered agent.
 */
export interface AgentInfo {
	id: string;
	name: string;
	role: string;
	model_type: string;
	model_version: string;
	capabilities: string[];
	status: "available" | "working" | "idle" | "offline" | "error"; // Updated status enum
	current_task: string | null;
	registered_at: string;
	last_heartbeat: string;
	group?: string;
	progress_metric?: number;
	error_info?: string;
	current_plan_summary?: string | null;
}

// --- NEW: File Lock Interface ---
/**
 * Represents a lock held by an agent on a specific file path.
 */
export interface FileLock {
	agent_id: string;
	timestamp: string; // ISO timestamp when the lock was acquired
}

/**
 * Represents a message exchanged between agents or within a thread.
 */
export interface Message {
	id: string;
	sender_id: string;
	recipient_id?: string;
	recipient_ids?: string[];
	content: string;
	thread_id?: string;
	urgent: boolean;
	timestamp: string;
}

/**
 * Represents a communication thread involving multiple agents.
 */
export interface Thread {
	id: string;
	title: string;
	creator_id: string;
	participants: string[];
	created_at: string;
}

// --- NEW: Workflow Interfaces & Schemas ---

// Zod Schema for WorkflowStep Status
const WorkflowStepStatusEnum = z.enum([
	"pending",
	"in_progress",
	"completed",
	"failed",
]);

// Zod Schema for WorkflowStep
/**
 * Zod schema defining the structure and validation rules for a single step within a workflow.
 */
export const WorkflowStepSchema = z.object({
	step_id: z.string(),
	description: z.string(),
	assigned_role: z.string().optional(),
	assigned_agent_id: z.string().optional(),
	depends_on: z.array(z.string()).optional(),
	tool_to_call: z.string().optional(),
	tool_arguments: z.record(z.any()).optional(),
	status: WorkflowStepStatusEnum.optional().default("pending"),
	result: z.any().optional(),
	error: z.string().optional(),
	project_id: z.string().optional(),
	goal_id: z.string().optional(),
	external_task_id: z.string().optional(),
});
// Original WorkflowStep interface removed as type is inferred from Zod schema below
// Infer TypeScript type from Zod schema
/** Represents a single step within a workflow. Type inferred from Zod schema. */
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

// Zod Schema for Workflow Status
const WorkflowStatusEnum = z.enum([
	"pending", // Changed from 'draft' to align with step status
	"running",
	"completed",
	"failed",
	"archived" // Added archived status
]);

// Zod Schema for Workflow
/**
 * Zod schema defining the structure and validation rules for a workflow.
 */
export const WorkflowSchema = z.object({
	id: z.string(),
	name: z.string(),
	description: z.string().optional(),
	created_at: z.string().datetime(),
	creator_id: z.string(),
	steps: z.array(WorkflowStepSchema), // Use the WorkflowStep schema here
	status: WorkflowStatusEnum.optional().default("pending"),
	updated_at: z.string().datetime().optional(),
});

// Infer TypeScript type from Zod schema
/** Represents a defined workflow consisting of multiple steps. Type inferred from Zod schema. */
export type Workflow = z.infer<typeof WorkflowSchema>;

// Type is inferred from Zod schema above, original interface definition removed.
// Stray lines removed
// --- NEW: Project & Goal Interfaces ---
/**
 * Represents a specific goal or objective within a project.
 */
export interface Goal {
	id: string;
	name: string;
	description?: string;
	status: "backlog" | "todo" | "in_progress" | "done" | "blocked";
	parent_project_id?: string; // Link goal to a project
	workflow_ids?: string[]; // Link workflows contributing to this goal
	created_at: string;
	updated_at: string;
}

/**
 * Represents a project containing goals, agents, and other related information.
 */
export interface Project {
	id: string;
	name: string;
	description?: string;
	status: "planning" | "active" | "completed" | "on_hold" | "archived";
	lead_agent_id?: string;
	goal_ids?: string[]; // Link goals belonging to this project
	created_at: string;
	updated_at: string;
	// Add fields from project initialization plan
	methodology?: string;
	teamStructure?: TeamStructure;
	agentAssignments?: AgentAssignment[];
	assignmentFailures?: AssignmentFailure[];
}

// Updated DbData interface to include Projects and Goals
/**
 * Represents the overall structure of the data stored in db.json.
 */
export interface DbData {
	messages: Message[];
	threads: Thread[]; // Expect threads as an array
	unread: { [agentId: string]: string[] };
	registered_agents: { [agentId: string]: AgentInfo };
	workflows: { [workflowId: string]: Workflow };
	file_locks: { [filePath: string]: FileLock };
	projects: { [projectId: string]: Project }; // Add projects dictionary
	goals: { [goalId: string]: Goal }; // Add goals dictionary
}

// --- Database Helpers ---
/**
 * Reads the database file (db.json).
 * If the file doesn't exist, it creates a default structure.
 * It also handles initialization of missing top-level keys and ensures
 * 'threads' is an array and 'workflows', 'file_locks', 'projects', 'goals' are objects.
 * @returns A promise that resolves with the parsed database data.
 */
export async function readDb(): Promise<DbData> {
	let parsedData: any;
	try {
		const data = await fs.readFile(dbPath, "utf-8");
		parsedData = JSON.parse(data);
	} catch (error: any) {
		if (error.code === "ENOENT") {
			console.warn(`Database file not found at ${dbPath}. Creating a new one.`);
			// Add projects and goals to default data
			const defaultData: DbData = {
				messages: [],
				threads: [],
				unread: {},
				registered_agents: {},
				workflows: {},
				file_locks: {},
				projects: {},
				goals: {},
			};
			await writeDb(defaultData);
			return defaultData;
		}
		console.error("Error reading or parsing DB:", error);
		// Add projects and goals to default return
		return {
			messages: [],
			threads: [],
			unread: {},
			registered_agents: {},
			workflows: {},
			file_locks: {},
			projects: {},
			goals: {},
		};
	}

	// Initialize parts if missing
	parsedData.messages = parsedData.messages || [];
	parsedData.unread = parsedData.unread || {};
	parsedData.registered_agents = parsedData.registered_agents || {};
	parsedData.workflows = parsedData.workflows || {};
	parsedData.file_locks = parsedData.file_locks || {};
	parsedData.projects = parsedData.projects || {}; // Initialize projects
	parsedData.goals = parsedData.goals || {}; // Initialize goals

	// --- Convert threads object to array if necessary ---
	let threadsArray: Thread[] = [];
	if (
		typeof parsedData.threads === "object" &&
		parsedData.threads !== null &&
		!Array.isArray(parsedData.threads)
	) {
		console.warn(
			"Warning: db.data.threads is an object, converting to array during read."
		);
		threadsArray = Object.entries(parsedData.threads).map(
			([id, threadData]: [string, any]) => ({
				id: id,
				title: threadData?.title || "Untitled Thread",
				creator_id: threadData?.creator_id || "unknown",
				participants: Array.isArray(threadData?.participants)
					? threadData.participants
					: [],
				created_at: threadData?.created_at || new Date().toISOString(),
			})
		);
	} else if (Array.isArray(parsedData.threads)) {
		threadsArray = parsedData.threads; // Already an array
	} else {
		console.warn(
			"Warning: db.data.threads is not an array or object. Initializing as empty array."
		);
		threadsArray = []; // Default to empty array if invalid type
	}

	// Ensure workflows is an object (dictionary)
	if (
		typeof parsedData.workflows !== "object" ||
		parsedData.workflows === null ||
		Array.isArray(parsedData.workflows)
	) {
		console.warn(
			"Warning: db.data.workflows is not an object. Initializing as empty object."
		);
		parsedData.workflows = {};
	}

	return {
		messages: parsedData.messages,
		threads: threadsArray, // Return as array
		unread: parsedData.unread,
		registered_agents: parsedData.registered_agents,
		workflows: parsedData.workflows,
		file_locks: parsedData.file_locks,
		projects: parsedData.projects, // Return projects object
		goals: parsedData.goals, // Return goals object
	};
}

/**
 * Writes the provided data object to the database file (db.json).
 * Ensures 'threads' is an array and 'workflows', 'file_locks', 'projects', 'goals' are objects before writing.
 * @param data The database data object to write.
 * @returns A promise that resolves when the write operation is complete.
 */
export async function writeDb(data: DbData): Promise<void> {
	try {
		const dataToWrite = { ...data };
		// Ensure threads is an array before writing
		if (!Array.isArray(dataToWrite.threads)) {
			console.warn(
				"Warning: threads data was not an array before writing. Converting/Resetting to empty array."
			);
			dataToWrite.threads = [];
		}
		// Ensure workflows is an object before writing
		if (
			typeof dataToWrite.workflows !== "object" ||
			dataToWrite.workflows === null ||
			Array.isArray(dataToWrite.workflows)
		) {
			console.warn(
				"Warning: workflows data was not an object before writing. Resetting to empty object."
			);
			dataToWrite.workflows = {};
		}
		// Ensure file_locks is an object before writing
		if (
			typeof dataToWrite.file_locks !== "object" ||
			dataToWrite.file_locks === null ||
			Array.isArray(dataToWrite.file_locks)
		) {
			console.warn(
				"Warning: file_locks data was not an object before writing. Resetting to empty object."
			);
			dataToWrite.file_locks = {};
		}
		// Ensure projects is an object before writing
		if (
			typeof dataToWrite.projects !== "object" ||
			dataToWrite.projects === null ||
			Array.isArray(dataToWrite.projects)
		) {
			console.warn(
				"Warning: projects data was not an object before writing. Resetting to empty object."
			);
			dataToWrite.projects = {};
		}
		// Ensure goals is an object before writing
		if (
			typeof dataToWrite.goals !== "object" ||
			dataToWrite.goals === null ||
			Array.isArray(dataToWrite.goals)
		) {
			console.warn(
				"Warning: goals data was not an object before writing. Resetting to empty object."
			);
			dataToWrite.goals = {};
		}

		await fs.writeFile(dbPath, JSON.stringify(dataToWrite, null, 2), "utf-8");
	} catch (error) {
		console.error("Error writing DB:", error);
	}
}

// --- Agent Management Functions ---

// Helper function within dbUtils to handle agent registration logic
// Updated to handle new AgentInfo fields and set default status to "available"
/**
 * Registers a new agent or updates an existing agent's information in the database.
 * Sets status to 'available' on registration or update. Updates `last_heartbeat`.
 * @param agentData Partial agent information including at least the `id`. Required fields are enforced for new registrations.
 * @returns A promise that resolves with the full AgentInfo of the registered/updated agent.
 * @throws Error if required fields are missing for a new registration.
 */
async function _registerOrUpdateAgent(
	agentData: Partial<AgentInfo> & { id: string }
): Promise<AgentInfo> {
	const db = await readDb();
	const now = new Date().toISOString();
	const agentId = agentData.id;
	const existingAgent = db.registered_agents[agentId];

	if (existingAgent) {
		console.log(
			`Agent ${agentId} already registered. Updating details and status.`
		);
		db.registered_agents[agentId] = {
			...existingAgent,
			...agentData,
			status: "available", // Set default status to available on update/re-register
			current_task:
				agentData.current_task !== undefined
					? agentData.current_task
					: existingAgent.current_task,
			current_plan_summary:
				agentData.current_plan_summary !== undefined
					? agentData.current_plan_summary
					: existingAgent.current_plan_summary,
			progress_metric:
				agentData.progress_metric !== undefined
					? agentData.progress_metric
					: existingAgent.progress_metric,
			error_info:
				agentData.error_info !== undefined
					? agentData.error_info
					: existingAgent.error_info,
			group:
				agentData.group !== undefined ? agentData.group : existingAgent.group,
			last_heartbeat: now,
		};
	} else {
		if (
			!agentData.name ||
			!agentData.role ||
			!agentData.model_type ||
			!agentData.model_version ||
			!agentData.capabilities
		) {
			throw new Error(
				`Missing required fields for new agent registration: ${agentId}`
			);
		}
		db.registered_agents[agentId] = {
			id: agentId,
			name: agentData.name,
			role: agentData.role,
			model_type: agentData.model_type,
			model_version: agentData.model_version,
			capabilities: agentData.capabilities,
			status: "available", // Default status for new agent
			current_task: agentData.current_task ?? null,
			current_plan_summary: agentData.current_plan_summary ?? null,
			progress_metric: agentData.progress_metric,
			error_info: agentData.error_info,
			group: agentData.group,
			registered_at: now,
			last_heartbeat: now,
		};
	}

	await writeDb(db);
	console.log(`Agent ${agentId} registered/updated successfully.`);
	return db.registered_agents[agentId];
}
// Export the helper if it needs to be called from agents.ts directly
export { _registerOrUpdateAgent };

/**
 * Retrieves agent information by ID.
 * @param agentId The ID of the agent to retrieve.
 * @returns A promise that resolves with the AgentInfo or undefined if not found.
 */
export async function getAgent(
	agentId: string
): Promise<AgentInfo | undefined> {
	const db = await readDb();
	return db.registered_agents[agentId];
}

// Updated to accept role and group filters
/**
 * Retrieves a list of all registered agents, optionally filtered by various criteria.
 * @param modelType Optional filter by agent's model type.
 * @param statuses Optional array filter by agent status(es).
 * @param capabilities Optional array filter requiring agents to have ALL specified capabilities.
 * @param heartbeat_threshold_seconds Optional filter to include only agents with a recent heartbeat within this threshold.
 * @param role Optional filter by agent's role.
 * @param group Optional filter by agent's group.
 * @returns A promise that resolves with an array of matching AgentInfo objects.
 */
export async function getAllAgents(
	modelType?: string,
	statuses?: Array<AgentInfo["status"]>, // Note: This uses the new enum now
	capabilities?: string[],
	heartbeat_threshold_seconds?: number,
	role?: string, // Added role filter
	group?: string // Added group filter
): Promise<AgentInfo[]> {
	const db = await readDb();
	const allAgents = Object.values(db.registered_agents);
	const now = Date.now();

	return allAgents.filter((agent) => {
		if (!agent) return false;
		if (modelType && agent.model_type !== modelType) return false;
		if (role && agent.role !== role) return false;
		if (group && agent.group !== group) return false;
		// Ensure statuses filter uses the correct type
		if (statuses && statuses.length > 0 && !statuses.includes(agent.status))
			return false;
		if (capabilities && capabilities.length > 0) {
			if (!capabilities.every((cap) => agent.capabilities.includes(cap))) {
				return false;
			}
		}
		if (heartbeat_threshold_seconds !== undefined && agent.last_heartbeat) {
			const lastHeartbeatTime = new Date(agent.last_heartbeat).getTime();
			const thresholdMillis = heartbeat_threshold_seconds * 1000;
			if (now - lastHeartbeatTime > thresholdMillis) {
				return false;
			}
		}
		return true;
	});
}

// Updated to handle all new AgentInfo fields and the new status enum logic
/**
 * Updates the status and related fields of a specific agent.
 * Always updates the `last_heartbeat`.
 * Clears task, plan, progress, and error info when status becomes idle, available, or offline.
 * Clears error info when status becomes non-error/non-working.
 * @param agentId The ID of the agent to update.
 * @param status The new status for the agent.
 * @param currentTask Optional current task description (relevant for 'working' status).
 * @param currentPlanSummary Optional summary of the current plan (relevant for 'working' status).
 * @param progressMetric Optional progress metric (relevant for 'working' status).
 * @param errorInfo Optional error description (relevant for 'error' status).
 * @returns A promise that resolves with true if the agent was found and updated, false otherwise.
 */
export async function updateAgentStatus(
	agentId: string,
	status: AgentInfo["status"], // Uses the updated enum
	currentTask?: string | null,
	currentPlanSummary?: string | null,
	progressMetric?: number | null,
	errorInfo?: string | null
): Promise<boolean> {
	const db = await readDb();
	const agent = db.registered_agents[agentId];
	if (agent) {
		agent.status = status; // Set the new status
		agent.last_heartbeat = new Date().toISOString(); // Always update heartbeat

		// Conditionally update/clear fields based on the new status
		if (status === "working") {
			// If working, update task/plan/progress if provided, keep existing error info
			if (currentTask !== undefined) agent.current_task = currentTask;
			if (currentPlanSummary !== undefined)
				agent.current_plan_summary = currentPlanSummary;
			if (progressMetric !== undefined)
				agent.progress_metric = progressMetric ?? undefined;
			// Don't clear errorInfo when starting to work, it might be relevant
		} else if (status === "error") {
			// If error, update error info, keep task/plan/progress as they were when error occurred
			if (errorInfo !== undefined) agent.error_info = errorInfo ?? undefined;
		} else if (
			status === "idle" ||
			status === "available" ||
			status === "offline"
		) {
			// If idle, available, or offline, clear task-related fields and error info
			agent.current_task = null;
			agent.current_plan_summary = null;
			agent.progress_metric = undefined;
			agent.error_info = undefined; // Clear error when status becomes non-error/non-working
		}
		// If status is 'available', we might clear task/plan too, handled above

		await writeDb(db);
		console.log(
			`Agent ${agentId} status updated to ${status}. Task: ${
				agent.current_task ?? "None"
			}. Plan: ${agent.current_plan_summary ?? "None"}. Progress: ${
				agent.progress_metric ?? "N/A"
			}. Error: ${agent.error_info ?? "None"}`
		);
		return true;
	}
	console.log(`Agent ${agentId} not found for status update.`);
	return false;
}

// --- Message Functions ---

/**
 * Stores a new message in the database, assigning it a unique ID and timestamp.
 * Updates the unread message list for recipients.
 * @param message The message object to store (without id and timestamp).
 * @returns A promise that resolves with the newly created Message object including id and timestamp.
 */
export async function storeMessage(
	message: Omit<Message, "id" | "timestamp">
): Promise<Message> {
	const db = await readDb();
	const newMessage: Message = {
		...message,
		id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
		timestamp: new Date().toISOString(),
	};
	if (!Array.isArray(db.messages)) {
		db.messages = [];
	}
	db.messages.push(newMessage);

	const recipients = message.recipient_id
		? [message.recipient_id]
		: message.recipient_ids || [];
	recipients.forEach((recipientId) => {
		if (!db.unread[recipientId]) {
			db.unread[recipientId] = [];
		}
		if (!db.unread[recipientId].includes(newMessage.id)) {
			db.unread[recipientId].push(newMessage.id);
		}
	});

	await writeDb(db);
	return newMessage;
}

// --- Cleanup Functions ---

/**
 * Removes agents that haven't sent a heartbeat within the specified threshold.
 * @param inactivityThresholdSeconds The maximum allowed inactivity time in seconds.
 * @returns A promise that resolves with an array of IDs of the deleted agents.
 */
export async function cleanupInactiveAgents(
	inactivityThresholdSeconds: number
): Promise<string[]> {
	const db = await readDb();
	const now = Date.now();
	const agentsToDelete: string[] = [];
	let changesMade = false;

	for (const agentId in db.registered_agents) {
		const agent = db.registered_agents[agentId];
		if (agent.last_heartbeat) {
			const lastHeartbeatTime = new Date(agent.last_heartbeat).getTime();
			const timeDiffSeconds = (now - lastHeartbeatTime) / 1000;

			if (timeDiffSeconds > inactivityThresholdSeconds) {
				console.warn(
					`[DB Util] Marking agent ${agentId} for deletion due to inactivity (last heartbeat ${timeDiffSeconds.toFixed(
						0
					)}s ago).`
				);
				agentsToDelete.push(agentId);
			}
		} else {
			console.warn(
				`[DB Util] Agent ${agentId} has no last_heartbeat timestamp. Consider removing manually if stale.`
			);
			// Optionally, add logic here to delete agents with no heartbeat after a certain registration age
		}
	}

	if (agentsToDelete.length > 0) {
		agentsToDelete.forEach((agentId) => {
			delete db.registered_agents[agentId];
			// Clean up related data like unread messages
			if (db.unread && db.unread[agentId]) {
				delete db.unread[agentId];
				console.log(
					`[DB Util] Cleared unread messages for deleted agent ${agentId}.`
				);
			}
			// Optionally remove from threads if desired (can be complex)
		});
		changesMade = true;
	}

	if (changesMade) {
		await writeDb(db);
		console.log(
			`[DB Util] Inactive agent cleanup finished. Deleted ${
				agentsToDelete.length
			} agent(s): ${agentsToDelete.join(", ")}.`
		);
	} else {
		console.log("[DB Util] Inactive agent cleanup finished, no agents deleted.");
	}

	return agentsToDelete;
}

/**
 * Removes threads older than the specified threshold.
 * @param threadAgeThresholdSeconds The maximum allowed age for threads in seconds.
 * @returns A promise that resolves with an array of IDs of the deleted threads.
 */
export async function cleanupOldThreads(
	threadAgeThresholdSeconds: number
): Promise<string[]> {
	const db = await readDb();
	const now = Date.now();
	const threadsToDelete: string[] = [];
	const originalThreadCount = db.threads.length;
	const threadAgeThresholdMillis = threadAgeThresholdSeconds * 1000;
	let changesMade = false;

	db.threads = db.threads.filter((thread) => {
		if (thread.created_at) {
			const threadCreatedTime = new Date(thread.created_at).getTime();
			const ageMillis = now - threadCreatedTime;
			if (ageMillis > threadAgeThresholdMillis) {
				console.warn(
					`[DB Util] Marking old thread ${thread.id} (created ${thread.created_at}) for deletion.`
				);
				threadsToDelete.push(thread.id);
				// Consider deleting associated messages here if desired
				// db.messages = db.messages.filter(msg => msg.thread_id !== thread.id);
				return false; // Filter out this old thread
			}
		} else {
			console.warn(
				`[DB Util] Thread ${thread.id} has no created_at timestamp. Skipping cleanup for this thread.`
			);
		}
		return true; // Keep thread
	});

	if (threadsToDelete.length > 0) {
		changesMade = true;
		await writeDb(db);
		console.log(
			`[DB Util] Old thread cleanup finished. Deleted ${
				threadsToDelete.length
			} thread(s): ${threadsToDelete.join(", ")}.`
		);
	} else {
		console.log("[DB Util] Old thread cleanup finished, no threads deleted.");
	}

	return threadsToDelete;
}
