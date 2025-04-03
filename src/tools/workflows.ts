import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js"; 
import { z } from "zod";
import {
    readDb,
    writeDb,
    Workflow,
    WorkflowStep,
    storeMessage,
    updateAgentStatus,
    getAllAgents 
} from "../dbUtils.js";

// --- Zod Schemas ---

const WorkflowStepInputSchema = z.object({
    step_id: z.string().describe("Unique identifier for this step within the workflow."),
    description: z.string().describe("Description of the task for this step."),
    assigned_role: z.string().optional().describe("Role required to perform this step."),
    assigned_agent_id: z.string().optional().describe("Specific agent ID assigned to this step."),
    depends_on: z.array(z.string()).optional().describe("List of step_ids that must be completed before this step can start."),
    tool_to_call: z.string().optional().describe("Optional: Specific tool to execute for this step."),
    tool_arguments: z.record(z.any()).optional().describe("Arguments for the tool, if specified."),
    // Status fields added in interface, not needed in input schema for definition
});
type WorkflowStepInput = z.infer<typeof WorkflowStepInputSchema>;


const DefineWorkflowInputSchema = z.object({
    creator_id: z.string().describe("Your unique Agent ID."),
    name: z.string().describe("A descriptive name for the workflow."),
    description: z.string().optional().describe("Optional detailed description of the workflow's purpose."),
    steps: z.array(WorkflowStepInputSchema).min(1).describe("An ordered list of steps defining the workflow."),
});
type DefineWorkflowInput = z.infer<typeof DefineWorkflowInputSchema>;

const GetWorkflowDetailsInputSchema = z.object({ 
    workflow_id: z.string().describe("The ID of the workflow to retrieve details for."),
});
type GetWorkflowDetailsInput = z.infer<typeof GetWorkflowDetailsInputSchema>;

const ListWorkflowsInputSchema = z.object({
    creator_id: z.string().optional().describe("Optional: Filter workflows by creator agent ID."),
});
type ListWorkflowsInput = z.infer<typeof ListWorkflowsInputSchema>;

const DeleteWorkflowInputSchema = z.object({
     workflow_id: z.string().describe("The ID of the workflow to delete."),
     requesting_agent_id: z.string().describe("Your unique Agent ID (must be the workflow creator).")
});
type DeleteWorkflowInput = z.infer<typeof DeleteWorkflowInputSchema>;

const ExecuteWorkflowInputSchema = z.object({
     workflow_id: z.string().describe("The ID of the workflow to start executing."),
     triggering_agent_id: z.string().describe("Your unique Agent ID initiating the execution.")
});
type ExecuteWorkflowInput = z.infer<typeof ExecuteWorkflowInputSchema>;

// --- NEW: Workflow Status Update Schemas ---
const ReportStepCompletionInputSchema = z.object({
    workflow_id: z.string().describe("ID of the workflow containing the step."),
    step_id: z.string().describe("ID of the step being reported as complete."),
    agent_id: z.string().describe("Your unique Agent ID reporting completion."),
    result: z.any().optional().describe("Optional: The output or result produced by the step.")
});
type ReportStepCompletionInput = z.infer<typeof ReportStepCompletionInputSchema>;

const ReportStepFailureInputSchema = z.object({
    workflow_id: z.string().describe("ID of the workflow containing the step."),
    step_id: z.string().describe("ID of the step being reported as failed."),
    agent_id: z.string().describe("Your unique Agent ID reporting the failure."),
    error_message: z.string().describe("A description of the error that occurred.")
});
type ReportStepFailureInput = z.infer<typeof ReportStepFailureInputSchema>;


// --- Internal Workflow Execution Logic ---

/**
 * Advances the workflow by initiating the next available steps whose dependencies are met.
 * This should be called internally after a step is completed.
 */
async function _advanceWorkflow(workflow_id: string): Promise<void> {
    const db = await readDb();
    const workflow = db.workflows?.[workflow_id];
    if (!workflow || workflow.status !== 'running') {
        console.log(`Workflow ${workflow_id} not found or not running, cannot advance.`);
        return; // Don't advance if workflow isn't running
    }

    const completedStepIds = new Set(workflow.steps.filter(s => s.status === 'completed').map(s => s.step_id));
    let stepsInitiatedCount = 0;
    let delegation_messages: string[] = []; // Collect messages for logging/notification

    for (const step of workflow.steps) {
        // Check if step is pending and all dependencies are completed
        if (step.status === 'pending' && (!step.depends_on || step.depends_on.every(depId => completedStepIds.has(depId)))) {
            step.status = 'in_progress'; // Mark as in progress
            console.log(`Advancing workflow ${workflow_id}: Initiating step ${step.step_id}`);
            stepsInitiatedCount++;

            // Delegate the task (similar logic to execute_workflow)
            const assigned_agent_id = step.assigned_agent_id; // Use already assigned agent if available
            const assigned_role = step.assigned_role;
            const triggering_agent_id = workflow.creator_id; // Or perhaps a system ID? Using creator for now.

            if (assigned_agent_id) {
                 try {
                    let message_content = `Workflow Step Assigned:\nWorkflow: ${workflow.name} (${workflow_id})\nStep ID: ${step.step_id}\nDescription: ${step.description}`;
                    if(step.tool_to_call) message_content += `\nTool: ${step.tool_to_call}`;
                    if(step.tool_arguments) message_content += `\nArgs: ${JSON.stringify(step.tool_arguments)}`;
                    message_content += `\nPlease report status upon completion or if blocked using 'report_step_completion' or 'report_step_failure'.`;
                    await storeMessage({ sender_id: triggering_agent_id, recipient_id: assigned_agent_id, content: message_content, urgent: true });
                    await updateAgentStatus(assigned_agent_id, 'working', `Workflow Step: ${step.description}`);
                    delegation_messages.push(`Step '${step.step_id}' delegated to agent ${assigned_agent_id}.`);
                } catch (error: any) {
                     console.error(`Failed to delegate step ${step.step_id} to agent ${assigned_agent_id}: ${error.message}`);
                     delegation_messages.push(`Failed to delegate step '${step.step_id}' to agent ${assigned_agent_id}.`);
                     step.status = 'failed';
                     step.error = `Delegation error: ${error.message}`;
                     workflow.status = 'failed'; // Mark workflow as failed if delegation fails
                }
            } else if (assigned_role) {
                 try {
                    console.log(`[Workflow ${workflow_id}] Searching for agents with role '${assigned_role}' and status 'available' or 'idle' for step '${step.step_id}'...`); // Added log
                    const availableAgents = await getAllAgents(undefined, ['available', 'idle'], undefined, undefined, assigned_role);
                    console.log(`[Workflow ${workflow_id}] Found ${availableAgents.length} potential agent(s): ${JSON.stringify(availableAgents.map(a => a.id))}`); // Added log
                    if (availableAgents.length > 0) {
                        // TODO: Implement better agent selection/load balancing if needed
                        const agentToAssign = availableAgents[0].id;
                        console.log(`[Workflow ${workflow_id}] Selected agent ${agentToAssign} for step '${step.step_id}'.`); // Added log
                        step.assigned_agent_id = agentToAssign; // Assign the found agent
                        let message_content = `Workflow Step Assigned (Role: ${assigned_role}):\nWorkflow: ${workflow.name} (${workflow_id})\nStep ID: ${step.step_id}\nDescription: ${step.description}`;
                        if(step.tool_to_call) message_content += `\nTool: ${step.tool_to_call}`;
                        if(step.tool_arguments) message_content += `\nArgs: ${JSON.stringify(step.tool_arguments)}`;
                        message_content += `\nPlease report status upon completion or if blocked using 'report_step_completion' or 'report_step_failure'.`;
                        await storeMessage({ sender_id: triggering_agent_id, recipient_id: agentToAssign, content: message_content, urgent: true });
                        await updateAgentStatus(agentToAssign, 'working', `Workflow Step: ${step.description}`);
                        delegation_messages.push(`Step '${step.step_id}' delegated to agent ${agentToAssign} (Role: ${assigned_role}).`);
                    } else {
                         delegation_messages.push(`No available agent found for role '${assigned_role}' for step '${step.step_id}'. Step remains pending.`);
                         step.status = 'pending'; // Revert status if no agent found
                         stepsInitiatedCount--; // Decrement count as it wasn't truly initiated
                    }
                } catch (error: any) {
                     console.error(`Failed to find/delegate step ${step.step_id} for role ${assigned_role}: ${error.message}`);
                     delegation_messages.push(`Failed to find/delegate step '${step.step_id}' for role '${assigned_role}'.`);
                     step.status = 'failed';
                     step.error = `Delegation error: ${error.message}`;
                     workflow.status = 'failed'; // Mark workflow as failed
                }
            } else {
                 // Step cannot be automatically delegated
                 delegation_messages.push(`Step '${step.step_id}' has no assigned agent or role and requires manual intervention.`);
                 step.status = 'pending'; // Keep it pending
                 stepsInitiatedCount--; // Decrement count
            }
        }
    }

    // Update overall workflow status if all steps are now completed or if any failed during delegation
    const allStepsComplete = workflow.steps.every(s => s.status === 'completed');
    const anyStepsFailed = workflow.steps.some(s => s.status === 'failed');

    if (allStepsComplete) {
        workflow.status = 'completed';
        console.log(`Workflow ${workflow_id} completed.`);
        // Optionally notify the creator or relevant parties
    } else if (anyStepsFailed) {
         workflow.status = 'failed';
         console.log(`Workflow ${workflow_id} failed due to step failures during advancement.`);
         // Optionally notify the creator or relevant parties
    } else {
        // Keep it running if there are still pending or in_progress steps
        workflow.status = 'running';
    }
    
    workflow.updated_at = new Date().toISOString();
    await writeDb(db);

    if (stepsInitiatedCount > 0) {
        console.log(`Advanced workflow ${workflow_id}: Initiated ${stepsInitiatedCount} new step(s). Details: ${delegation_messages.join('; ')}`);
        // Optionally send a summary notification
    } else {
         console.log(`Workflow ${workflow_id} checked for advancement, no new steps initiated.`);
    }
}


/**
 * Register workflow management tools.
 */
export function registerWorkflowTools(server: McpServer) {

    server.tool(
        'define_workflow',
        DefineWorkflowInputSchema.shape,
        async ({ creator_id, name, description, steps }: DefineWorkflowInput) => {
            const db = await readDb();
            const workflow_id = `wf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

            const stepIds = new Set(steps.map(s => s.step_id));
            if (stepIds.size !== steps.length) {
                throw new McpError(ErrorCode.InvalidParams, "Workflow definition contains duplicate step_ids.");
            }
            for (const step of steps) {
                if (step.depends_on) {
                    for (const depId of step.depends_on) {
                        if (!stepIds.has(depId)) {
                             throw new McpError(ErrorCode.InvalidParams, `Workflow step '${step.step_id}' depends on non-existent step '${depId}'.`);
                        }
                    }
                }
            }

            const newWorkflow: Workflow = {
                id: workflow_id, name, description, creator_id,
                created_at: new Date().toISOString(),
                steps: steps.map(step => ({ ...step, status: 'pending', result: undefined, error: undefined })), 
                status: 'pending' 
            };

            if (!db.workflows) db.workflows = {}; 
            db.workflows[workflow_id] = newWorkflow;
            await writeDb(db);

            return {
                content: [{ type: 'text', text: `Workflow "${name}" (${workflow_id}) defined successfully with ${steps.length} steps.` }],
                data: newWorkflow
            };
        }
    );

    server.tool(
        'get_workflow_details', 
        GetWorkflowDetailsInputSchema.shape,
        async ({ workflow_id }: GetWorkflowDetailsInput) => {
            const db = await readDb();
            const workflow = db.workflows?.[workflow_id];
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`); 
            return { content: [{ type: 'text', text: JSON.stringify(workflow, null, 2) }], data: workflow };
        }
    );

    server.tool(
        'list_workflows',
        ListWorkflowsInputSchema.shape,
        async ({ creator_id }: ListWorkflowsInput) => {
            const db = await readDb();
            let workflows = Object.values(db.workflows || {});
            if (creator_id) workflows = workflows.filter(wf => wf.creator_id === creator_id);
            const workflowSummaries = workflows.map(wf => ({ id: wf.id, name: wf.name, creator: wf.creator_id, steps_count: wf.steps.length, status: wf.status || 'pending' }));
            return { content: [{ type: 'text', text: JSON.stringify(workflowSummaries, null, 2) }], data: { count: workflowSummaries.length, workflows: workflowSummaries } };
        }
    );

    server.tool(
        'delete_workflow',
        DeleteWorkflowInputSchema.shape,
        async ({ workflow_id, requesting_agent_id }: DeleteWorkflowInput) => {
            const db = await readDb();
            const workflow = db.workflows?.[workflow_id];
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`);
            if (workflow.creator_id !== requesting_agent_id) throw new McpError(ErrorCode.InvalidRequest, `Agent ${requesting_agent_id} does not have permission to delete workflow ${workflow_id}.`); // Use InvalidRequest for permission
            delete db.workflows[workflow_id];
            await writeDb(db);
            return { content: [{ type: 'text', text: `Workflow "${workflow.name}" (${workflow_id}) deleted successfully.` }], data: { workflow_id, status: 'deleted' } };
        }
    );

    server.tool(
        'execute_workflow',
        ExecuteWorkflowInputSchema.shape,
        async ({ workflow_id, triggering_agent_id }: ExecuteWorkflowInput) => {
            const db = await readDb();
            const workflow = db.workflows?.[workflow_id];
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`);
            if (workflow.status === 'running') throw new McpError(ErrorCode.InvalidRequest, `Workflow ${workflow_id} is already running.`);

            workflow.steps.forEach(step => { step.status = 'pending'; step.result = undefined; step.error = undefined; });
            workflow.status = 'running'; 

            const allStepIds = new Set(workflow.steps.map(s => s.step_id));
            const initialSteps = workflow.steps.filter(step => !step.depends_on || step.depends_on.length === 0 || step.depends_on.every(depId => !allStepIds.has(depId)));

            if (initialSteps.length === 0 && workflow.steps.length > 0) {
                 workflow.status = 'failed'; 
                 await writeDb(db);
                 throw new McpError(ErrorCode.InvalidRequest, `Workflow ${workflow_id} has no initial steps.`);
            }

            let initiated_steps_count = 0;
            let delegation_messages: string[] = [];

            for (const step of initialSteps) {
                step.status = 'in_progress'; 
                if (step.assigned_agent_id) {
                    try {
                        let message_content = `Workflow Step Assigned:\nWorkflow: ${workflow.name} (${workflow_id})\nStep ID: ${step.step_id}\nDescription: ${step.description}`;
                        if(step.tool_to_call) message_content += `\nTool: ${step.tool_to_call}`;
                        if(step.tool_arguments) message_content += `\nArgs: ${JSON.stringify(step.tool_arguments)}`;
                        message_content += `\nPlease report status upon completion or if blocked using 'report_step_completion' or 'report_step_failure'.`;
                        await storeMessage({ sender_id: triggering_agent_id, recipient_id: step.assigned_agent_id, content: message_content, urgent: true });
                        await updateAgentStatus(step.assigned_agent_id, 'working', `Workflow Step: ${step.description}`); // Changed 'busy' to 'working'
                        delegation_messages.push(`Step '${step.step_id}' delegated to agent ${step.assigned_agent_id}.`);
                        initiated_steps_count++;
                    } catch (error: any) {
                         console.error(`Failed to delegate step ${step.step_id} to agent ${step.assigned_agent_id}: ${error.message}`);
                         delegation_messages.push(`Failed to delegate step '${step.step_id}' to agent ${step.assigned_agent_id}.`);
                         step.status = 'failed'; 
                         step.error = `Delegation error: ${error.message}`;
                    }
                } else if (step.assigned_role) {
                     try {
                        const availableAgents = await getAllAgents(undefined, ['available', 'idle'], undefined, undefined, step.assigned_role); // Changed 'online' to 'available'
                        if (availableAgents.length > 0) {
                            const assigned_agent_id = availableAgents[0].id; 
                            step.assigned_agent_id = assigned_agent_id; 
                            let message_content = `Workflow Step Assigned (Role: ${step.assigned_role}):\nWorkflow: ${workflow.name} (${workflow_id})\nStep ID: ${step.step_id}\nDescription: ${step.description}`;
                            if(step.tool_to_call) message_content += `\nTool: ${step.tool_to_call}`;
                            if(step.tool_arguments) message_content += `\nArgs: ${JSON.stringify(step.tool_arguments)}`;
                            message_content += `\nPlease report status upon completion or if blocked using 'report_step_completion' or 'report_step_failure'.`;
                            await storeMessage({ sender_id: triggering_agent_id, recipient_id: assigned_agent_id, content: message_content, urgent: true });
                            await updateAgentStatus(assigned_agent_id, 'working', `Workflow Step: ${step.description}`); // Changed 'busy' to 'working'
                            delegation_messages.push(`Step '${step.step_id}' delegated to agent ${assigned_agent_id} (Role: ${step.assigned_role}).`);
                            initiated_steps_count++;
                        } else {
                             delegation_messages.push(`No available agent found for role '${step.assigned_role}' for step '${step.step_id}'.`);
                             step.status = 'pending'; 
                        }
                    } catch (error: any) {
                         console.error(`Failed to find/delegate step ${step.step_id} for role ${step.assigned_role}: ${error.message}`);
                         delegation_messages.push(`Failed to find/delegate step '${step.step_id}' for role '${step.assigned_role}'.`);
                         step.status = 'failed';
                         step.error = `Delegation error: ${error.message}`;
                    }
                } else {
                    delegation_messages.push(`Step '${step.step_id}' has no assigned agent or role and cannot be automatically initiated.`);
                    step.status = 'pending'; 
                }
            }
            
            await writeDb(db); 

            return {
                content: [{ type: 'text', text: `Workflow "${workflow.name}" initiated. ${initiated_steps_count} initial step(s) delegated.\nDetails:\n- ${delegation_messages.join('\n- ')}` }],
                data: { workflow_id, initiated_steps: initiated_steps_count, details: delegation_messages }
            };
        }
    );

    // --- NEW: Workflow Status Update Tools ---
    server.tool(
        'report_step_completion',
        ReportStepCompletionInputSchema.shape,
        async ({ workflow_id, step_id, agent_id, result }: ReportStepCompletionInput) => {
            const db = await readDb();
            const workflow = db.workflows?.[workflow_id];
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`); // Corrected ErrorCode
            
            const step = workflow.steps.find(s => s.step_id === step_id);
            if (!step) throw new McpError(ErrorCode.MethodNotFound, `Step ${step_id} not found in workflow ${workflow_id}.`); // Corrected ErrorCode

            if (step.assigned_agent_id && step.assigned_agent_id !== agent_id) {
                 console.warn(`Agent ${agent_id} reported completion for step ${step_id} but was not assigned (${step.assigned_agent_id}). Allowing for now.`);
            }

            step.status = 'completed';
            step.result = result; 
            step.error = undefined; 

            const allStepsComplete = workflow.steps.every(s => s.status === 'completed');
            if (allStepsComplete) {
                workflow.status = 'completed';
                console.log(`Workflow ${workflow_id} completed.`);
            } else {
                 // Check if any steps are failed, otherwise keep running
                 const anyFailed = workflow.steps.some(s => s.status === 'failed');
                 if (!anyFailed) {
                    workflow.status = 'running'; 
                 } else {
                     workflow.status = 'failed'; // If any step failed, workflow is failed
                 }
            }

            await updateAgentStatus(agent_id, 'idle', null);
            await writeDb(db); // Save status update before advancing

            // Trigger advancement check
            await _advanceWorkflow(workflow_id);

            return {
                content: [{ type: 'text', text: `Step ${step_id} in workflow ${workflow_id} marked as completed by ${agent_id}.` }],
                data: { workflow_id, step_id, status: 'completed', result_stored: result !== undefined }
            };
        }
    );

     server.tool(
        'report_step_failure',
        ReportStepFailureInputSchema.shape,
        async ({ workflow_id, step_id, agent_id, error_message }: ReportStepFailureInput) => {
            const db = await readDb();
            const workflow = db.workflows?.[workflow_id];
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`); // Corrected ErrorCode
            
            const step = workflow.steps.find(s => s.step_id === step_id);
            if (!step) throw new McpError(ErrorCode.MethodNotFound, `Step ${step_id} not found in workflow ${workflow_id}.`); // Corrected ErrorCode

            if (step.assigned_agent_id && step.assigned_agent_id !== agent_id) {
                 console.warn(`Agent ${agent_id} reported failure for step ${step_id} but was not assigned (${step.assigned_agent_id}). Allowing for now.`);
            }

            step.status = 'failed';
            step.error = error_message; 
            step.result = undefined; 
            workflow.status = 'failed'; 

            await updateAgentStatus(agent_id, 'idle', null, null, null, error_message);
            await writeDb(db); // Save status update

            // Optionally notify coordinator or trigger failure handling workflow
            console.log(`Step ${step_id} failed in workflow ${workflow_id}. Workflow status set to failed.`);

            return {
                content: [{ type: 'text', text: `Step ${step_id} in workflow ${workflow_id} marked as failed by ${agent_id}. Error: ${error_message}` }],
                data: { workflow_id, step_id, status: 'failed', error: error_message }
            };
        }
    );

}

// Mock implementation functions (kept for tools that still use them)
// Note: These might need adjustments if workflows interact with them differently

async function decomposeTask(task: string, availableModels: any[]): Promise<any[]> {
	console.error(`Decomposing task: ${task}`);
	return [ { id: "subtask-1", description: "Research and data gathering", required_capabilities: ["research", "data_analysis"] }, { id: "subtask-2", description: "Code implementation", required_capabilities: ["code_generation", "debugging"] }, { id: "subtask-3", description: "Content creation and documentation", required_capabilities: ["text_generation", "creative_writing"] }, { id: "subtask-4", description: "Testing and validation", required_capabilities: ["code_analysis", "data_analysis"] } ];
}

async function assignSubtasks(subtasks: any[], availableModels: any[]): Promise<any[]> {
	console.error(`Assigning ${subtasks.length} subtasks to ${availableModels.length} models`);
	return subtasks.map((subtask) => {
		const eligibleModels = availableModels.filter((model) => subtask.required_capabilities.every((cap: string) => model.capabilities.includes(cap)));
		const assignedModel = eligibleModels.length > 0 ? eligibleModels[0] : null;
		return { subtask_id: subtask.id, subtask_description: subtask.description, assigned_model_id: assignedModel?.id || null, assigned_model_type: assignedModel?.model_type || null, status: assignedModel ? "assigned" : "unassigned" };
	});
}

async function mergeResults(results: any[]): Promise<string> {
	console.error(`Merging results from ${results.length} subtasks`);
	return `# Merged Results\n\n## Summary\nThis is a combined result from ${results.length} different models working on complementary subtasks.\n\n## Detailed Results\n${results.map(result => `\n### Subtask: ${result.subtask_id}\n**Model**: ${result.model_id}\n\n${result.content}\n`).join("\n")}\n\n## Conclusion\nThe collaborative effort has produced a comprehensive solution by leveraging the strengths of different models.`;
}

interface ModelCapability { [key: string]: number; }
interface ModelData { name: string; model_type: string; capabilities: ModelCapability; }
interface ModelDataRecord { [key: string]: ModelData; }
interface ComparisonData { [key: string]: { name: string; model_type: string; capabilities: { [key: string]: number; }; }; }

async function compareModels(modelIds: string[], capabilities?: string[]): Promise<any> {
	console.error(`Comparing models: ${modelIds.join(", ")}`);
	const allCapabilities = capabilities || ["text_generation", "code_generation", "data_analysis", "research", "creative_writing", "debugging", "multimodal_analysis"];
	const modelData: ModelDataRecord = { /* Mock data as before */ }; // Assume mock data is filled
	const comparisonData: ComparisonData = {};
	modelIds.forEach((id) => { if (modelData[id]) { comparisonData[id] = { name: modelData[id].name, model_type: modelData[id].model_type, capabilities: {} }; allCapabilities.forEach((cap) => { if (modelData[id].capabilities[cap] !== undefined) { comparisonData[id].capabilities[cap] = modelData[id].capabilities[cap]; } }); } });
	return { models: comparisonData, capabilities: allCapabilities };
}

async function createCollaborationSession(title: string, description: string, participantModelIds: string[], coordinatorModelId: string): Promise<any> {
	console.error(`Creating collaboration session: ${title}`);
	const sessionId = `session-${Date.now()}`;
	return { id: sessionId, title, description, status: "active", created_at: new Date().toISOString(), participant_model_ids: participantModelIds, coordinator_model_id: coordinatorModelId, channel_id: `channel-${sessionId}` };
}
