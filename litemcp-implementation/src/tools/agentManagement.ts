          return {
            agent_id: args.agent_id,
            previous_status: previousStatus,
            current_status: args.status,
            timestamp: new Date().toISOString()
          };
        });
      } catch (error) {
        console.error('Error setting agent status:', error);
        throw error;
      }
    }
  });

  // Get Agent Status Tool
  server.addTool({
    name: 'get_agent_status',
    description: 'Get the current status of an agent',
    parameters: z.object({
      agent_id: z.string().describe('The unique ID of the agent whose status you want to check')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          // Check if agent exists
          if (!db.agents[args.agent_id]) {
            throw new Error(`Agent ${args.agent_id} not found`);
          }
          
          return {
            agent_id: args.agent_id,
            status: db.agents[args.agent_id].status,
            last_heartbeat: db.agents[args.agent_id].last_heartbeat,
            current_task: db.agents[args.agent_id].current_task,
            error_info: db.agents[args.agent_id].error_info
          };
        });
      } catch (error) {
        console.error('Error getting agent status:', error);
        throw error;
      }
    }
  });

  // Report Status Tool
  server.addTool({
    name: 'report_status',
    description: 'Report agent status with additional details',
    parameters: z.object({
      agent_id: z.string().describe('Your unique Agent ID'),
      status: z.enum(['available', 'working', 'idle', 'offline', 'error']).describe('Your current status'),
      current_task: z.string().nullable().optional().describe('Brief description of the task you are currently working on (if status is \'working\'), or null/empty otherwise'),
      error_info: z.string().nullable().optional().describe('Details about an error encountered if status is \'error\''),
      progress_metric: z.number().min(0).max(1).nullable().optional().describe('Optional: Task progress metric (0.0 to 1.0). Only relevant if status is \'working\'.'),
      current_plan_summary: z.string().nullable().optional().describe('Optional: A brief summary of the agent\'s current high-level plan or intention')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          // Check if agent exists
          if (!db.agents[args.agent_id]) {
            throw new Error(`Agent ${args.agent_id} not found`);
          }
          
          const previousStatus = db.agents[args.agent_id].status;
          
          // Update agent status and details
          db.agents[args.agent_id].status = args.status;
          db.agents[args.agent_id].last_heartbeat = new Date().toISOString();
          
          if (args.current_task !== undefined) {
            db.agents[args.agent_id].current_task = args.current_task;
          }
          
          if (args.error_info !== undefined && args.status === 'error') {
            db.agents[args.agent_id].error_info = args.error_info;
          } else if (args.status !== 'error') {
            delete db.agents[args.agent_id].error_info;
          }
          
          if (args.progress_metric !== undefined && args.status === 'working') {
            db.agents[args.agent_id].progress_metric = args.progress_metric;
          } else {
            delete db.agents[args.agent_id].progress_metric;
          }
          
          if (args.current_plan_summary !== undefined) {
            db.agents[args.agent_id].current_plan_summary = args.current_plan_summary;
          }
          
          return {
            agent_id: args.agent_id,
            previous_status: previousStatus,
            current_status: args.status,
            timestamp: new Date().toISOString()
          };
        });
      } catch (error) {
        console.error('Error reporting status:', error);
        throw error;
      }
    }
  });

  // Get Self Info Tool
  server.addTool({
    name: 'get_self_info',
    description: 'Get information about your own agent registration',
    parameters: z.object({
      agent_id: z.string().describe('Your unique Agent ID')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          // Check if agent exists
          if (!db.agents[args.agent_id]) {
            throw new Error(`Agent ${args.agent_id} not found`);
          }
          
          // Return agent information
          return db.agents[args.agent_id];
        });
      } catch (error) {
        console.error('Error getting self info:', error);
        throw error;
      }
    }
  });

  // Check Agent Responsiveness Tool
  server.addTool({
    name: 'check_agent_responsiveness',
    description: 'Check if an agent is responsive based on heartbeat',
    parameters: z.object({
      agent_id: z.string().describe('The unique ID of the agent to check'),
      threshold_seconds: z.number().min(0).default(300).describe('The maximum time in seconds since the last heartbeat to consider the agent responsive')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          // Check if agent exists
          if (!db.agents[args.agent_id]) {
            return {
              agent_id: args.agent_id,
              exists: false,
              message: `Agent ${args.agent_id} not found`
            };
          }
          
          const agent = db.agents[args.agent_id];
          
          if (!agent.last_heartbeat) {
            return {
              agent_id: args.agent_id,
              responsive: false,
              message: 'Agent has no recorded heartbeat'
            };
          }
          
          const now = new Date().getTime();
          const lastHeartbeat = new Date(agent.last_heartbeat).getTime();
          const timeDiffSeconds = (now - lastHeartbeat) / 1000;
          
          const responsive = timeDiffSeconds <= args.threshold_seconds;
          
          return {
            agent_id: args.agent_id,
            responsive,
            last_heartbeat: agent.last_heartbeat,
            time_since_last_heartbeat_seconds: Math.round(timeDiffSeconds),
            threshold_seconds: args.threshold_seconds,
            status: agent.status
          };
        });
      } catch (error) {
        console.error('Error checking agent responsiveness:', error);
        throw error;
      }
    }
  });

  // Spawn Agent Tool
  server.addTool({
    name: 'spawn_agent',
    description: 'Initiates the spawning of a new agent instance (simulated)',
    parameters: z.object({
      requesting_agent_id: z.string().describe('Your unique Agent ID making the spawn request'),
      agent_type: z.enum(['claude-desktop', 'roocode-vscode', 'generic-worker']).describe('Type of agent instance to spawn'),
      role: z.string().describe('Desired role for the new agent (e.g., \'SWE\', \'QA\', \'Data Analyst\')'),
      capabilities: z.array(z.string()).describe('List of capabilities for the new agent'),
      initial_task_description: z.string().optional().describe('Optional: A brief description of the first task for the new agent')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          // Check if requesting agent exists
          if (!db.agents[args.requesting_agent_id]) {
            throw new Error(`Requesting agent ${args.requesting_agent_id} not found`);
          }
          
          // Generate new agent ID
          const newAgentId = `agent-${args.agent_type}-${Date.now()}`;
          
          // Create new agent
          db.agents[newAgentId] = {
            id: newAgentId,
            name: `${args.role} Agent`,
            role: args.role,
            model_type: args.agent_type,
            model_version: '1.0.0',
            capabilities: args.capabilities,
            status: 'available',
            registered_at: new Date().toISOString(),
            last_heartbeat: new Date().toISOString(),
            current_task: args.initial_task_description || null,
            spawned_by: args.requesting_agent_id
          };
          
          return {
            status: 'spawned',
            new_agent_id: newAgentId,
            requested_by: args.requesting_agent_id,
            agent_type: args.agent_type,
            role: args.role,
            capabilities: args.capabilities,
            message: `New agent ${newAgentId} has been spawned successfully`
          };
        });
      } catch (error) {
        console.error('Error spawning agent:', error);
        throw error;
      }
    }
  });

  // Check Inbox Tool
  server.addTool({
    name: 'check_inbox',
    description: 'Check for unread messages and notifications',
    parameters: z.object({
      agent_id: z.string().describe('Your unique Agent ID'),
      mark_as_read: z.boolean().default(false).describe('If true, messages returned will be marked as read (removed from unread list)')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          // Check if agent exists
          if (!db.agents[args.agent_id]) {
            throw new Error(`Agent ${args.agent_id} not found`);
          }
          
          // Get unread messages
          const unreadMessageIds = db.unread && db.unread[args.agent_id] 
            ? db.unread[args.agent_id] 
            : [];
          
          // Get message details
          const messages = (db.messages || [])
            .filter(msg => unreadMessageIds.includes(msg.id))
            .map(msg => ({
              id: msg.id,
              sender_id: msg.sender_id,
              thread_id: msg.thread_id,
              timestamp: msg.timestamp,
              content: msg.content,
              urgent: msg.urgent
            }));
          
          // Get unread task assignments
          const tasks = (db.tasks || [])
            .filter(task => 
              task.assigned_agent_id === args.agent_id && 
              task.status === 'assigned' &&
              !task.read_by?.includes(args.agent_id)
            )
            .map(task => ({
              id: task.id,
              description: task.description,
              assigned_by: task.assigned_by,
              deadline: task.deadline,
              priority: task.priority
            }));
          
          // Mark as read if requested
          if (args.mark_as_read) {
            if (unreadMessageIds.length > 0) {
              db.unread[args.agent_id] = [];
              
              // Update read_by property for each message
              db.messages = (db.messages || []).map(msg => {
                if (unreadMessageIds.includes(msg.id) && !msg.read_by.includes(args.agent_id)) {
                  return {
                    ...msg,
                    read_by: [...msg.read_by, args.agent_id]
                  };
                }
                return msg;
              });
            }
            
            // Mark tasks as read
            if (tasks.length > 0) {
              db.tasks = (db.tasks || []).map(task => {
                if (task.assigned_agent_id === args.agent_id && task.status === 'assigned') {
                  return {
                    ...task,
                    read_by: [...(task.read_by || []), args.agent_id]
                  };
                }
                return task;
              });
            }
          }
          
          return {
            unread_messages: messages,
            unread_tasks: tasks,
            total_unread: messages.length + tasks.length,
            marked_as_read: args.mark_as_read
          };
        });
      } catch (error) {
        console.error('Error checking inbox:', error);
        throw error;
      }
    }
  });
}
