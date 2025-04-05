import { v4 as uuidv4 } from 'uuid';
import { RedisClientType } from 'redis';
import logger from '../utils/logger';

// Task priority levels
export enum TaskPriority {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

// Task status
export enum TaskStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELED = 'canceled',
}

// Task interface
export interface Task {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignee_id?: string;
  creator_id: string;
  created_at: string;
  updated_at: string;
  dependencies?: string[];
  required_capabilities?: string[];
  deadline?: string;
  result?: any;
  error?: string;
}

// Task Queue class
export class TaskQueue {
  private redisClient: RedisClientType;
  
  constructor(redisClient: RedisClientType) {
    this.redisClient = redisClient;
    logger.info('Task Queue initialized');
  }
  
  // Create a new task
  public async createTask(taskData: Partial<Task>): Promise<Task> {
    const taskId = taskData.id || `task-${uuidv4()}`;
    const now = new Date().toISOString();
    
    const task: Task = {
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
    await this.redisClient.hSet(`task:${taskId}`, task as any);
    
    // Add task to queue based on priority
    await this.redisClient.zAdd(`tasks:queue:${task.priority}`, {
      score: Date.now(),
      value: taskId,
    });
    
    logger.info(`Task created: ${taskId}`);
    return task;
  }
  
  // Get a task by ID
  public async getTask(taskId: string): Promise<Task | null> {
    const task = await this.redisClient.hGetAll(`task:${taskId}`);
    
    if (!task || Object.keys(task).length === 0) {
      return null;
    }
    
    // Parse JSON fields
    if (task.dependencies) {
      task.dependencies = JSON.parse(task.dependencies as string);
    }
    
    if (task.required_capabilities) {
      task.required_capabilities = JSON.parse(task.required_capabilities as string);
    }
    
    if (task.result) {
      task.result = JSON.parse(task.result as string);
    }
    
    return task as unknown as Task;
  }
  
  // Update a task
  public async updateTask(taskId: string, updates: Partial<Task>): Promise<Task | null> {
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
    await this.redisClient.hSet(`task:${taskId}`, updatedTask as any);
    
    logger.info(`Task updated: ${taskId}`);
    return updatedTask;
  }
  
  // Assign a task to an agent
  public async assignTask(taskId: string, agentId: string): Promise<Task | null> {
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
    await this.redisClient.hSet(`task:${taskId}`, updatedTask as any);
    
    // Remove task from queue
    await this.redisClient.zRem(`tasks:queue:${task.priority}`, taskId);
    
    // Add task to assigned list
    await this.redisClient.sAdd(`tasks:assigned:${agentId}`, taskId);
    
    logger.info(`Task assigned: ${taskId} to agent ${agentId}`);
    return updatedTask;
  }
  
  // Complete a task
  public async completeTask(taskId: string, result?: any): Promise<Task | null> {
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
    await this.redisClient.hSet(`task:${taskId}`, updatedTask as any);
    
    // Remove task from assigned list if it was assigned
    if (task.assignee_id) {
      await this.redisClient.sRem(`tasks:assigned:${task.assignee_id}`, taskId);
    }
    
    // Add task to completed list
    await this.redisClient.sAdd('tasks:completed', taskId);
    
    logger.info(`Task completed: ${taskId}`);
    return updatedTask;
  }
  
  // Fail a task
  public async failTask(taskId: string, error: string): Promise<Task | null> {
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
    await this.redisClient.hSet(`task:${taskId}`, updatedTask as any);
    
    // Remove task from assigned list if it was assigned
    if (task.assignee_id) {
      await this.redisClient.sRem(`tasks:assigned:${task.assignee_id}`, taskId);
    }
    
    // Add task to failed list
    await this.redisClient.sAdd('tasks:failed', taskId);
    
    logger.info(`Task failed: ${taskId} - ${error}`);
    return updatedTask;
  }
  
  // Get next task from queue
  public async getNextTask(priority?: TaskPriority): Promise<Task | null> {
    let taskId: string | undefined;
    
    if (priority) {
      // Get next task from specific priority queue
      const result = await this.redisClient.zRange(`tasks:queue:${priority}`, 0, 0);
      taskId = result[0];
    } else {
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
  public async getTasksByStatus(status: TaskStatus): Promise<Task[]> {
    const taskIds: string[] = [];
    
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
    const tasks: Task[] = [];
    
    for (const taskId of taskIds) {
      const task = await this.getTask(taskId);
      if (task) {
        tasks.push(task);
      }
    }
    
    return tasks;
  }
  
  // Get tasks assigned to an agent
  public async getTasksAssignedToAgent(agentId: string): Promise<Task[]> {
    const taskIds = await this.redisClient.sMembers(`tasks:assigned:${agentId}`);
    const tasks: Task[] = [];
    
    for (const taskId of taskIds) {
      const task = await this.getTask(taskId);
      if (task) {
        tasks.push(task);
      }
    }
    
    return tasks;
  }
  
  // Cancel a task
  public async cancelTask(taskId: string): Promise<Task | null> {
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
    await this.redisClient.hSet(`task:${taskId}`, updatedTask as any);
    
    // Remove task from queue or assigned list
    if (task.status === TaskStatus.PENDING) {
      await this.redisClient.zRem(`tasks:queue:${task.priority}`, taskId);
    } else if (task.status === TaskStatus.IN_PROGRESS && task.assignee_id) {
      await this.redisClient.sRem(`tasks:assigned:${task.assignee_id}`, taskId);
    }
    
    // Add task to canceled list
    await this.redisClient.sAdd('tasks:canceled', taskId);
    
    logger.info(`Task canceled: ${taskId}`);
    return updatedTask;
  }
}

// Export singleton instance
export const createTaskQueue = (redisClient: RedisClientType): TaskQueue => {
  return new TaskQueue(redisClient);
};
