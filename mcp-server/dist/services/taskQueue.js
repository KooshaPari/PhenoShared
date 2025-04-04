"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTaskQueue = exports.TaskQueue = exports.TaskStatus = exports.TaskPriority = void 0;
const uuid_1 = require("uuid");
const logger_1 = __importDefault(require("../utils/logger"));
// Task priority levels
var TaskPriority;
(function (TaskPriority) {
    TaskPriority["HIGH"] = "high";
    TaskPriority["MEDIUM"] = "medium";
    TaskPriority["LOW"] = "low";
})(TaskPriority || (exports.TaskPriority = TaskPriority = {}));
// Task status
var TaskStatus;
(function (TaskStatus) {
    TaskStatus["PENDING"] = "pending";
    TaskStatus["IN_PROGRESS"] = "in_progress";
    TaskStatus["COMPLETED"] = "completed";
    TaskStatus["FAILED"] = "failed";
    TaskStatus["CANCELED"] = "canceled";
})(TaskStatus || (exports.TaskStatus = TaskStatus = {}));
// Task Queue class
class TaskQueue {
    constructor(redisClient) {
        this.redisClient = redisClient;
        logger_1.default.info('Task Queue initialized');
    }
    // Create a new task
    async createTask(taskData) {
        const taskId = taskData.id || `task-${(0, uuid_1.v4)()}`;
        const now = new Date().toISOString();
        const task = {
            id: taskId,
            title: taskData.title || 'Untitled Task',
            description: taskData.description || '',
            priority: taskData.priority || TaskPriority.MEDIUM,
            status: TaskStatus.PENDING,
            creator_id: taskData.creator_id || 'system',
            assignee_id: taskData.assignee_id,
            created_at: now,
            updated_at: now,
            dependencies: taskData.dependencies || [],
            required_capabilities: taskData.required_capabilities || [],
            deadline: taskData.deadline,
        };
        // Store task in Redis
        await this.redisClient.hSet(`task:${taskId}`, task);
        // Add task to queue based on priority
        await this.redisClient.zAdd(`tasks:queue:${task.priority}`, {
            score: Date.now(),
            value: taskId,
        });
        logger_1.default.info(`Task created: ${taskId}`);
        return task;
    }
    // Get a task by ID
    async getTask(taskId) {
        const task = await this.redisClient.hGetAll(`task:${taskId}`);
        if (!task || Object.keys(task).length === 0) {
            return null;
        }
        // Parse JSON fields
        if (task.dependencies) {
            task.dependencies = JSON.parse(task.dependencies);
        }
        if (task.required_capabilities) {
            task.required_capabilities = JSON.parse(task.required_capabilities);
        }
        if (task.result) {
            task.result = JSON.parse(task.result);
        }
        return task;
    }
    // Update a task
    async updateTask(taskId, updates) {
        const task = await this.getTask(taskId);
        if (!task) {
            return null;
        }
        const updatedTask = {
            ...task,
            ...updates,
            updated_at: new Date().toISOString(),
        };
        // Store updated task in Redis
        await this.redisClient.hSet(`task:${taskId}`, updatedTask);
        logger_1.default.info(`Task updated: ${taskId}`);
        return updatedTask;
    }
    // Assign a task to an agent
    async assignTask(taskId, agentId) {
        const task = await this.getTask(taskId);
        if (!task) {
            return null;
        }
        const updatedTask = {
            ...task,
            assignee_id: agentId,
            status: TaskStatus.IN_PROGRESS,
            updated_at: new Date().toISOString(),
        };
        // Store updated task in Redis
        await this.redisClient.hSet(`task:${taskId}`, updatedTask);
        // Remove task from queue
        await this.redisClient.zRem(`tasks:queue:${task.priority}`, taskId);
        // Add task to assigned list
        await this.redisClient.sAdd(`tasks:assigned:${agentId}`, taskId);
        logger_1.default.info(`Task assigned: ${taskId} to agent ${agentId}`);
        return updatedTask;
    }
    // Complete a task
    async completeTask(taskId, result) {
        const task = await this.getTask(taskId);
        if (!task) {
            return null;
        }
        const updatedTask = {
            ...task,
            status: TaskStatus.COMPLETED,
            result: result,
            updated_at: new Date().toISOString(),
        };
        // Store updated task in Redis
        await this.redisClient.hSet(`task:${taskId}`, updatedTask);
        // Remove task from assigned list if it was assigned
        if (task.assignee_id) {
            await this.redisClient.sRem(`tasks:assigned:${task.assignee_id}`, taskId);
        }
        // Add task to completed list
        await this.redisClient.sAdd('tasks:completed', taskId);
        logger_1.default.info(`Task completed: ${taskId}`);
        return updatedTask;
    }
    // Fail a task
    async failTask(taskId, error) {
        const task = await this.getTask(taskId);
        if (!task) {
            return null;
        }
        const updatedTask = {
            ...task,
            status: TaskStatus.FAILED,
            error: error,
            updated_at: new Date().toISOString(),
        };
        // Store updated task in Redis
        await this.redisClient.hSet(`task:${taskId}`, updatedTask);
        // Remove task from assigned list if it was assigned
        if (task.assignee_id) {
            await this.redisClient.sRem(`tasks:assigned:${task.assignee_id}`, taskId);
        }
        // Add task to failed list
        await this.redisClient.sAdd('tasks:failed', taskId);
        logger_1.default.info(`Task failed: ${taskId} - ${error}`);
        return updatedTask;
    }
    // Get next task from queue
    async getNextTask(priority) {
        let taskId;
        if (priority) {
            // Get next task from specific priority queue
            const result = await this.redisClient.zRange(`tasks:queue:${priority}`, 0, 0);
            taskId = result[0];
        }
        else {
            // Try to get task from high priority queue first, then medium, then low
            const highPriorityResult = await this.redisClient.zRange('tasks:queue:high', 0, 0);
            const mediumPriorityResult = await this.redisClient.zRange('tasks:queue:medium', 0, 0);
            const lowPriorityResult = await this.redisClient.zRange('tasks:queue:low', 0, 0);
            taskId = highPriorityResult[0] || mediumPriorityResult[0] || lowPriorityResult[0];
        }
        if (!taskId) {
            return null;
        }
        return this.getTask(taskId);
    }
    // Get tasks by status
    async getTasksByStatus(status) {
        const taskIds = [];
        switch (status) {
            case TaskStatus.PENDING:
                // Get all tasks from all priority queues
                const highPriorityTasks = await this.redisClient.zRange('tasks:queue:high', 0, -1);
                const mediumPriorityTasks = await this.redisClient.zRange('tasks:queue:medium', 0, -1);
                const lowPriorityTasks = await this.redisClient.zRange('tasks:queue:low', 0, -1);
                taskIds.push(...highPriorityTasks, ...mediumPriorityTasks, ...lowPriorityTasks);
                break;
            case TaskStatus.IN_PROGRESS:
                // Get all assigned tasks
                const assignedAgents = await this.redisClient.keys('tasks:assigned:*');
                for (const agentKey of assignedAgents) {
                    const agentTasks = await this.redisClient.sMembers(agentKey);
                    taskIds.push(...agentTasks);
                }
                break;
            case TaskStatus.COMPLETED:
                // Get all completed tasks
                taskIds.push(...await this.redisClient.sMembers('tasks:completed'));
                break;
            case TaskStatus.FAILED:
                // Get all failed tasks
                taskIds.push(...await this.redisClient.sMembers('tasks:failed'));
                break;
            case TaskStatus.CANCELED:
                // Get all canceled tasks
                taskIds.push(...await this.redisClient.sMembers('tasks:canceled'));
                break;
        }
        // Get task details for all task IDs
        const tasks = [];
        for (const taskId of taskIds) {
            const task = await this.getTask(taskId);
            if (task) {
                tasks.push(task);
            }
        }
        return tasks;
    }
    // Get tasks assigned to an agent
    async getTasksAssignedToAgent(agentId) {
        const taskIds = await this.redisClient.sMembers(`tasks:assigned:${agentId}`);
        const tasks = [];
        for (const taskId of taskIds) {
            const task = await this.getTask(taskId);
            if (task) {
                tasks.push(task);
            }
        }
        return tasks;
    }
    // Cancel a task
    async cancelTask(taskId) {
        const task = await this.getTask(taskId);
        if (!task) {
            return null;
        }
        const updatedTask = {
            ...task,
            status: TaskStatus.CANCELED,
            updated_at: new Date().toISOString(),
        };
        // Store updated task in Redis
        await this.redisClient.hSet(`task:${taskId}`, updatedTask);
        // Remove task from queue or assigned list
        if (task.status === TaskStatus.PENDING) {
            await this.redisClient.zRem(`tasks:queue:${task.priority}`, taskId);
        }
        else if (task.status === TaskStatus.IN_PROGRESS && task.assignee_id) {
            await this.redisClient.sRem(`tasks:assigned:${task.assignee_id}`, taskId);
        }
        // Add task to canceled list
        await this.redisClient.sAdd('tasks:canceled', taskId);
        logger_1.default.info(`Task canceled: ${taskId}`);
        return updatedTask;
    }
}
exports.TaskQueue = TaskQueue;
// Export singleton instance
const createTaskQueue = (redisClient) => {
    return new TaskQueue(redisClient);
};
exports.createTaskQueue = createTaskQueue;
//# sourceMappingURL=taskQueue.js.map