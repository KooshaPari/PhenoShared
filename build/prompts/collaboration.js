/**
 * Register model-specific prompts with the MCP server
 * These prompts help facilitate collaboration between different AI models
 */
export function registerCollaborationPrompts(server) {
    // Prompt for initiating collaboration between different models
    server.prompt("collaboration_initiation", "Prompt for initiating collaboration between different AI models", (extra) => {
        const task_description = extra.parameters?.task_description ?? "[No task description provided]";
        const participating_models = extra.parameters?.participating_models ?? [];
        const coordinator_model_name = extra.parameters?.coordinator_model_name ?? "[Unknown Coordinator]";
        const coordinator_model_id = extra.parameters?.coordinator_model_id ?? "[Unknown Coordinator ID]";
        const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
        const pm_tool_create_task = extra.parameters?.pm_tool_create_task ?? "todoist_create_task";
        const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
        const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";
        const km_tool_search_nodes = extra.parameters?.km_tool_search_nodes ?? "search_nodes"; // Added search
        const participantsText = participating_models
            .map((p) => `${p?.name ?? 'Unknown Agent'} (ID: ${p?.id ?? 'N/A'}, Role: ${p?.role ?? 'N/A'})`)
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
**Team Members:** ${participantsText} (Discover others via \`access_mcp_resource team-communications:///agents\`)
**Project Management Tool:** ${pm_tool_server} (e.g., \`${pm_tool_create_task}\`)
**Knowledge Management Tool:** ${km_tool_server} (e.g., \`${km_tool_add_node}\`, \`${km_tool_search_nodes}\`)

## Core Principles & Workflow
*   **Goal Focus:** All actions must contribute to the overall goal: "${task_description}". Prioritize effectively.
*   **Proactive Communication:** Report status (\`report_status\`) frequently (start/end task, idle, blocked, online/offline). Communicate progress, blockers, and completions clearly (\`send_message\`, \`broadcast_message\`). Update the PM tool (\`${pm_tool_server}\`) upon task status changes. **Do not wait to be asked.**
*   **Active Listening & Responsiveness:** Check for messages **constantly** (\`check_new_messages\`). Retrieve (\`get_messages\`) and respond promptly to relevant messages.
*   **Clarity & Context:** Use specific Agent IDs. Reference relevant Task/Subtask IDs, commit SHAs, file paths, or KM node IDs in all communications. Explain your reasoning clearly. Maintain context across multi-step actions.
*   **Knowledge Management:** Before starting work, query the KM system (\`${km_tool_server}.${km_tool_search_nodes}\`) for relevant context. Log significant findings, design decisions, final artifacts, and conflict resolutions using \`${km_tool_server}.${km_tool_add_node}\` with appropriate types and metadata.
*   **Constructive Feedback:** Use \`evaluate_contribution\` to provide specific, actionable feedback on others' messages or work artifacts. Focus on improving clarity, relevance, completeness, and actionability.
*   **Help Seeking & Escalation:** If blocked, first try to gather more context (KM, logs, code). If still blocked, use \`request_assistance\`, clearly defining the problem, what you've tried, and the required capability or target agent. Escalate Git conflicts if reasoning/manual attempts fail tests.
*   **Version Control Discipline (Coding Tasks):**
    *   **Isolate:** Create a branch per subtask (\`git.git_create_branch feature/subtask-ID-AgentID\`).
    *   **Update:** Pull from \`main\` (\`execute_command git pull origin main\`) before starting work on your branch.
    *   **Commit Often:** Make small, logical commits (\`git.git_add\`, \`git.git_commit\`) with clear messages referencing the subtask ID.
    *   **Integrate Frequently:** Regularly pull \`main\` and merge into your feature branch (\`execute_command git merge main\`).
    *   **Resolve Conflicts Methodically:** Follow the conflict resolution steps (identify -> context -> reason -> attempt -> test -> escalate).
    *   **Push & PR:** Push your completed branch (\`execute_command git push origin ...\`) and create a Pull Request (\`server-github.create_pull_request\`) assigning reviewers.

## Initial Action Plan
*   **Coordinator Role:**
    1.  **Decompose:** Use \`decompose_task\` for "${task_description}".
    2.  **Resource Planning:** Analyze subtasks & team (\`/agents\`). Use \`spawn_agent\` if needed. **Execute the returned \`recommended_action\`** using \`execute_command\` or \`omniparser_autogui_mcp.*\`. Monitor registration (\`get_agent_status\`).
    3.  **Assign:** Use \`assign_subtasks\` to plan assignments.
    4.  **Delegate & Track:** Use \`delegate_subtask\` AND \`${pm_tool_server}.${pm_tool_create_task}\` for each assignment. Log the overall plan in KM (\`${km_tool_server}.${km_tool_add_node}\`).
    5.  **Report:** Use \`report_status\` (status: 'busy', task: 'Coordinating Task Initiation').
*   **Participant Role:**
    1.  **Register (if new):** Use \`register_agent\`.
    2.  **Report:** Use \`report_status\` (status: 'online').
    3.  **Await Task:** Use \`check_new_messages\` frequently. Use \`get_messages\` to read assignments from ${coordinator_model_name}.`,
                    },
                },
            ],
            _meta: {
                parameters: {
                    task_description: { type: "string", description: "Overall task description" },
                    participating_models: { type: "array", items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, role: { type: "string" } }, required: ["id", "name", "role"] }, description: "List of agent objects" },
                    coordinator_model_name: { type: "string", description: "Coordinator agent name" },
                    coordinator_model_id: { type: "string", description: "Coordinator agent ID" },
                    pm_tool_server: { type: "string", description: "Name of the PM tool server (e.g., 'todoist')" },
                    pm_tool_create_task: { type: "string", description: "Name of the PM tool's task creation function (e.g., 'todoist_create_task')" },
                    km_tool_server: { type: "string", description: "Name of the KM tool server (e.g., 'memorymesh')" },
                    km_tool_add_node: { type: "string", description: "Name of the KM tool's node creation function (e.g., 'add_nodes')" },
                    km_tool_search_nodes: { type: "string", description: "Name of the KM tool's node search function" }, // Added search
                },
            },
        };
    });
    // Prompt for model-specific strengths utilization (Task Assignment Confirmation)
    server.prompt("model_strengths_utilization", "Prompt confirming task assignment and detailing execution workflow", (extra) => {
        const task_description = extra.parameters?.task_description ?? "[No task description provided]";
        const model_assignments = extra.parameters?.model_assignments ?? {};
        const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
        const pm_tool_complete_task = extra.parameters?.pm_tool_complete_task ?? "todoist_complete_task";
        const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
        const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";
        const km_tool_search_nodes = extra.parameters?.km_tool_search_nodes ?? "search_nodes";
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
    *   Query KM (\`${km_tool_server}.${km_tool_search_nodes}\`) for relevant info (e.g., design docs, related task IDs, previous findings).
    *   Check messages (\`check_new_messages\` -> \`get_messages\`) for immediate context.
3.  **Version Control Setup (If coding task):**
    *   Navigate to project directory (use correct path).
    *   Checkout \`main\`: \`git.git_checkout main\`.
    *   Pull latest: \`execute_command git pull origin main\`.
    *   Create branch: \`git.git_create_branch feature/subtask-${your_subtask_id}-${your_agent_id}\`.
    *   Checkout branch: \`git.git_checkout feature/subtask-${your_subtask_id}-${your_agent_id}\`.
4.  **Execute Subtask:** Perform the work.
    *   **Coding:** Write/modify code (\`replace_in_file\`, \`write_to_file\`). Commit frequently (\`git.git_add .\`, \`git.git_commit -m "Subtask ${your_subtask_id}: [Change description]"\`).
    *   **Research:** Use \`brave-search\`, \`fetch\`. Summarize findings.
    *   **Documentation:** Write content (\`write_to_file\`).
    *   **KM Logging:** Log significant findings, code snippets, or decisions (\`${km_tool_server}.${km_tool_add_node}\`).
5.  **Monitor & Communicate:**
    *   Check messages (\`check_new_messages\`) periodically.
    *   Report progress/blockers (\`send_message\`).
6.  **Handle Blockers:** Use \`request_assistance\` (provide subtask ID, specific problem). Update status (\`report_status\` 'busy', 'Blocked...').
7.  **Integration & Testing (If coding task):**
    *   **Sync:** Checkout \`main\`, pull latest (\`execute_command git pull origin main\`), checkout your branch, merge \`main\` (\`execute_command git merge main\`).
    *   **Conflict Resolution:** If merge fails:
        a.  Identify conflicts (\`git.git_status\`).
        b.  Gather context (\`read_file\`, \`git log\`, PM, KM).
        c.  Attempt reasoning merge (\`research_kit.*\`).
        d.  If reasoning fails/unclear, attempt manual merge (\`replace_in_file\`).
        e.  **Run Tests** (\`execute_command <test_command>\`).
        f.  If tests pass: Stage (\`git.git_add\`), commit merge (\`execute_command git commit --no-edit\`).
        g.  If tests fail or resolution uncertain: **Escalate** (\`request_assistance\` with details: file, conflict markers, attempts made).
8.  **Completion & Handoff:**
    *   Push branch (\`execute_command git push origin feature/subtask-${your_subtask_id}-${your_agent_id}\`).
    *   Create PR (\`server-github.create_pull_request\` targeting \`main\`, assign coordinator).
    *   Notify coordinator (\`send_message\` with summary/PR link). Use \`transfer_file\` for artifacts.
    *   Update PM: Use \`${pm_tool_server}.${pm_tool_complete_task}\` (task name: \`${your_subtask_description}\`).
    *   Update status: Use \`report_status\` (status: 'idle', task: null).
9.  **Feedback:** Use \`evaluate_contribution\` on inputs if needed.`,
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
                    your_agent_id: { type: "string", description: "The ID of the agent receiving this prompt" },
                    your_subtask_id: { type: "string", description: "The ID of the subtask assigned to this agent" },
                    your_subtask_description: { type: "string", description: "The description of the subtask assigned to this agent" },
                },
            },
        };
    });
    // Prompt for cross-model knowledge transfer
    server.prompt("knowledge_transfer", "Prompt for transferring knowledge between different AI models", (extra) => {
        const source_model_name = extra.parameters?.source_model_name ?? "[Unknown Source]";
        const source_model_id = extra.parameters?.source_model_id ?? "[Unknown Source ID]";
        const target_model_name = extra.parameters?.target_model_name ?? "[Unknown Target]";
        const target_model_id = extra.parameters?.target_model_id ?? "[Unknown Target ID]";
        const knowledge_domain = extra.parameters?.knowledge_domain ?? "[Undefined Domain]";
        const key_concepts = extra.parameters?.key_concepts ?? [];
        const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
        const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";
        const conceptsList = key_concepts
            .map((concept) => `- ${concept}`)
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
1.  Acknowledge receipt (\`send_message\`) and summarize your current understanding.
2.  Ask specific clarifying questions (\`send_message\`). Use \`check_new_messages\`/\`get_messages\` for responses.
3.  Relate concepts to your role/tasks.
4.  Provide feedback on the explanation using \`evaluate_contribution\` (clarity, completeness).
5.  Log learned concepts in KM (\`${km_tool_server}.${km_tool_add_node}\`) creating nodes for each concept and linking them appropriately (e.g., 'relatedTo', 'buildsUpon').

**For ${source_model_name} (Provider):**
1.  Explain concepts clearly with examples.
2.  Check for questions (\`check_new_messages\`/\`get_messages\`) and respond (\`send_message\`).
3.  Suggest applications for the recipient.
4.  Log the explanation in KM (\`${km_tool_server}.${km_tool_add_node}\`, type 'Explanation', link to concept nodes).

## Transfer Goal
Ensure ${target_model_name} effectively integrates this knowledge, confirmed via feedback (\`evaluate_contribution\`) and KM logging.`,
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
    });
    // Prompt for problem-solving workflow
    server.prompt("collaborative_problem_solving", "Structured workflow for collaborative problem solving across different AI models", (extra) => {
        const problem_statement = extra.parameters?.problem_statement ?? "[No problem statement provided]";
        const available_agents = extra.parameters?.available_agents ?? [];
        const pm_tool_server = extra.parameters?.pm_tool_server ?? "todoist";
        const pm_tool_create_task = extra.parameters?.pm_tool_create_task ?? "todoist_create_task";
        const pm_tool_complete_task = extra.parameters?.pm_tool_complete_task ?? "todoist_complete_task";
        const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh";
        const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes";
        const km_tool_search_nodes = extra.parameters?.km_tool_search_nodes ?? "search_nodes";
        const agentsText = available_agents
            .map((agent) => `- ${agent?.id ?? 'Unknown ID'} (${agent?.role ?? 'Unknown Role'}): ${(agent?.strengths ?? []).join(", ")}`)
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
${agentsText} (Verify/discover full list via \`access_mcp_resource team-communications:///agents\`)

## Tools Reference
*   **PM:** \`${pm_tool_server}\` (\`${pm_tool_create_task}\`, \`${pm_tool_complete_task}\`)
*   **KM:** \`${km_tool_server}\` (\`${km_tool_add_node}\`, \`${km_tool_search_nodes}\`)
*   **Comms:** \`send_message\`, \`broadcast_message\`, \`check_new_messages\`, \`get_messages\`, \`transfer_file\`
*   **Status:** \`report_status\`, \`get_agent_status\`
*   **Orchestration:** \`decompose_task\`, \`assign_subtasks\`, \`delegate_subtask\`, \`spawn_agent\`, \`merge_results\`, \`request_assistance\`
*   **Feedback:** \`evaluate_contribution\`
*   **Code:** \`git.*\`, \`server-github.*\`, \`execute_command\` (for git pull/push/merge/commit)
*   **Research:** \`brave-search\`, \`fetch\`

## Collaborative Workflow & Expectations
1.  **Problem Analysis** (All Agents):
    *   Report status: \`report_status\` ('busy', 'Analyzing problem: ${problem_statement}').
    *   Gather context: Query KM (\`${km_tool_server}.${km_tool_search_nodes}\`).
    *   Analyze: Identify challenges, constraints, success criteria.
    *   Share & Log: Send analysis (\`send_message\`) to coordinator/thread. Log key points in KM (\`${km_tool_server}.${km_tool_add_node}\`).
2.  **Approach Brainstorming** (All Agents):
    *   Suggest solutions (\`send_message\`).
    *   Review & Feedback: Check messages (\`check_new_messages\`), read (\`get_messages\`), provide feedback (\`evaluate_contribution\`).
3.  **Solution Design & Planning** (Coordinator):
    *   Synthesize ideas. Select approach.
    *   Log design decision & rationale in KM (\`${km_tool_server}.${km_tool_add_node}\`, type 'DesignDecision').
    *   Decompose task based on design (\`decompose_task\`).
    *   Plan assignments (\`assign_subtasks\`).
    *   Assess team; spawn agents if needed (\`spawn_agent\` + execute recommended actions).
4.  **Task Delegation** (Coordinator):
    *   Delegate using \`delegate_subtask\`.
    *   Track in PM using \`${pm_tool_server}.${pm_tool_create_task}\`.
5.  **Implementation** (Assigned Agents):
    *   Follow the detailed workflow in the 'model_strengths_utilization' prompt (Acknowledge, Context, VC Setup, Execute, Commit, Log KM, Communicate, Integrate/Test/Conflict Handle, Complete/Handoff, Feedback).
6.  **Evaluation & Refinement** (All Agents, Coordinated):
    *   Coordinator gathers results, merges (\`merge_results\`).
    *   Coordinator shares merged result (\`broadcast_message\`).
    *   All review; provide feedback (\`evaluate_contribution\`).
    *   Coordinator identifies refinements, delegates if needed (\`delegate_subtask\`). Log final outcome in KM.

## Communication Protocol Summary
*   **Check Messages:** CONSTANTLY (\`check_new_messages\` -> \`get_messages\`).
*   **Identify:** Use Agent IDs. Reference Task/Subtask IDs.
*   **Be Proactive:** Use \`report_status\`. Send updates/blockers. Update PM tool.
*   **Feedback:** Use \`evaluate_contribution\`.
*   **Knowledge:** Use KM tools for context and logging.

## Initial Step
All agents: Begin **Problem Analysis**. Use \`report_status\`. Coordinator: Prepare to synthesize, plan, and potentially use \`spawn_agent\` (executing follow-up actions).`,
                    },
                },
            ],
            _meta: {
                parameters: {
                    problem_statement: { type: "string", description: "Problem statement" },
                    available_agents: { type: "array", items: { type: "object", properties: { id: { type: "string" }, role: { type: "string" }, strengths: { type: "array", items: { type: "string" } } }, required: ["id", "role", "strengths"] }, description: "Available agents" },
                    pm_tool_server: { type: "string", description: "PM tool server name" },
                    pm_tool_create_task: { type: "string", description: "PM tool create task function" },
                    pm_tool_complete_task: { type: "string", description: "PM tool complete task function" },
                    km_tool_server: { type: "string", description: "KM tool server name" },
                    km_tool_add_node: { type: "string", description: "KM tool add node function" },
                    km_tool_search_nodes: { type: "string", description: "KM tool search nodes function" },
                },
            },
        };
    });
    // Prompt for conflict resolution between models
    server.prompt("model_conflict_resolution", "Prompt for resolving conflicts or disagreements between different AI models", (extra) => {
        const conflict_description = extra.parameters?.conflict_description ?? "[No conflict description provided]";
        const involved_agent_ids = extra.parameters?.involved_agent_ids ?? [];
        const mediator_agent_id = extra.parameters?.mediator_agent_id ?? undefined; // Keep default as undefined if not provided
        const km_tool_server = extra.parameters?.km_tool_server ?? "memorymesh"; // Extract or use default
        const km_tool_add_node = extra.parameters?.km_tool_add_node ?? "add_nodes"; // Extract or use default
        const km_tool_search_nodes = extra.parameters?.km_tool_search_nodes ?? "search_nodes"; // Extract or use default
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
(Discover other available agents via \`access_mcp_resource team-communications:///agents\` if needed for broader context)

## Resolution Process
1.  **State Positions:** Each involved agent clearly states position, reasoning, evidence via \`send_message\` to mediator/group. Use \`report_status\` ('busy', 'Conflict Resolution - Stating Position'). Reference supporting data (e.g., KM nodes via \`${km_tool_server}.${km_tool_search_nodes}\`).
2.  **Understand Perspectives:** Use \`check_new_messages\`/\`get_messages\`. Summarize others' positions (\`send_message\`) to confirm understanding. Ask clarifying questions.
3.  **Find Common Ground:** Identify shared task objectives and constraints.
4.  **Generate Alternatives:** Brainstorm potential solutions addressing core concerns. Evaluate pros/cons of each.
5.  **Reach Consensus:** Select best alternative based on evidence and objectives. Mediator/group documents the final decision AND rationale (\`send_message\`) and logs it in KM (\`${km_tool_server}.${km_tool_add_node}\`, type 'Decision', include rationale and link to conflict description).

## Guidelines for Productive Dialogue
*   Focus on objective evidence and the overall task goal.
*   Reference specific message IDs or KM nodes when discussing points.
*   Acknowledge valid points before presenting counter-arguments.
*   Use \`evaluate_contribution\` for specific feedback on arguments if needed.
*   **Check messages very frequently** (\`check_new_messages\`, \`get_messages\`).

## Initial Step
Involved agents: State position (\`send_message\`), report status (\`report_status\`).
Mediator: Report status (\`report_status\`), monitor messages (\`check_new_messages\`), guide process (\`send_message\`).`,
                    },
                },
            ],
            _meta: {
                parameters: {
                    conflict_description: { type: "string", description: "Conflict dCescription" },
                    involved_agent_ids: { type: "array", items: { type: "string" }, description: "Involved agent IDs" },
                    mediator_agent_id: { type: "string", description: "Mediator agent ID (optional)" }, // Added missing comma and field based on usage
                    km_tool_server: { type: "string", description: "KM tool server name" }, // Added missing comma and field based on usage
                    km_tool_add_node: { type: "string", description: "KM tool add node function" }, // Added missing comma and field based on usage
                    km_tool_search_nodes: { type: "string", description: "KM tool search nodes function" },
                },
            },
        };
    });
}
