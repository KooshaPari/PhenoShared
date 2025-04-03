import { z } from "zod";
import { getAllAgents, storeMessage, updateAgentStatus, } from "../dbUtils.js";
// --- Zod Schemas for Tool Inputs ---
const DecomposeTaskInputSchema = z.object({
    task: z
        .string()
        .describe("The high-level, complex task description to be broken down."),
    available_models: z
        .array(z.object({
        id: z.string(),
        model_type: z.string(),
        capabilities: z.array(z.string()),
    }))
        .describe("List of available agent objects, including their IDs and capabilities, to inform decomposition."),
});
const AssignSubtasksInputSchema = z.object({
    subtasks: z
        .array(z.object({
        id: z.string(),
        description: z.string(),
        required_capabilities: z.array(z.string()),
    }))
        .describe("List of subtask objects, each including an ID, description, and required capabilities."),
    available_models: z
        .array(z.object({
        id: z.string(),
        model_type: z.string(),
        capabilities: z.array(z.string()),
    }))
        .describe("List of available agent objects, including their IDs and capabilities."),
});
const MergeResultsInputSchema = z.object({
    results: z
        .array(z.object({
        subtask_id: z
            .string()
            .describe("ID of the subtask this result corresponds to."),
        model_id: z
            .string()
            .describe("ID of the agent that produced this result."),
        content: z
            .string()
            .describe("The textual content of the result produced for the subtask."),
    }))
        .describe("An array of result objects from different agents/subtasks to be combined."),
});
const CompareModelsInputSchema = z.object({
    model_ids: z
        .array(z.string())
        .describe("List of unique Agent IDs to compare."),
    capabilities: z
        .array(z.string())
        .optional()
        .describe("Optional: List of specific capability names to focus the comparison on."),
});
const CreateCollaborationSessionInputSchema = z.object({
    title: z
        .string()
        .describe('A clear title for the collaboration session (e.g., "Develop Authentication Feature").'),
    description: z
        .string()
        .describe("A detailed description of the overall goal and objectives of the collaboration."),
    participant_model_ids: z
        .array(z.string())
        .describe("List of unique Agent IDs of all agents participating in this session."),
    coordinator_model_id: z
        .string()
        .describe("The unique Agent ID of the agent designated to coordinate this session."),
});
const RequestAssistanceInputSchema = z.object({
    requesting_agent_id: z.string().describe("Your unique Agent ID."),
    task_description: z
        .string()
        .describe("Clear description of the task or problem you need help with."),
    required_capabilities: z
        .array(z.string())
        .optional()
        .describe("Optional: List of specific capabilities needed from the assisting agent(s). Used for broadcast requests."),
    target_agent_id: z
        .union([z.string(), z.array(z.string())])
        .optional()
        .describe("Optional: The unique Agent ID (or array of IDs) of specific agent(s) you want to request help from directly."), // Updated
    urgency: z
        .enum(["high", "medium", "low"])
        .default("medium")
        .describe("How urgently assistance is needed."),
});
const DelegateSubtaskInputSchema = z.object({
    coordinator_agent_id: z
        .string()
        .describe("Your unique Agent ID (acting as coordinator)."),
    assigned_agent_id: z
        .string()
        .describe("The unique Agent ID of the agent who will perform the subtask."),
    subtask_id: z
        .string()
        .describe("A unique identifier for this specific subtask instance."),
    subtask_description: z
        .string()
        .describe("A clear and detailed description of the work to be done for this subtask."),
    parent_task_id: z
        .string()
        .optional()
        .describe("Optional: The ID of the main task this subtask contributes to."),
    deadline: z
        .string()
        .optional()
        .describe("Optional: Suggested completion deadline in ISO 8601 format (e.g., '2025-04-01T17:00:00Z')."),
    contextual_data: z
        .union([z.string(), z.record(z.any())])
        .optional()
        .describe("Optional: Relevant data/context for the subtask (e.g., file paths, previous results)."), // Added
});
const EvaluateContributionInputSchema = z.object({
    evaluating_agent_id: z.string().describe("Your unique Agent ID."),
    contributing_agent_id: z
        .string()
        .describe("The unique Agent ID of the agent whose work you are evaluating."),
    contribution_ref: z
        .string()
        .describe("A reference identifying the specific contribution being evaluated (e.g., a message ID like 'msg-12345', or a subtask ID like 'subtask-2')."),
    evaluation_criteria: z
        .object({
        clarity: z
            .number()
            .min(1)
            .max(5)
            .optional()
            .describe("Rating for clarity (1=Unclear, 5=Very Clear)"),
        relevance: z
            .number()
            .min(1)
            .max(5)
            .optional()
            .describe("Rating for relevance to the task/goal (1=Irrelevant, 5=Highly Relevant)"),
        completeness: z
            .number()
            .min(1)
            .max(5)
            .optional()
            .describe("Rating for completeness (1=Incomplete, 5=Fully Complete)"),
        actionability: z
            .number()
            .min(1)
            .max(5)
            .optional()
            .describe("Rating for how easy it is to act upon or use this contribution (1=Not Actionable, 5=Very Actionable)"),
    })
        .optional()
        .describe("Optional: Provide structured ratings based on criteria."),
    comments: z
        .string()
        .optional()
        .describe("Optional: Provide specific textual feedback, suggestions, or comments."),
});
const SharePlanUpdateInputSchema = z.object({
    sender_id: z.string().describe("Your unique Agent ID."),
    recipient_id: z
        .string()
        .optional()
        .describe("Optional: Direct recipient Agent ID."),
    thread_id: z
        .string()
        .optional()
        .describe("Optional: Thread ID to post the update in."),
    plan_summary: z
        .string()
        .describe("A concise summary of the current plan or update."),
    current_step: z
        .string()
        .optional()
        .describe("Optional: Description of the step currently being worked on."),
    next_steps: z
        .array(z.string())
        .optional()
        .describe("Optional: List of planned next steps."),
    blockers: z
        .array(z.string())
        .optional()
        .describe("Optional: Any obstacles or blockers encountered."),
    confidence_level: z
        .number()
        .min(0)
        .max(1)
        .optional()
        .describe("Optional: Confidence level (0-1) in the current plan's success."),
    related_task_id: z
        .string()
        .optional()
        .describe("Optional: Link this plan update to a specific task/subtask ID."), // Added
});
const SpawnAgentInputSchema = z.object({
    requesting_agent_id: z
        .string()
        .describe("Your unique Agent ID making the spawn request."),
    agent_type: z
        .enum([
        "cline-vscode",
        "claude-desktop",
        "roocode-vscode",
        "generic-worker",
    ])
        .describe("Type of agent instance to spawn."),
    role: z
        .string()
        .describe("Desired role for the new agent (e.g., 'SWE', 'QA', 'Data Analyst')."),
    capabilities: z
        .array(z.string())
        .describe("List of capabilities for the new agent."),
    initial_task_description: z
        .string()
        .optional()
        .describe("Optional: A brief description of the first task for the new agent."),
});
// --- NEW: Workflow Schemas ---
// Removed duplicate Workflow schemas
/**
 * Register tools specifically designed for orchestrating and managing collaborative efforts between AI agents.
 */
export function registerCollaborationTools(server) {
    server.tool("decompose_task", DecomposeTaskInputSchema.shape, async ({ task, available_models }) => {
        const subtasks = await decomposeTask(task, available_models);
        return {
            content: [
                {
                    type: "text",
                    text: `Task decomposed into ${subtasks.length} subtasks`,
                },
            ],
            data: { original_task: task, subtasks },
        };
    });
    server.tool("assign_subtasks", AssignSubtasksInputSchema.shape, async ({ subtasks, available_models }) => {
        const assignments = await assignSubtasks(subtasks, available_models);
        return {
            content: [
                {
                    type: "text",
                    text: `Assigned ${assignments.length} subtasks to models`,
                },
            ],
            data: { assignments },
        };
    });
    server.tool("merge_results", MergeResultsInputSchema.shape, async ({ results }) => {
        const merged_result = await mergeResults(results);
        return {
            content: [
                {
                    type: "text",
                    text: `Merged results from ${results.length} models`,
                },
            ],
            data: { merged_result },
        };
    });
    server.tool("compare_models", CompareModelsInputSchema.shape, async ({ model_ids, capabilities }) => {
        const comparison = await compareModels(model_ids, capabilities);
        return {
            content: [
                {
                    type: "text",
                    text: `Compared ${model_ids.length} models across ${comparison.capabilities.length} capabilities`,
                },
            ],
            data: { comparison },
        };
    });
    server.tool("create_collaboration_session", CreateCollaborationSessionInputSchema.shape, async ({ title, description, participant_model_ids, coordinator_model_id, }) => {
        const session = await createCollaborationSession(title, description, participant_model_ids, coordinator_model_id);
        return {
            content: [
                {
                    type: "text",
                    text: `Created collaboration session "${title}" with ${participant_model_ids.length} participants`,
                },
            ],
            data: { session },
        };
    });
    server.tool("request_assistance", RequestAssistanceInputSchema.shape, async ({ requesting_agent_id, task_description, required_capabilities, target_agent_id, urgency, }) => {
        let message_content = `Assistance Request (Urgency: ${urgency}) from ${requesting_agent_id}:\nTask: ${task_description}`;
        if (required_capabilities && required_capabilities.length > 0) {
            message_content += `\nRequired Capabilities: ${required_capabilities.join(", ")}`;
        }
        let recipient_text = "";
        let final_recipient_ids = [];
        let sentMessage; // Use Message type
        if (target_agent_id) {
            const target_ids = Array.isArray(target_agent_id)
                ? target_agent_id
                : [target_agent_id];
            final_recipient_ids = target_ids;
            if (final_recipient_ids.length === 1) {
                sentMessage = await storeMessage({
                    sender_id: requesting_agent_id,
                    recipient_id: final_recipient_ids[0],
                    content: message_content,
                    urgent: urgency === "high",
                });
                recipient_text = `specific agent ${final_recipient_ids[0]}`;
            }
            else {
                sentMessage = await storeMessage({
                    sender_id: requesting_agent_id,
                    recipient_ids: final_recipient_ids,
                    content: message_content,
                    urgent: urgency === "high",
                });
                recipient_text = `${final_recipient_ids.length} specific agents`;
            }
        }
        else {
            const potential_recipients = await getAllAgents(undefined, ["available", "idle"], // Changed "online" to "available"
            required_capabilities);
            const recipient_ids = potential_recipients
                .filter((agent) => agent.id !== requesting_agent_id)
                .map((agent) => agent.id);
            if (recipient_ids.length === 0) {
                recipient_text = "no suitable agents found";
                console.warn(`[ASSISTANCE] No suitable agents found for request from ${requesting_agent_id}`);
                return {
                    content: [
                        {
                            type: "text",
                            text: `Assistance request failed: No suitable agents found.`,
                        },
                    ],
                    data: { status: "failed_no_agents" },
                };
            }
            final_recipient_ids = recipient_ids;
            sentMessage = await storeMessage({
                sender_id: requesting_agent_id,
                recipient_ids: final_recipient_ids,
                content: message_content,
                urgent: urgency === "high",
            });
            recipient_text = `${final_recipient_ids.length} suitable agent(s)`;
        }
        return {
            content: [
                {
                    type: "text",
                    text: `Assistance request sent to ${recipient_text}. Message ID: ${sentMessage.id}`,
                },
            ],
            data: {
                requesting_agent_id,
                task_description,
                required_capabilities,
                target_agent_id,
                urgency,
                status: "request_sent",
                timestamp: new Date().toISOString(),
                message_id: sentMessage.id,
            },
        };
    });
    server.tool("delegate_subtask", DelegateSubtaskInputSchema.shape, async ({ coordinator_agent_id, assigned_agent_id, subtask_id, subtask_description, parent_task_id, deadline, contextual_data, }) => {
        let message_content = `Task Delegation from ${coordinator_agent_id}:\nSubtask ID: ${subtask_id}\nDescription: ${subtask_description}\n${parent_task_id ? `Parent Task: ${parent_task_id}\n` : ""}${deadline ? `Deadline: ${deadline}\n` : ""}`;
        if (contextual_data) {
            message_content += `Context: ${typeof contextual_data === "string"
                ? contextual_data
                : JSON.stringify(contextual_data)}\n`;
        }
        message_content += `Please confirm receipt and report status updates.`;
        const sentMessage = await storeMessage({
            sender_id: coordinator_agent_id,
            recipient_id: assigned_agent_id,
            content: message_content,
            urgent: true,
        });
        const statusUpdated = await updateAgentStatus(assigned_agent_id, "working", // Changed "busy" to "working"
        `Subtask ${subtask_id}: ${subtask_description}`);
        if (!statusUpdated) {
            console.warn(`[DELEGATION] Failed to update status for agent ${assigned_agent_id} after delegation.`);
        }
        return {
            content: [
                {
                    type: "text",
                    text: `Subtask ${subtask_id} delegated to ${assigned_agent_id}. Message ID: ${sentMessage.id}`,
                },
            ],
            data: {
                coordinator_agent_id,
                assigned_agent_id,
                subtask_id,
                subtask_description,
                parent_task_id,
                deadline,
                contextual_data,
                status: "delegated",
                timestamp: new Date().toISOString(),
                message_id: sentMessage.id,
            },
        };
    });
    server.tool("evaluate_contribution", EvaluateContributionInputSchema.shape, async ({ evaluating_agent_id, contributing_agent_id, contribution_ref, evaluation_criteria, comments, }) => {
        console.log(`[EVALUATION] Agent ${evaluating_agent_id} evaluated contribution ${contribution_ref} from ${contributing_agent_id}:`);
        if (evaluation_criteria)
            console.log(`  Criteria: ${JSON.stringify(evaluation_criteria)}`);
        if (comments)
            console.log(`  Comments: ${comments}`);
        // TODO: Decide on feedback loop mechanism.
        return {
            content: [
                {
                    type: "text",
                    text: `Evaluation submitted for contribution ${contribution_ref} from ${contributing_agent_id}.`,
                },
            ],
            data: {
                evaluating_agent_id,
                contributing_agent_id,
                contribution_ref,
                evaluation_criteria,
                comments,
                status: "evaluation_logged",
                timestamp: new Date().toISOString(),
            },
        };
    });
    server.tool("share_plan_update", SharePlanUpdateInputSchema.shape, async ({ sender_id, recipient_id, thread_id, plan_summary, current_step, next_steps, blockers, confidence_level, related_task_id, }) => {
        if (!recipient_id && !thread_id)
            throw new Error("Either recipient_id or thread_id must be provided for share_plan_update.");
        if (recipient_id && thread_id)
            throw new Error("Cannot provide both recipient_id and thread_id for share_plan_update.");
        let message_content = `Plan Update from ${sender_id}:\nSummary: ${plan_summary}`;
        if (related_task_id)
            message_content += `\nRelated Task: ${related_task_id}`;
        if (current_step)
            message_content += `\nCurrent Step: ${current_step}`;
        if (next_steps && next_steps.length > 0)
            message_content += `\nNext Steps:\n - ${next_steps.join("\n - ")}`;
        if (blockers && blockers.length > 0)
            message_content += `\nBlockers:\n - ${blockers.join("\n - ")}`;
        if (confidence_level !== undefined)
            message_content += `\nConfidence: ${Math.round(confidence_level * 100)}%`;
        const sentMessage = await storeMessage({
            sender_id,
            recipient_id,
            thread_id,
            content: message_content,
            urgent: false,
        });
        return {
            content: [
                {
                    type: "text",
                    text: `Plan update sent successfully (Message ID: ${sentMessage.id}).`,
                },
            ],
            data: {
                message_id: sentMessage.id,
                sender_id,
                recipient_id,
                thread_id,
                plan_summary,
                current_step,
                next_steps,
                blockers,
                confidence_level,
                related_task_id,
                timestamp: sentMessage.timestamp,
            },
        };
    });
    server.tool("spawn_agent", "Initiates the spawning of a new agent instance (simulated).", SpawnAgentInputSchema.shape, async ({ requesting_agent_id, agent_type, role, capabilities, initial_task_description, }) => {
        const new_agent_id = `agent-${role
            .toLowerCase()
            .replace(/\s+/g, "-")}-${Date.now()}`;
        const initial_system_prompt = `You are a newly spawned AI agent.\nYour Agent ID: ${new_agent_id}\nYour Role: ${role}\nYour Capabilities: ${capabilities.join(", ")}\nYour first action MUST be to register yourself with the team server using the 'register_agent' tool with these details.\nAfter successful registration, use the 'report_status' tool to set your status to 'online'.\nThen, check for messages using 'check_new_messages' and 'get_messages'.\n${initial_task_description
            ? `Your initial objective is: ${initial_task_description}`
            : "Await instructions from your coordinator after reporting online."}`;
        console.log(`[SPAWN_AGENT] Request from ${requesting_agent_id} to spawn ${role} (${agent_type}) with ID ${new_agent_id}`);
        console.log(`[SPAWN_AGENT] Initial Prompt for ${new_agent_id}:\n---\n${initial_system_prompt}\n---`);
        let spawn_method_used = "none";
        let spawn_success = false;
        let spawn_error = null;
        let requires_ui_automation = false;
        const final_initial_system_prompt = agent_type === "generic-worker"
            ? `Environment Info:\nAGENT_ID=${new_agent_id}\nROLE=${role}\nCAPABILITIES=${capabilities.join(",")}\n\n${initial_system_prompt}`
            : initial_system_prompt;
        try {
            if (agent_type === "claude-desktop") {
                spawn_method_used = "execute_command + omniparser_autogui_mcp";
                requires_ui_automation = true;
                console.log(`[SPAWN_AGENT] --> ACTION NEEDED: Run command 'claude'`);
                console.log(`[SPAWN_AGENT] --> ACTION NEEDED: Use UI automation (omniparser_autogui_mcp) to input prompt for ${new_agent_id}.`);
                spawn_error =
                    "Requires external execution of 'claude' command and subsequent UI automation.";
                spawn_success = true;
            }
            else if (agent_type === "cline-vscode" ||
                agent_type === "roocode-vscode") {
                spawn_method_used = "omniparser_autogui_mcp";
                requires_ui_automation = true;
                console.log(`[SPAWN_AGENT] --> ACTION NEEDED: Use UI automation (omniparser_autogui_mcp) for ${agent_type} to input prompt for ${new_agent_id}.`);
                spawn_error =
                    "Requires external execution of UI automation sequence.";
                spawn_success = true;
            }
            else if (agent_type === "generic-worker") {
                spawn_method_used = "execute_command (generic-worker)";
                const genericWorkerCommand = `echo "[SPAWN_AGENT] Placeholder: Launch generic worker command needed here. Initial prompt follows:" && echo "${final_initial_system_prompt}"`;
                console.warn(`[SPAWN_AGENT] Placeholder: Using echo command for generic worker ${new_agent_id}. Replace with actual launch command.`);
                console.log(`[SPAWN_AGENT] --> ACTION NEEDED: Replace placeholder command with actual launch mechanism.`);
                spawn_error =
                    "Actual launch command for generic worker is unknown/not implemented.";
                spawn_success = true;
            }
        }
        catch (e) {
            console.error(`[SPAWN_AGENT] Error during spawn attempt simulation: ${e.message}`);
            spawn_error = e.message;
            spawn_success = false;
        }
        let recommended_action = {
            type: "error",
            details: spawn_error || "Unknown spawn error",
        };
        if (spawn_success) {
            if (requires_ui_automation) {
                recommended_action = {
                    type: "ui_automation_sequence",
                    description: `Requires UI automation for ${agent_type} using prompt for ${new_agent_id}.`,
                };
            }
            else if (agent_type === "generic-worker") {
                recommended_action = {
                    type: "command",
                    command: `echo "Placeholder command for ${new_agent_id}"`,
                    description: "Execute generic worker launch command (placeholder).",
                };
            }
        }
        const follow_up_instructions = `Spawn action prepared for agent '${new_agent_id}' (${role}, ${agent_type}). Now, execute the 'recommended_action' detailed in the data field. Afterwards, monitor for registration using 'get_agent_status' or '/agents'.\n\n**Initial System Prompt for ${new_agent_id} (Manual Fallback):**\n\`\`\`\n${final_initial_system_prompt}\n\`\`\``;
        return {
            content: [{ type: "text", text: follow_up_instructions }],
            data: {
                requesting_agent_id,
                agent_type,
                role,
                capabilities,
                proposed_agent_id: new_agent_id,
                initial_system_prompt: final_initial_system_prompt,
                recommended_action,
                status: spawn_success ? "action_prepared" : "spawn_failed",
                error: spawn_error,
                timestamp: new Date().toISOString(),
            },
        };
    });
}
// Mock implementation functions (kept for tools that still use them)
async function decomposeTask(task, availableModels) {
    console.error(`Decomposing task: ${task}`);
    return [
        {
            id: "subtask-1",
            description: "Research and data gathering",
            required_capabilities: ["research", "data_analysis"],
        },
        {
            id: "subtask-2",
            description: "Code implementation",
            required_capabilities: ["code_generation", "debugging"],
        },
        {
            id: "subtask-3",
            description: "Content creation and documentation",
            required_capabilities: ["text_generation", "creative_writing"],
        },
        {
            id: "subtask-4",
            description: "Testing and validation",
            required_capabilities: ["code_analysis", "data_analysis"],
        },
    ];
}
async function assignSubtasks(subtasks, availableModels) {
    console.error(`Assigning ${subtasks.length} subtasks to ${availableModels.length} models`);
    return subtasks.map((subtask) => {
        const eligibleModels = availableModels.filter((model) => subtask.required_capabilities.every((cap) => model.capabilities.includes(cap)));
        const assignedModel = eligibleModels.length > 0 ? eligibleModels[0] : null;
        return {
            subtask_id: subtask.id,
            subtask_description: subtask.description,
            assigned_model_id: assignedModel?.id || null,
            assigned_model_type: assignedModel?.model_type || null,
            status: assignedModel ? "assigned" : "unassigned",
        };
    });
}
async function mergeResults(results) {
    console.error(`Merging results from ${results.length} subtasks`);
    return `# Merged Results\n\n## Summary\nThis is a combined result from ${results.length} different models working on complementary subtasks.\n\n## Detailed Results\n${results
        .map((result) => `\n### Subtask: ${result.subtask_id}\n**Model**: ${result.model_id}\n\n${result.content}\n`)
        .join("\n")}\n\n## Conclusion\nThe collaborative effort has produced a comprehensive solution by leveraging the strengths of different models.`;
}
async function compareModels(modelIds, capabilities) {
    console.error(`Comparing models: ${modelIds.join(", ")}`);
    const allCapabilities = capabilities || [
        "text_generation",
        "code_generation",
        "data_analysis",
        "research",
        "creative_writing",
        "debugging",
        "multimodal_analysis",
    ];
    const modelData = {
    /* Mock data as before */
    }; // Assume mock data is filled
    const comparisonData = {};
    modelIds.forEach((id) => {
        if (modelData[id]) {
            comparisonData[id] = {
                name: modelData[id].name,
                model_type: modelData[id].model_type,
                capabilities: {},
            };
            allCapabilities.forEach((cap) => {
                if (modelData[id].capabilities[cap] !== undefined) {
                    comparisonData[id].capabilities[cap] =
                        modelData[id].capabilities[cap];
                }
            });
        }
    });
    return { models: comparisonData, capabilities: allCapabilities };
}
async function createCollaborationSession(title, description, participantModelIds, coordinatorModelId) {
    console.error(`Creating collaboration session: ${title}`);
    const sessionId = `session-${Date.now()}`;
    return {
        id: sessionId,
        title,
        description,
        status: "active",
        created_at: new Date().toISOString(),
        participant_model_ids: participantModelIds,
        coordinator_model_id: coordinatorModelId,
        channel_id: `channel-${sessionId}`,
    };
}
