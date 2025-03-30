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
            const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
            const pm_tool_create_task = extra.parameters?.pm_tool_create_task ?? "todoist_create_task";
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";

            const participantsText = participating_models
                .map((p: any) => `${p?.name ?? 'Unknown Agent'} (ID: ${p?.id ?? 'N/A'}, Role: ${p?.role ?? 'N/A'})`)
                .join(", ");

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Collaborative Task Initiation: ${task_description}

## Your Context
**Your Agent ID:** {Your Agent ID}
**Your Role:** {Your Role}
**Coordinator:** ${coordinator_model_name} (Agent ID: ${coordinator_model_id})
**Team Members:** ${participantsText}
**Project Management Tool:** ${pm_tool_server} (e.g., \`${pm_tool_create_task}\`)
**Knowledge Management Tool:** ${km_tool_server} (e.g., \`${km_tool_add_node}\`)

## Core Principles & Workflow
*   **Goal Focus:** Align all actions with the overall goal: "${task_description}".
*   **Proactive Communication:** Do not wait to be asked for status. Use \`report_status\` (busy/idle/online/offline) and \`send_message\`/\`broadcast_message\` for progress, blockers, and completions. Update the PM tool (\`${pm_tool_server}\`) when tasks change state.
*   **Active Listening:** Check for messages **constantly** using \`check_new_messages\` and retrieve them with \`get_messages\` immediately if available. Respond promptly.
*   **Clarity:** Use specific Agent IDs. Reference Task/Subtask IDs in all communications and commits. Explain your reasoning.
*   **Knowledge Sharing:** Document significant findings, decisions, or artifacts in the KM system (\`${km_tool_server}\`) using tools like \`${km_tool_add_node}\`. Query it before starting work.
*   **Feedback Loop:** Use \`evaluate_contribution\` to provide constructive feedback on others' work or messages to improve team performance.
*   **Help Seeking:** If blocked for more than a short period, use \`request_assistance\`, clearly stating the problem and required capabilities or target agent.
*   **Version Control Discipline (Coding Tasks):** Strictly adhere to the branching strategy (one branch per subtask: \`feature/subtask-ID-AgentID\`). Commit small, logical changes frequently. Integrate \`main\` often. Handle conflicts methodically (context -> reason -> attempt -> test -> escalate if fail). Create clear Pull Requests.

## Initial Action Plan
*   **Coordinator Role:**
    1.  **Decompose:** Use \`decompose_task\` to break down the main goal into actionable subtasks.
    2.  **Resource Planning:** Analyze subtasks and current team (\`/agents\`). If more agents/specific skills are needed, use \`spawn_agent\`. **Crucially:** Parse the \`spawn_agent\` result's \`data.recommended_action\` and execute the specified \`command\` or UI automation \`steps\` using your available tools (\`execute_command\`, \`omniparser_autogui_mcp.*\`). Monitor registration via \`get_agent_status\`.
    3.  **Assign:** Use \`assign_subtasks\` to map subtasks to available agent roles/capabilities.
    4.  **Delegate & Track:** For each assignment, use \`delegate_subtask\` to inform the agent AND use \`${pm_tool_server}.${pm_tool_create_task}\` to create a corresponding task in the PM system.
    5.  **Report:** Use \`report_status\` (status: 'busy', task: 'Coordinating Task Initiation').
*   **Participant Role:**
    1.  **Register (if new):** Use \`register_agent\` with your details.
    2.  **Report:** Use \`report_status\` (status: 'online').
    3.  **Await Task:** Use \`check_new_messages\` frequently. Expect task details via \`delegate_subtask\` from ${coordinator_model_name} (\`get_messages\` to read).`,
						},
					},
				],
				_meta: {
					parameters: {
						task_description: { type: "string", description: "Overall task description" },
						participating_models: { type: "array", items: { type: "object", properties: { id: {type: "string"}, name: {type: "string"}, role: {type: "string"} }, required: ["id", "name", "role"] }, description: "List of agent objects" },
						coordinator_model_name: { type: "string", description: "Coordinator agent name" },
                        coordinator_model_id: { type: "string", description: "Coordinator agent ID" },
                        pm_tool_server: { type: "string", description: "Name of the PM tool server (e.g., 'todoist')" },
                        pm_tool_create_task: { type: "string", description: "Name of the PM tool's task creation function (e.g., 'todoist_create_task')" },
                        km_tool_server: { type: "string", description: "Name of the KM tool server (e.g., 'memorymesh')" },
                        km_tool_add_node: { type: "string", description: "Name of the KM tool's node creation function (e.g., 'add_nodes')" },
					},
				},
			};
		}
	);

	// Prompt for model-specific strengths utilization (Task Assignment Confirmation)
	server.prompt(
		"model_strengths_utilization",
		"Prompt confirming task assignment and detailing execution workflow",
		(extra: any) => {
			const task_description = extra.parameters?.task_description ?? "[No task description provided]";
			const model_assignments = extra.parameters?.model_assignments ?? {};
            const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
            const pm_tool_complete_task = extra.parameters?.pm_tool_complete_task ?? "todoist_complete_task";
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";
            const km_tool_search_nodes = extra.parameters?.km_tool_search_nodes ?? "search_nodes";

            // These need to be passed dynamically when invoking the prompt for a specific agent
            const your_agent_id = extra.parameters?.your_agent_id ?? "{Your Agent ID}";
            const your_subtask_id = extra.parameters?.your_subtask_id ?? "{Your Subtask ID}";
            const your_subtask_description = extra.parameters?.your_subtask_description ?? "{Your Subtask Description}";

			const assignmentText = Object.entries(model_assignments)
				.map(([agentId, task]) => `- ${agentId}: ${task}`)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Task Assignment Received: ${your_subtask_id}

## Overall Task Context
${task_description}

## Your Assigned Subtask
**ID:** ${your_subtask_id}
**Description:** *${your_subtask_description}*

*(Full team assignments for context:)*
${assignmentText}

## Execution Workflow & Expectations
1.  **Acknowledge & Start:**
    *   Use \`report_status\` (status: 'busy', current_task: 'Starting Subtask ${your_subtask_id}: ${your_subtask_description}').
    *   Send confirmation (\`send_message\`) to your coordinator.
2.  **Context Gathering:**
    *   Query KM (\`${km_tool_server}.${km_tool_search_nodes}\`) for relevant info (e.g., design docs, related tasks).
    *   Check messages (\`check_new_messages\`, \`get_messages\`) for any immediate context related to this subtask.
3.  **Version Control Setup (If coding task):**
    *   Ensure you are in the correct project directory.
    *   Checkout main branch: \`git.git_checkout main\`.
    *   Pull latest: \`execute_command git pull origin main\`.
    *   Create feature branch: \`git.git_create_branch feature/subtask-${your_subtask_id}-${your_agent_id}\`.
    *   Checkout feature branch: \`git.git_checkout feature/subtask-${your_subtask_id}-${your_agent_id}\`.
4.  **Execute Subtask:** Perform the core work.
    *   Commit frequently with clear messages (\`git.git_add . && git.git_commit -m "Subtask ${your_subtask_id}: [Your concise change description]"\`).
    *   Log significant findings/outputs to KM (\`${km_tool_server}.${km_tool_add_node}\`).
5.  **Monitor & Communicate:**
    *   Periodically check messages (\`check_new_messages\`).
    *   Report significant progress or blockers to coordinator (\`send_message\`).
6.  **Handle Blockers:** If blocked, use \`request_assistance\` (target coordinator or relevant peer, include subtask ID and specific issue). Update status (\`report_status\` 'busy', 'Blocked on Subtask ${your_subtask_id} - [Reason]').
7.  **Integration & Testing (If coding task):**
    *   Pull latest changes (\`execute_command git pull origin main\`).
    *   Create your feature branch (\`git.git_create_branch feature/subtask-${your_subtask_id}-{Your Agent ID}\`).
    *   Checkout your branch (\`git.git_checkout feature/subtask-${your_subtask_id}-{Your Agent ID}\`).
3.  **Execute Subtask:** Perform the work described. Commit frequently (\`git.git_add\`, \`git.git_commit\`) if applicable.
4.  **Context & Knowledge:** If needed, query the KM system (\`${km_tool_server}.${km_tool_search_nodes}\`) for relevant info before starting or during work. Store significant findings or outputs using \`${km_tool_server}.${km_tool_add_node}\`.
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
9.  **Feedback:** Use \`evaluate_contribution\` for feedback on inputs from others if relevant.`,
						},
					},
				],
				_meta: {
					parameters: {
						task_description: { type: "string", description: "Overall task description" },
						model_assignments: { type: "object", additionalProperties: { type: "string" }, description: "Map of agent IDs to their assigned subtasks" },
                        pm_tool_server: { type: "string", description: "Name of the PM tool server" },
                        pm_tool_complete_task: { type: "string", description: "Name of the PM tool's task completion function" },
                        km_tool_server: { type: "string", description: "Name of the KM tool server" },
                        km_tool_add_node: { type: "string", description: "Name of the KM tool's node creation function" },
                        km_tool_search_nodes: { type: "string", description: "Name of the KM tool's node search function" },
                        // Note: Need agent_id, subtask_id, subtask_description injected dynamically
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
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";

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
1.  Acknowledge receipt (\`send_message\`) and state current understanding.
2.  Ask clarifying questions (\`send_message\`).
3.  Connect to existing knowledge. Suggest applications.
4.  Use \`check_new_messages\`/\`get_messages\` for responses.
5.  Provide feedback on the explanation using \`evaluate_contribution\`.
6.  Consider storing learned concepts in KM: Use \`${km_tool_server}.${km_tool_add_node}\` to create nodes for key concepts and link them (e.g., 'explains', 'relatedTo').

**For ${source_model_name} (Provider):**
1.  Explain concepts clearly, using examples.
2.  Use \`check_new_messages\`/\`get_messages\` for questions and respond (\`send_message\`).
3.  Suggest applications for the recipient.
4.  Consider storing the explanation in KM: Use \`${km_tool_server}.${km_tool_add_node}\` (e.g., node type 'Explanation', link to concepts).

## Transfer Goal
Ensure ${target_model_name} effectively integrates this knowledge. Use feedback (\`evaluate_contribution\`) and KM logging to confirm.`,
						},
					},
				],
				_meta: {
					parameters: {
						source_model_name: { type: "string", description: "Source agent name" },
                        source_model_id: { type: "string", description: "Source agent ID" },
						target_model_name: { type: "string", description: "Target agent name" },
                        target_model_id: { type: "string", description: "Target agent ID" },
						knowledge_domain: { type: "string", description: "Domain of knowledge" },
						key_concepts: { type: "array", items: { type: "string" }, description: "Key concepts" },
                        km_tool_server: { type: "string", description: "KM tool server name" },
                        km_tool_add_node: { type: "string", description: "KM tool node creation function" },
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
			const available_agents = extra.parameters?.available_agents ?? [];
            const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
            const pm_tool_create_task = extra.parameters?.pm_tool_create_task ?? "todoist_create_task";
            const pm_tool_complete_task = extra.parameters?.pm_tool_complete_task ?? "todoist_complete_task";
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";
            const km_tool_search_nodes = extra.parameters?.km_tool_search_nodes ?? "search_nodes";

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
${agentsText}

## Tools Reference
*   **PM:** \`${pm_tool_server}\` (Use \`${pm_tool_create_task}\`, \`${pm_tool_complete_task}\`)
*   **KM:** \`${km_tool_server}\` (Use \`${km_tool_add_node}\`, \`${km_tool_search_nodes}\`)
*   **Comms:** \`send_message\`, \`broadcast_message\`, \`check_new_messages\`, \`get_messages\`, \`transfer_file\`
*   **Status:** \`report_status\`, \`get_agent_status\`
*   **Orchestration:** \`decompose_task\`, \`assign_subtasks\`, \`delegate_subtask\`, \`spawn_agent\`, \`merge_results\`, \`request_assistance\`
*   **Feedback:** \`evaluate_contribution\`
*   **Code:** \`git.*\`, \`server-github.*\`, \`execute_command\` (for git pull/push/merge/commit)
*   **Research:** \`brave-search\`, \`fetch\`

## Collaborative Workflow & Expectations
1.  **Problem Analysis** (All Agents):
    *   Use \`report_status\` ('busy', 'Analyzing problem').
    *   Query KM (\`${km_tool_server}.${km_tool_search_nodes}\`) for existing context.
    *   Analyze problem, identify challenges/constraints/criteria.
    *   Share analysis via \`send_message\` to coordinator or thread.
2.  **Approach Brainstorming** (All Agents):
    *   Suggest solutions leveraging your strengths. Use \`send_message\`.
    *   Review others' suggestions (\`check_new_messages\`, \`get_messages\`). Provide feedback (\`evaluate_contribution\`).
3.  **Solution Design** (Coordinator):
    *   Synthesize brainstorming. Integrate feasible approaches.
    *   Use \`assign_subtasks\` to plan work distribution.
    *   Log design decisions in KM (\`${km_tool_server}.${km_tool_add_node}\`).
    *   Consider team capacity; use \`spawn_agent\` if needed (requires external action).
4.  **Task Delegation** (Coordinator):
    *   For each subtask: Use \`delegate_subtask\` AND \`${pm_tool_server}.${pm_tool_create_task}\`.
5.  **Implementation** (Assigned Agents):
    *   Use \`report_status\` ('busy', 'Working on subtask X').
    *   Follow Git workflow if coding (branch, pull, code, commit, integrate, test, handle conflicts, escalate via \`request_assistance\` if needed).
    *   Use \`transfer_file\` for artifacts.
    *   Report progress/blockers (\`send_message\`).
    *   On completion: Push/PR if applicable, notify coordinator (\`send_message\`), update PM (\`${pm_tool_server}.${pm_tool_complete_task}\`), update status (\`report_status\` 'idle').
6.  **Evaluation & Refinement** (All Agents, Coordinated):
    *   Coordinator gathers results, uses \`merge_results\`.
    *   Coordinator shares merged result (\`broadcast_message\`).
    *   All review; provide feedback (\`evaluate_contribution\`).
    *   Coordinator identifies refinements, potentially delegates again (\`delegate_subtask\`). Log final outcome in KM.

## Communication Protocol
*   **Check Messages:** VERY FREQUENTLY (\`check_new_messages\`, then \`get_messages\`).
*   **Identify:** Use your Agent ID (\`sender_id\`). Target precisely (\`recipient_id\`, \`thread_id\`). Reference task IDs.
*   **Be Proactive:** Use \`report_status\`. Send updates. Don't wait.
*   **Feedback:** Use \`evaluate_contribution\` constructively.

## Initial Step
All agents: Start **Problem Analysis**. Use \`report_status\`. Coordinator: Prepare to synthesize, plan assignments (\`assign_subtasks\`), and potentially request new agents using \`spawn_agent\` (remembering to parse the result and execute the recommended follow-up actions using appropriate tools like \`execute_command\` or \`omniparser_autogui_mcp.*\`).`,
						},
					},
				],
				_meta: {
					parameters: {
						problem_statement: { type: "string", description: "Problem statement" },
						available_agents: { type: "array", items: { type: "object", properties: { id: {type: "string"}, role: {type: "string"}, strengths: { type: "array", items: { type: "string" } } }, required: ["id", "role", "strengths"] }, description: "Available agents" },
                        pm_tool_server: { type: "string", description: "PM tool server name" },
                        pm_tool_create_task: { type: "string", description: "PM tool create task function" },
                        pm_tool_complete_task: { type: "string", description: "PM tool complete task function" },
                        km_tool_server: { type: "string", description: "KM tool server name" },
                        km_tool_add_node: { type: "string", description: "KM tool add node function" },
                        km_tool_search_nodes: { type: "string", description: "KM tool search nodes function" },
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
			const involved_agent_ids = extra.parameters?.involved_agent_ids ?? [];
			const mediator_agent_id = extra.parameters?.mediator_agent_id ?? undefined;
            const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
            const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";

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
1.  **State Positions:** Each involved agent clearly states position, reasoning, evidence via \`send_message\` to mediator/group. Use \`report_status\` ('busy', 'Conflict Resolution - Stating Position').
2.  **Understand Perspectives:** Use \`check_new_messages\`/\`get_messages\`. Summarize others' positions to confirm understanding (\`send_message\`). Ask clarifying questions.
3.  **Find Common Ground:** Identify shared task objectives.
4.  **Generate Alternatives:** Brainstorm solutions addressing core concerns.
5.  **Reach Consensus:** Select best alternative. Mediator/group documents decision (\`send_message\`) and logs it in KM (\`${km_tool_server}.${km_tool_add_node}\`, type 'Decision').

## Guidelines for Productive Dialogue
*   Focus on task goal, evidence. Reference message IDs.
*   Acknowledge valid points.
*   Use \`evaluate_contribution\` for specific feedback if needed.
*   **Check messages very frequently** (\`check_new_messages\`, \`get_messages\`).

## Initial Step
Involved agents: State position (\`send_message\`), report status (\`report_status\`).
Mediator: Report status (\`report_status\`), monitor messages (\`check_new_messages\`), guide process (\`send_message\`).`,
						},
					},
				],
				_meta: {
					parameters: {
						conflict_description: { type: "string", description: "Conflict description" },
						involved_agent_ids: { type: "array", items: { type: "string" }, description: "Involved agent IDs" },
						mediator_agent_id: { type: "string", description: "Optional mediator agent ID" }, // Removed optional: true, handled by not being required
                        km_tool_server: { type: "string", description: "KM tool server name" },
                        km_tool_add_node: { type: "string", description: "KM tool add node function" },
					},
                    // No required array means all parameters are optional by default in standard JSON Schema,
                    // but the prompt logic assumes they are provided or have defaults.
                    // Explicitly defining required parameters in _meta might be supported by the SDK,
                    // but for now, we rely on the prompt function's handling of defaults (?? operator).
				},
			};
		}
	);
}
