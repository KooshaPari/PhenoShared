import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
// Import error types from the correct path
import { McpError, ErrorCode } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
// Import necessary functions from dbUtils
import {
    getAllAgents,
    storeMessage,
    updateAgentStatus,
    AgentInfo // Import AgentInfo if needed for type checking
} from '../dbUtils.js';

/**
 * Register tools specifically designed for orchestrating and managing collaborative efforts between AI agents.
 * These tools help coordinators structure the workflow, assign tasks, synthesize results, and facilitate effective teamwork.
 */
export function registerCollaborationTools(server: McpServer) {
  // Tool for a coordinator agent to break down a large, complex task into smaller, more manageable subtasks.
  // Analyzes the main task description and the capabilities of available agents to propose a logical decomposition.
  // The output lists subtasks with descriptions and suggested required capabilities, ready for assignment.
  // Essential first step for planning multi-agent projects.
  server.tool(
    'decompose_task',
    {
      task: z.string().describe('The high-level, complex task description to be broken down.'),
      available_models: z.array(z.object({ // Renaming to available_agents for consistency might be good later
        id: z.string(),
        model_type: z.string(), // Consider replacing with role if roles are defined
        capabilities: z.array(z.string())
      })).describe('List of available agent objects, including their IDs and capabilities, to inform decomposition.')
    },
    async ({ task, available_models }) => {
      // Analyze the task and decompose it into subtasks based on model capabilities
      const subtasks = await decomposeTask(task, available_models);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Task decomposed into ${subtasks.length} subtasks` 
          }
        ],
        data: {
          original_task: task,
          subtasks
        }
      };
    }
  );

  // Tool for a coordinator agent to determine the most suitable agent for each subtask based on required capabilities.
  // Takes the list of subtasks (often from 'decompose_task') and the list of available agents.
  // Returns a proposed assignment mapping subtask IDs to agent IDs. Does NOT actually delegate the task (use 'delegate_subtask' for that).
  // Useful for planning the distribution of work before formally assigning it.
  server.tool(
    'assign_subtasks',
    {
      subtasks: z.array(z.object({
        id: z.string(),
        description: z.string(),
        required_capabilities: z.array(z.string())
      })).describe('List of subtask objects, each including an ID, description, and required capabilities.'),
      available_models: z.array(z.object({ // Renaming to available_agents for consistency might be good later
        id: z.string(),
        model_type: z.string(), // Consider replacing with role
        capabilities: z.array(z.string())
      })).describe('List of available agent objects, including their IDs and capabilities.')
    },
    async ({ subtasks, available_models }) => {
      // Assign subtasks to models based on capabilities
      const assignments = await assignSubtasks(subtasks, available_models);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Assigned ${assignments.length} subtasks to models` 
          }
        ],
        data: {
          assignments
        }
      };
    }
  );

  // Tool for a coordinator agent to combine multiple individual results (from different agents/subtasks) into a single, coherent output.
  // Takes an array of result objects, each containing the subtask ID, the contributing agent's ID, and the content produced.
  // Returns a synthesized result (e.g., a combined report, integrated code). The exact merging logic is basic in this mock implementation.
  server.tool(
    'merge_results',
    {
      results: z.array(z.object({
        subtask_id: z.string().describe("ID of the subtask this result corresponds to."),
        model_id: z.string().describe("ID of the agent that produced this result."), // Changed from model_id
        content: z.string().describe("The textual content of the result produced for the subtask.")
      })).describe('An array of result objects from different agents/subtasks to be combined.')
    },
    async ({ results }) => {
      // Merge results from different models
      const merged_result = await mergeResults(results);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Merged results from ${results.length} models` 
          }
        ],
        data: {
          merged_result
        }
      };
    }
  );

  // Tool for comparing the registered capabilities of different agents.
  // Helps a coordinator or agent select the best collaborator for a task or understand team skill distribution.
  // Can optionally focus the comparison on a specific list of capabilities.
  server.tool(
    'compare_models', // Consider renaming to compare_agents
    {
      model_ids: z.array(z.string()).describe('List of unique Agent IDs to compare.'), // Changed from model_ids
      capabilities: z.array(z.string()).optional().describe('Optional: List of specific capability names to focus the comparison on.')
    },
    async ({ model_ids, capabilities }) => {
      // Compare models based on their capabilities
      const comparison = await compareModels(model_ids, capabilities);
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Compared ${model_ids.length} models across ${comparison.capabilities.length} capabilities` 
          }
        ],
        data: {
          comparison
        }
      };
    }
  );

  // Tool for formally initiating and documenting a collaboration session involving multiple agents for a specific goal.
  // Defines the session's objective, participating agents, and the designated coordinator.
  // Useful for setting up structured teamwork and context. (Currently mock implementation).
  server.tool(
    'create_collaboration_session',
    {
      title: z.string().describe('A clear title for the collaboration session (e.g., "Develop Authentication Feature").'),
      description: z.string().describe('A detailed description of the overall goal and objectives of the collaboration.'),
      participant_model_ids: z.array(z.string()).describe('List of unique Agent IDs of all agents participating in this session.'), // Changed from participant_model_ids
      coordinator_model_id: z.string().describe('The unique Agent ID of the agent designated to coordinate this session.') // Changed from coordinator_model_id
    },
    async ({ title, description, participant_model_ids, coordinator_model_id }) => {
      // Create a new collaboration session
      const session = await createCollaborationSession(
        title, 
        description, 
        participant_model_ids, 
        coordinator_model_id
      );
      
      return {
        content: [
          { 
            type: 'text', 
            text: `Created collaboration session "${title}" with ${participant_model_ids.length} participants` 
          }
        ],
        data: {
          session
        }
      };
    }
  );

  // Tool for an agent to request help from other agents when blocked or needing specific expertise.
  // Can target a specific agent directly ('target_agent_id') or broadcast the request to agents possessing certain skills ('required_capabilities').
  // Sends a message to the appropriate recipient(s).
  server.tool(
      'request_assistance',
      {
          requesting_agent_id: z.string().describe("Your unique Agent ID."),
          task_description: z.string().describe("Clear description of the task or problem you need help with."),
          required_capabilities: z.array(z.string()).optional().describe("Optional: List of specific capabilities needed from the assisting agent(s). Used for broadcast requests."),
          target_agent_id: z.string().optional().describe("Optional: The unique Agent ID of a specific agent you want to request help from directly."),
          urgency: z.enum(["high", "medium", "low"]).default("medium").describe("How urgently assistance is needed.")
      },
          if (required_capabilities && required_capabilities.length > 0) {
              message_content += `\nRequired Capabilities: ${required_capabilities.join(', ')}`;
          }

          let recipient_text = "";
          if (target_agent_id) {
              // Send direct message (using communication tool - requires access or direct DB manipulation)
              // Send direct message
              await storeMessage({
                  sender_id: requesting_agent_id,
                  recipient_id: target_agent_id,
                  content: message_content,
                  urgent: urgency === 'high'
              });
              recipient_text = `specific agent ${target_agent_id}`;
          } else {
              // Find agents with required capabilities (if specified) or broadcast to all online/idle
              const potential_recipients = await getAllAgents(
                  undefined, // No model type filter
                  'online', // Only online agents
                  required_capabilities && required_capabilities.length > 0 ? required_capabilities[0] : undefined // Simple capability filter for now
                  // TODO: Enhance getAllAgents to filter by multiple capabilities and status 'idle' or 'online'
              );

              const recipient_ids = potential_recipients
                  .filter(agent => agent.id !== requesting_agent_id && (agent.status === 'online' || agent.status === 'idle')) // Exclude self, ensure online/idle
                  .filter(agent => {
                      // If capabilities are required, ensure the agent has ALL of them
                      if (required_capabilities && required_capabilities.length > 0) {
                          return required_capabilities.every(cap => agent.capabilities.includes(cap));
                      }
                      return true; // No specific capabilities required
                  })
                  .map(agent => agent.id);

              if (recipient_ids.length === 0) {
                   recipient_text = "no suitable agents found";
                   console.warn(`[ASSISTANCE] No suitable agents found for request from ${requesting_agent_id}`);
                   // Optionally throw an error or return a specific status
                   return {
                       content: [{ type: 'text', text: `Assistance request failed: No suitable agents found.` }],
                       data: { status: 'failed_no_agents' }
                   };
              }

              // Send broadcast-like message by specifying multiple recipients
              await storeMessage({
                  sender_id: requesting_agent_id,
                  recipient_ids: recipient_ids,
                  content: message_content,
                  urgent: urgency === 'high'
              });
              recipient_text = `${recipient_ids.length} suitable agent(s)`;
          }

          return {
              content: [{ type: 'text', text: `Assistance request sent to ${recipient_text}.` }],
              data: {
                  requesting_agent_id,
                  task_description,
                  required_capabilities,
                  target_agent_id,
                  urgency,
                  status: 'request_sent',
                  timestamp: new Date().toISOString()
              }
          };
      }
  );

  // Tool for a coordinator agent to delegate a specific subtask to another agent.
  server.tool(
      'delegate_subtask',
      {
          coordinator_agent_id: z.string().describe("ID of the agent delegating the task"),
          assigned_agent_id: z.string().describe("ID of the agent receiving the task"),
          subtask_id: z.string().describe("Unique ID for the subtask being delegated"),
          subtask_description: z.string().describe("Detailed description of the subtask"),
          parent_task_id: z.string().optional().describe("Optional ID of the main task this subtask belongs to"),
          deadline: z.string().optional().describe("Optional deadline for the subtask (ISO format)")
      },
      async ({ coordinator_agent_id, assigned_agent_id, subtask_id, subtask_description, parent_task_id, deadline }) => {
          // Send delegation message
          const message_content = `Task Delegation from ${coordinator_agent_id}:\nSubtask ID: ${subtask_id}\nDescription: ${subtask_description}\n${parent_task_id ? `Parent Task: ${parent_task_id}\n` : ''}${deadline ? `Deadline: ${deadline}\n` : ''}Please confirm receipt and report status updates.`;

          await storeMessage({
              sender_id: coordinator_agent_id,
              recipient_id: assigned_agent_id,
              content: message_content,
              urgent: true // Delegations are usually important
          });

          // Update assigned agent's status
          const statusUpdated = await updateAgentStatus(assigned_agent_id, 'busy', `Subtask ${subtask_id}: ${subtask_description}`);

          if (!statusUpdated) {
              console.warn(`[DELEGATION] Failed to update status for agent ${assigned_agent_id} after delegation.`);
              // Decide if this should be an error or just a warning
          }

          return {
              content: [{ type: 'text', text: `Subtask ${subtask_id} delegated to ${assigned_agent_id}.` }],
              data: {
                  coordinator_agent_id,
                  assigned_agent_id,
                  subtask_id,
                  subtask_description,
                  parent_task_id,
                  deadline,
                  status: 'delegated',
                  timestamp: new Date().toISOString()
              }
          };
      }
  );

  // Tool for evaluating a contribution (message or result) from another agent.
  // Allows agents to provide feedback on clarity, relevance, completeness, etc.
  server.tool(
      'evaluate_contribution',
      {
          evaluating_agent_id: z.string().describe("ID of the agent performing the evaluation"),
          contributing_agent_id: z.string().describe("ID of the agent whose contribution is being evaluated"),
          contribution_ref: z.string().describe("Reference to the contribution (e.g., message ID, subtask ID)"),
          evaluation_criteria: z.object({
              clarity: z.number().min(1).max(5).optional().describe("Rating for clarity (1-5)"),
              relevance: z.number().min(1).max(5).optional().describe("Rating for relevance (1-5)"),
              completeness: z.number().min(1).max(5).optional().describe("Rating for completeness (1-5)"),
              actionability: z.number().min(1).max(5).optional().describe("Rating for actionability (1-5)"),
          }).optional().describe("Optional structured rating"),
          comments: z.string().optional().describe("Optional textual feedback")
      },
      async ({ evaluating_agent_id, contributing_agent_id, contribution_ref, evaluation_criteria, comments }) => {
          // Mock implementation: Logs the evaluation. A real system might store this for analysis or agent improvement.
          console.log(`[EVALUATION] Agent ${evaluating_agent_id} evaluated contribution ${contribution_ref} from ${contributing_agent_id}:`);
          if (evaluation_criteria) {
              console.log(`  Criteria: ${JSON.stringify(evaluation_criteria)}`);
          }
          if (comments) {
              console.log(`  Comments: ${comments}`);
          }

          // Optionally, send a notification back to the contributing agent?
          // TODO: Decide on feedback loop mechanism.

          return {
              content: [{ type: 'text', text: `Evaluation submitted for contribution ${contribution_ref} from ${contributing_agent_id}.` }],
              data: {
                  evaluating_agent_id,
                  contributing_agent_id,
                  contribution_ref,
                  evaluation_criteria,
                  comments,
                  status: 'evaluation_logged',
                  timestamp: new Date().toISOString()
              }
          };
      }
  );
}

// Mock implementation functions (kept for tools that still use them)

async function decomposeTask(task: string, availableModels: any[]): Promise<any[]> {
  console.error(`Decomposing task: ${task}`);
  
  // Mock subtask decomposition
  return [
    {
      id: 'subtask-1',
      description: 'Research and data gathering',
      required_capabilities: ['research', 'data_analysis']
    },
    {
      id: 'subtask-2',
      description: 'Code implementation',
      required_capabilities: ['code_generation', 'debugging']
    },
    {
      id: 'subtask-3',
      description: 'Content creation and documentation',
      required_capabilities: ['text_generation', 'creative_writing']
    },
    {
      id: 'subtask-4',
      description: 'Testing and validation',
      required_capabilities: ['code_analysis', 'data_analysis']
    }
  ];
}

async function assignSubtasks(subtasks: any[], availableModels: any[]): Promise<any[]> {
  console.error(`Assigning ${subtasks.length} subtasks to ${availableModels.length} models`);
  
  // Mock subtask assignment
  return subtasks.map(subtask => {
    // Find models with required capabilities
    const eligibleModels = availableModels.filter(model => 
      subtask.required_capabilities.every((cap: string) => model.capabilities.includes(cap))
    );
    
    // Assign to first eligible model or null if none found
    const assignedModel = eligibleModels.length > 0 ? eligibleModels[0] : null;
    
    return {
      subtask_id: subtask.id,
      subtask_description: subtask.description,
      assigned_model_id: assignedModel?.id || null,
      assigned_model_type: assignedModel?.model_type || null,
      status: assignedModel ? 'assigned' : 'unassigned'
    };
  });
}

async function mergeResults(results: any[]): Promise<string> {
  console.error(`Merging results from ${results.length} subtasks`);
  
  // Mock result merging
  return `# Merged Results

## Summary
This is a combined result from ${results.length} different models working on complementary subtasks.

## Detailed Results
${results.map(result => `
### Subtask: ${result.subtask_id}
**Model**: ${result.model_id}

${result.content}
`).join('\n')}

## Conclusion
The collaborative effort has produced a comprehensive solution by leveraging the strengths of different models.`;
}

interface ModelCapability {
  [key: string]: number;
}

interface ModelData {
  name: string;
  model_type: string;
  capabilities: ModelCapability;
}

interface ModelDataRecord {
  [key: string]: ModelData;
}

interface ComparisonData {
  [key: string]: {
    name: string;
    model_type: string;
    capabilities: {
      [key: string]: number;
    };
  };
}

async function compareModels(modelIds: string[], capabilities?: string[]): Promise<any> {
  console.error(`Comparing models: ${modelIds.join(', ')}`);
  
  // Mock model comparison
  const allCapabilities = capabilities || [
    'text_generation', 
    'code_generation', 
    'data_analysis', 
    'research', 
    'creative_writing', 
    'debugging', 
    'multimodal_analysis'
  ];
  
  // Mock model data
  const modelData: ModelDataRecord = {
    'claude-1': {
      name: 'Claude Assistant',
      model_type: 'claude',
      capabilities: {
        'text_generation': 0.9,
        'code_generation': 0.7,
        'data_analysis': 0.8,
        'research': 0.9,
        'creative_writing': 0.8,
        'debugging': 0.6,
        'multimodal_analysis': 0.7
      }
    },
    'deepseek-1': {
      name: 'DeepSeek Coder',
      model_type: 'deepseek',
      capabilities: {
        'text_generation': 0.7,
        'code_generation': 0.9,
        'data_analysis': 0.6,
        'research': 0.7,
        'creative_writing': 0.5,
        'debugging': 0.9,
        'multimodal_analysis': 0.4
      }
    },
    'openai-1': {
      name: 'GPT Assistant',
      model_type: 'openai',
      capabilities: {
        'text_generation': 0.9,
        'code_generation': 0.8,
        'data_analysis': 0.7,
        'research': 0.8,
        'creative_writing': 0.9,
        'debugging': 0.7,
        'multimodal_analysis': 0.6
      }
    },
    'gemini-1': {
      name: 'Gemini Pro',
      model_type: 'gemini',
      capabilities: {
        'text_generation': 0.8,
        'code_generation': 0.7,
        'data_analysis': 0.8,
        'research': 0.8,
        'creative_writing': 0.7,
        'debugging': 0.6,
        'multimodal_analysis': 0.9
      }
    }
  };
  
  // Filter to requested models and capabilities
  const comparisonData: ComparisonData = {};
  modelIds.forEach(id => {
    if (modelData[id]) {
      comparisonData[id] = {
        name: modelData[id].name,
        model_type: modelData[id].model_type,
        capabilities: {}
      };
      
      allCapabilities.forEach(cap => {
        if (modelData[id].capabilities[cap] !== undefined) {
          comparisonData[id].capabilities[cap] = modelData[id].capabilities[cap];
        }
      });
    }
  });
  
  return {
    models: comparisonData,
    capabilities: allCapabilities
  };
}

async function createCollaborationSession(
  title: string, 
  description: string, 
  participantModelIds: string[], 
  coordinatorModelId: string
): Promise<any> {
  console.error(`Creating collaboration session: ${title}`);
  
  // Mock session creation
  const sessionId = `session-${Date.now()}`;
  
  return {
    id: sessionId,
    title,
    description,
    status: 'active',
    created_at: new Date().toISOString(),
    participant_model_ids: participantModelIds,
    coordinator_model_id: coordinatorModelId,
    channel_id: `channel-${sessionId}`
  };
}
