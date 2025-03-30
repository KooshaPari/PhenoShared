import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

/**
 * Register model-specific prompts with the MCP server
 * These prompts help facilitate collaboration between different AI models
 */
export function registerCollaborationPrompts(server: McpServer) {
	// Prompt for initiating collaboration between different models
	server.prompt(
		"collaboration_initiation",
		"Prompt for initiating collaboration between different AI models",
		(extra: any) => {
			const task_description = extra.parameters?.task_description ?? "[No task description provided]";
			const participating_models = extra.parameters?.participating_models ?? [];
			const coordinator_model_name = extra.parameters?.coordinator_model_name ?? "[Unknown Coordinator]";
            const coordinator_model_id = extra.parameters?.coordinator_model_id ?? "[Unknown Coordinator ID]";
            // Assume PM tool info is passed or configured globally
            const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist"; // Example default
            const pm_tool_create_task = extra.parameters?.pm_tool_create_task ?? "todoist_create_task"; // Example default
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh"; // Example default
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes"; // Example default

            const participantsText = participating_models
                .map((p: any) => `${p?.name ?? 'Unknown Agent'} (ID: ${p?.id ?? 'N/A'}, Role: ${p?.role ?? 'N/A'})`)
                .join(", ");

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Collaborative Task Initiation

## Task Context
**Overall Goal:** ${task_description}
**Your Agent ID:** {Your Agent ID}
**Your Role:** {Your Role}
**Coordinator:** ${coordinator_model_name} (Agent ID: ${coordinator_model_id})
**Team Members:** ${participantsText}
**Project Management Tool:** ${pm_tool_server}
**Knowledge Management Tool:** ${km_tool_server}

## Core Responsibilities & Expectations
1.  **Task Focus:** Maintain focus on assigned task(s) (\`delegate_subtask\`). Manage context across steps.
2.  **Proactive Updates:** Use \`report_status\` frequently (start task: busy, end task: idle). Send progress/blocker messages (\`send_message\`) to coordinator. Update PM tool (\`${pm_tool_server}\`) upon task completion.
3.  **Message Checking:** Use \`check_new_messages\` **very frequently**. Use \`get_messages\` if unread > 0.
4.  **Clear Communication:** Use precise Agent IDs. Reference task/subtask IDs in messages.
5.  **Collaboration & Evaluation:** Analyze problems, share insights. Use \`evaluate_contribution\` for feedback on others' work. Store key findings/decisions using \`${km_tool_server}\` (\`${km_tool_add_node}\`).
6.  **Tool Usage:** Master available tools: Communication (\`send_message\`, \`broadcast_message\`, \`transfer_file\`, \`check_new_messages\`, \`get_messages\`), Status (\`report_status\`, \`get_agent_status\`), Orchestration (\`request_assistance\`, \`delegate_subtask\`, \`spawn_agent\`, \`decompose_task\`, \`assign_subtasks\`, \`merge_results\`), Feedback (\`evaluate_contribution\`), PM (\`${pm_tool_server}\`), KM (\`${km_tool_server}\`), Version Control (\`git\`, \`server-github\`, \`execute_command\` for git actions), Research (\`brave-search\`, \`fetch`), etc.
7.  **Assistance:** Use \`request_assistance\` if blocked. Check agent availability/capabilities (\`/agents\`, \`get_agent_status\`).
8.  **Version Control (if applicable):** Follow branching strategy (create branch per subtask), commit frequently, integrate main branch changes before PR, handle conflicts (attempt reasoning/manual, verify with tests, escalate if needed).

## Initial Action
*   **If Coordinator:**
    1. Use \`decompose_task\` to break down: "${task_description}".
    2. Assess team needs. If necessary, use \`spawn_agent\` to request new agents (requires external action to fulfill).
    3. Use \`assign_subtasks\` to plan assignments.
    4. For each subtask, use \`delegate_subtask\` to assign it AND use \`${pm_tool_server}.${pm_tool_create_task}\` to log it in the PM system.
    5. Use \`report_status\` (status: 'busy', task: 'Coordinating Task Initiation').
*   **If Participant:**
    1. Use \`report_status\` (status: 'online').
    2. Use \`check_new_messages\` frequently to await assignment via \`delegate_subtask\` from ${coordinator_model_name}.`,
						},
					},
				],
				_meta: { // Define parameters expected by this prompt template
					parameters: {
						task_description: { type: "string", description: "Overall task description" },
						participating_models: { type: "array", items: { type: "object", properties: { id: {type: "string"}, name: {type: "string"}, role: {type: "string"} }, required: ["id", "name", "role"] }, description: "List of agent objects" },
						coordinator_model_name: { type: "string", description: "Coordinator agent name" },
                        coordinator_model_id: { type: "string", description: "Coordinator agent ID" },
                        pm_tool_server: { type: "string", description: "Name of the PM tool server (e.g., 'todoist')", optional: true },
                        pm_tool_create_task: { type: "string", description: "Name of the PM tool's task creation function (e.g., 'todoist_create_task')", optional: true },
                        km_tool_server: { type: "string", description: "Name of the KM tool server (e.g., 'memorymesh')", optional: true },
                        km_tool_add_node: { type: "string", description: "Name of the KM tool's node creation function (e.g., 'add_nodes')", optional: true },
					},
				},
			};
		}
	);

	// Prompt for model-specific strengths utilization (Task Assignment Confirmation)
	server.prompt(
		"model_strengths_utilization",
		"Prompt for leveraging the specific strengths of different AI models",
		(extra: any) => {
			const task_description = extra.parameters?.task_description ?? "[No task description provided]";
			const model_assignments = extra.parameters?.model_assignments ?? {};
            const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
            const pm_tool_complete_task = extra.parameters?.pm_tool_complete_task ?? "todoist_complete_task"; // Example
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";

            const your_subtask_description = "{Your Subtask Description - Requires dynamic injection}";
            const your_subtask_id = "{Your Subtask ID - Requires dynamic injection}";

			const assignmentText = Object.entries(model_assignments)
				.map(([agentId, task]) => `- ${agentId}: ${task}`)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Task Assignment Received

## Overall Task Context
${task_description}

## Your Assigned Subtask
**ID:** ${your_subtask_id}
**Description:** *${your_subtask_description}*

*(Full team assignments for context:)*
${assignmentText}

## Workflow & Expectations
1.  **Acknowledge & Start:** Use \`report_status\` to set status to 'busy' with your subtask description. Send a confirmation message (\`send_message\`) to your coordinator.
2.  **Version Control (If coding task):**
    *   Checkout main branch (\`git.git_checkout main\`).
    *   Pull latest changes (\`execute_command git pull origin main\`).
    *   Create your feature branch (\`git.git_create_branch feature/subtask-${your_subtask_id}-{Your Agent ID}\`).
    *   Checkout your branch (\`git.git_checkout feature/subtask-${your_subtask_id}-{Your Agent ID}\`).
3.  **Execute Subtask:** Perform the work described. Commit frequently (\`git.git_add\`, \`git.git_commit\`) if applicable.
4.  **Context & Knowledge:** If needed, query the KM system (\`${km_tool_server}.${km_tool_add_node}\`) for relevant info before starting or during work. Store significant findings or outputs.
5.  **Check Messages:** Use \`check_new_messages\`/\`get_messages\` regularly for updates.
6.  **Request Assistance:** If blocked, use \`request_assistance\`, providing subtask ID and details.
7.  **Integrate & Test (If coding task):**
    *   Before finishing, checkout main, pull latest (\`execute_command git pull origin main\`), checkout your branch, merge main (\`execute_command git merge main\`).
    *   **Handle Conflicts:** If merge fails: identify conflicts (\`git.git_status\`), gather context (logs, PM, KM), attempt reasoning merge (\`research_kit.*\`), apply if logical, otherwise attempt manual merge (\`replace_in_file\`), **run tests** (\`execute_command npm test\` or similar). If tests fail or resolution uncertain, **escalate** (\`request_assistance\`). If successful, stage (\`git.git_add\`) and commit merge (\`execute_command git commit --no-edit\`).
8.  **Completion & Handoff:**
    *   Push branch (\`execute_command git push origin feature/...\`) if applicable.
    *   Create PR (\`server-github.create_pull_request\`) if applicable, assigning coordinator.
    *   Share final results/summary via \`send_message\` (and \`transfer_file\` if needed) to coordinator.
    *   Update PM system: Use \`${pm_tool_server}.${pm_tool_complete_task}\` with your subtask description/ID.
    *   Update status: Use \`report_status\` (status: 'idle', task: null).
                        // Note: Need a way to pass the specific agent's subtask description here
					},
				},
			};
		}
	);

	// Prompt for cross-model knowledge transfer
	server.prompt(
		"knowledge_transfer",
		"Prompt for transferring knowledge between different AI models",
		(extra: any) => {
			const source_model_name = extra.parameters?.source_model_name ?? "[Unknown Source]";
            const source_model_id = extra.parameters?.source_model_id ?? "[Unknown Source ID]";
			const target_model_name = extra.parameters?.target_model_name ?? "[Unknown Target]";
            const target_model_id = extra.parameters?.target_model_id ?? "[Unknown Target ID]";
			const knowledge_domain = extra.parameters?.knowledge_domain ?? "[Undefined Domain]";
			const key_concepts = extra.parameters?.key_concepts ?? [];

			const conceptsList = key_concepts
				.map((concept: string) => `- ${concept}`)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Knowledge Transfer: ${knowledge_domain}

## Transfer Context
**From:** ${source_model_name} (Agent ID: ${source_model_id})
**To:** ${target_model_name} (Agent ID: ${target_model_id})
**Domain:** ${knowledge_domain}

## Key Concepts
${conceptsList}

## Transfer Guidelines
**For ${target_model_name} (Recipient):**
1.  Acknowledge receipt and state your current understanding of the concepts.
2.  Ask specific, clarifying questions about anything unclear.
3.  Connect the new information to your existing knowledge or capabilities.
4.  Suggest potential applications based on your understanding.
5.  Use \`check_new_messages\` to receive further explanations.

**For ${source_model_name} (Provider):**
1.  Explain concepts clearly, considering ${target_model_name}'s likely capabilities.
2.  Use examples and analogies where helpful.
3.  Patiently address questions and correct misunderstandings.
4.  Suggest how ${target_model_name} might leverage this knowledge.
5.  Use \`check_new_messages\` for questions from the recipient.

## Transfer Goal
Ensure ${target_model_name} effectively integrates this knowledge.
*   **Recipient (${target_model_name}):** After receiving explanations, confirm understanding or ask further questions via \`send_message\`. Use \`evaluate_contribution\` on the explanation message to provide feedback on clarity.
*   **Provider (${source_model_name}):** Check for messages (\`check_new_messages\`, \`get_messages\`) from the recipient and respond to questions.`,
						},
					},
				],
				_meta: {
					parameters: {
						source_model_name: {
							type: "string",
							description: "Name of the agent providing the knowledge",
						},
                        source_model_id: {
                            type: "string",
                            description: "ID of the agent providing the knowledge",
                        },
						target_model_name: {
							type: "string",
							description: "Name of the agent receiving the knowledge",
						},
                        target_model_id: {
                            type: "string",
                            description: "ID of the agent receiving the knowledge",
                        },
						knowledge_domain: {
							type: "string",
							description: "Domain of knowledge being transferred",
						},
						key_concepts: {
							type: "array",
							items: { type: "string" },
							description: "Key concepts to be transferred",
						},
					},
				},
			};
		}
	);

	// Prompt for problem-solving workflow
	server.prompt(
		"collaborative_problem_solving",
		"Structured workflow for collaborative problem solving across different AI models",
		(extra: any) => {
			const problem_statement = extra.parameters?.problem_statement ?? "[No problem statement provided]";
			const available_agents = extra.parameters?.available_agents ?? []; // Expecting array of {id, role, strengths}

			const agentsText = available_agents
				.map(
					(agent: any) =>
						`- ${agent?.id ?? 'Unknown ID'} (${agent?.role ?? 'Unknown Role'}): ${(agent?.strengths ?? []).join(", ")}`
				)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Collaborative Problem Solving Framework

## Problem Statement
${problem_statement}

## Available Agents and Roles/Strengths
${agentsText} // Format: - Agent ID (Role): Strengths Summary

## Collaborative Workflow & Expectations
1.  **Problem Analysis** (All Agents)
    *   Decompose the problem from your role's perspective.
    *   Identify challenges, constraints, and success criteria.
    *   Share analysis proactively using \`send_message\` or \`broadcast_message\`.
2.  **Approach Brainstorming** (All Agents)
    *   Suggest solutions leveraging your specific strengths/capabilities.
    *   Actively review and build upon suggestions from others.
3.  **Solution Design** (Coordinator-led, Team input)
    *   Coordinator integrates feasible approaches.
    *   Coordinator assigns specific subtasks using \`assign_subtasks\`.
    *   Team provides feedback on the design.
4.  **Implementation** (Assigned Agents)
    *   Use \`report_status\` to indicate starting work on your delegated subtask.
    *   Execute your assigned subtask(s). **Maintain context** across multiple steps.
    *   Provide **proactive status updates** via \`send_message\` to the coordinator for milestones/blockers. Use \`report_status\` upon completion.
    *   Use \`transfer_file\` to share results (code, documents, data) if applicable.
    *   Use \`request_assistance\` if blocked, targeting the coordinator or a relevant peer.
5.  **Evaluation & Refinement** (All Agents, Coordinated)
    *   Coordinator gathers results (via messages/files) and uses \`merge_results\`.
    *   Coordinator shares the merged result via \`broadcast_message\` or in a thread.
    *   All agents review the merged result. Use \`evaluate_contribution\` on the merged result or specific subtask results to provide feedback.
    *   Coordinator identifies refinement needs and may delegate further using \`delegate_subtask\`.

## Communication Protocol
*   **Check Messages:** Use \`check_new_messages\` **very frequently**. Follow up with \`get_messages\` if count > 0.
*   **Identify Yourself:** Always use your Agent ID as \`sender_id\`.
*   **Be Clear:** Use specific \`recipient_id\` or \`thread_id\`. Mention relevant task/subtask IDs in message content.
*   **Be Proactive:** Use \`report_status\` (start/end task, idle, online/offline). Send progress updates via messages.
*   **Provide Feedback:** Use \`evaluate_contribution\` for specific, constructive feedback on messages or results.

## Initial Step
All agents begin with **Problem Analysis**. Share your initial analysis via \`send_message\` to the coordinator or post in a designated thread. Use \`report_status\` to set status to 'busy' with 'Problem Analysis'. Coordinator, assess if the current team size/capabilities are sufficient based on initial analysis; use \`spawn_agent\` if needed to request additional agents. Prepare to synthesize analyses (\`merge_results\` conceptually) and plan assignments (\`assign_subtasks\`, \`delegate_subtask\`).`,
						},
					},
				],
				_meta: {
					parameters: {
						problem_statement: {
							type: "string",
							description: "Clear statement of the problem to solve",
						},
						available_agents: { // Changed from available_models
							type: "array",
							items: {
								type: "object",
								properties: {
                                    id: { type: "string" },
									role: { type: "string" }, // Changed from type to role
									strengths: {
										type: "array",
										items: { type: "string" },
									},
								},
                                required: ["id", "role", "strengths"]
							},
							description: "Available agents and their strengths",
						},
					},
				},
			};
		}
	);

	// Prompt for conflict resolution between models
	server.prompt(
		"model_conflict_resolution",
		"Prompt for resolving conflicts or disagreements between different AI models",
		(extra: any) => {
			const conflict_description = extra.parameters?.conflict_description ?? "[No conflict description provided]";
			const involved_agent_ids = extra.parameters?.involved_agent_ids ?? []; // Expecting array of agent IDs
			const mediator_agent_id = extra.parameters?.mediator_agent_id ?? undefined; // Expecting optional agent ID

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Conflict Resolution Framework

## Conflict Description
${conflict_description}

## Involved Agents
${involved_agent_ids.join(", ")} // Use Agent IDs
${mediator_agent_id ? `\nMediator: ${mediator_agent_id}` : ""} // Use Agent ID

## Resolution Process
1.  **State Positions:** Each involved agent clearly articulates their position, reasoning, evidence, and core concerns. Use \`send_message\` to the mediator (if present) or broadcast to the involved group.
2.  **Understand Perspectives:** Each agent actively listens (uses \`check_new_messages\`) and summarizes others' positions to confirm understanding. Identify agreements/disagreements. Ask clarifying questions.
3.  **Find Common Ground:** Identify shared objectives related to the overall task. Look for ways different viewpoints complement each other.
4.  **Generate Alternatives:** Collaboratively brainstorm solutions addressing all core concerns. Evaluate these against task goals and constraints.
5.  **Reach Consensus:** Select the best alternative. Document the decision and rationale. Mediator (or involved agents) communicates the resolution.

## Guidelines for Productive Dialogue
*   Focus on the task goal and objective evidence. Refer to specific message IDs or contribution references.
*   Acknowledge valid points before presenting counter-arguments.
*   Use \`evaluate_contribution\` to formally log feedback on specific points if appropriate, alongside discussion messages.
*   **Check messages very frequently** using \`check_new_messages\` and \`get_messages\` during active conflict resolution.

## Initial Step
Each involved agent: State your position clearly using \`send_message\` to the mediator (if applicable) and other involved agents. Reference the \`conflict_description\`. Use \`report_status\` to indicate you are 'busy' with 'Conflict Resolution'.
Mediator (if applicable): Use \`report_status\` ('busy', 'Mediating conflict...'). Use \`check_new_messages\` frequently to monitor statements. Guide the process using \`send_message\`.`,
						},
					},
				],
				_meta: {
					parameters: {
						conflict_description: {
							type: "string",
							description: "Description of the conflict or disagreement",
						},
						involved_agent_ids: { // Changed from involved_models
							type: "array",
							items: { type: "string" },
							description: "Agent IDs involved in the conflict",
						},
						mediator_agent_id: { // Changed from mediator_model
							type: "string",
                            // Removed 'optional: true' as it's not standard JSON schema, handled by non-required status
							description: "Optional Agent ID to serve as mediator",
						},
					},
                    // Ensure required parameters are listed if any (none in this case for _meta itself)
				},
			};
		}
	);
}
