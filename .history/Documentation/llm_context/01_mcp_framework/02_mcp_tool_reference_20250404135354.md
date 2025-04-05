# MCP Tool Reference Guide

## Communication Tools

- **send_message**: Send a message to another agent (`recipient_id`) or thread (`thread_id`). One of these IDs is required. An optional `urgent` flag can be set (default: false). Returns the ID of the sent message.
- **get_messages**: Retrieve messages for an agent (`agent_id`). Can be filtered by `thread_id`. Supports an optional `limit` parameter (default: 10) and an optional `since` timestamp (ISO format). Returns an array of message objects.
- **create_thread**: Create a new discussion thread. Requires `creator_id`, `title`, `participants` (array), and optional `initial_message`. Returns the `thread_id`.
- **join_thread**: Join an existing thread. Requires `agent_id` and `thread_id`. Returns thread details and message count.
- **broadcast_message**: Send a message to multiple agents specified in `recipient_ids`. Optional `urgent` flag (default: false). Returns the message ID and recipient count.
- **check_new_messages**: Checks for unread messages for a specific agent (`agent_id`). Returns an object including `unread_count`, `urgent_count`, and a `preview` array. _Note: This tool, as found in `messaging.ts`, doesn't seem to clear the unread list, unlike what the previous `dbUtils.ts` implementation suggested._
- **transfer_file**: Transfer files between agents. _(Note: Not found in `messaging.ts`)_
- **get_thread_details**: Retrieve thread information including participants and message count. Requires `thread_id`.
- **add_participant_to_thread**: Add an agent (`agent_id_to_add`) to a thread (`thread_id`). Requires the `inviting_agent_id` to be a current participant. Returns updated thread details.

## Collaboration Tools

- **decompose_task**: Breaks down a complex `task` description into subtasks based on the `available_models` (their IDs, types, capabilities). Returns an array of subtask definitions (`id`, `description`, `required_capabilities`).
- **assign_subtasks**: Assigns an array of `subtasks` (each with `id`, `description`, `required_capabilities`) to agents from `available_models` based on capability matching. Returns assignment details including `assigned_model_id` and `status` ('assigned' or 'unassigned') for each subtask.
- **merge_results**: Combines an array of `results` (each with `subtask_id`, `model_id`, `content`) from different subtasks/agents into a single formatted string.
- **compare_models**: Compares specified `model_ids` based on their capabilities. Optionally filter by specific `capabilities`. Returns comparison data.
- **create_collaboration_session**: Creates a structured collaboration session. Requires `title`, `description`, `participant_model_ids` (array), and `coordinator_model_id`. Returns session details including ID and channel ID.
- **request_assistance**: Allows an agent (`requesting_agent_id`) to request help on a `task_description`. Can specify `required_capabilities` for broadcast requests, or target specific agents via `target_agent_id` (string or array). Optional `urgency` ('high', 'medium', 'low'). Returns request status and message ID.
- **delegate_subtask**: Assigns a specific subtask (`subtask_id`, `subtask_description`) from a coordinator (`coordinator_agent_id`) to another agent (`assigned_agent_id`). Optional `parent_task_id`, `deadline` (ISO format), and `contextual_data`. Returns delegation status and message ID.
- **evaluate_contribution**: Allows an agent (`evaluating_agent_id`) to provide feedback on another agent's (`contributing_agent_id`) work, identified by `contribution_ref` (e.g., message ID, subtask ID). Can include structured `evaluation_criteria` (clarity, relevance, completeness, actionability ratings 1-5) and/or free-form `comments`. Logs the evaluation.
- **share_plan_update**: Shares a structured plan update from `sender_id` to a `recipient_id` or `thread_id`. Includes `plan_summary` and optional `current_step`, `next_steps` (array), `blockers` (array), `confidence_level` (0-1), and `related_task_id`. Returns message details.
- **spawn_agent**: (Simulated) Initiates the spawning of a new agent. Requires `requesting_agent_id`, `agent_type` (enum), `role`, `capabilities`. Optional `initial_task_description`. Returns the proposed new agent ID, the initial system prompt, and a `recommended_action` (e.g., UI automation, command) needed to complete the spawn process externally.

## Workflow Tools

- **define_workflow**: Create a new workflow definition. Requires `creator_id`, `name`, optional `description`, and an array of `steps`. Each step requires `step_id`, `description`, and optionally `assigned_role`, `assigned_agent_id`, `depends_on`, `tool_to_call`, `tool_arguments`. Returns the created workflow object.
- **get_workflow_details**: Retrieve full details of a workflow, including steps and statuses. Requires `workflow_id`.
- **list_workflows**: List available workflows, optionally filtering by `creator_id`. Returns summaries (ID, name, creator, step count, status).
- **execute_workflow**: Start execution of a workflow. Resets steps, sets status to 'running', and delegates initial steps. Requires `workflow_id` and `triggering_agent_id`. Returns details of initiated steps.
- **report_step_completion**: Report a step as complete. Requires `workflow_id`, `step_id`, `agent_id`, and optional `result`. Updates step status, sets agent to idle, and may trigger next steps.
- **report_step_failure**: Report a step as failed. Requires `workflow_id`, `step_id`, `agent_id`, and `error_message`. Updates step and workflow status to 'failed', sets agent to idle/error.
- **delete_workflow**: Deletes a workflow. Requires `workflow_id` and `requesting_agent_id` (must be creator).

## Knowledge Tools (Proxy Tools)

_Note: These tools act as proxies. They prepare the necessary arguments to call tools on specific knowledge management servers (`server-memory` or `graphlit-mcp-server`). The calling agent must then use the output data (`server_name`, `tool_name`, `arguments`) with the `use_mcp_tool` command._

- **prepare_add_kg_entity**: Prepares arguments to add an entity (name, type, observations) to `server-memory` using its `create_entities` tool.
- **prepare_add_kg_relation**: Prepares arguments to add a relation (from, to, relationType) to `server-memory` using its `create_relations` tool.
- **prepare_query_kg**: Prepares arguments to query `server-memory` using its `search_nodes` tool with a specified `query`.
- **prepare_ingest_doc_to_kb**: Prepares arguments to ingest text (`name`, `text`, optional `textType`) into `graphlit-mcp-server` using its `ingestText` tool.
- **prepare_retrieve_from_doc_kb**: Prepares arguments to retrieve documents from `graphlit-mcp-server` using its `retrieveSources` tool based on a `prompt` and optional filters (recency, type, feeds, collections).

## Role Tools

- **list_roles**: Get the list of predefined roles available in the system (e.g., Orchestrator, Worker, SWE, QA). Takes no input parameters.
- **assign_role**: Assigns or updates the role for a specific agent. Requires `agent_id`, `role`, and `assigning_agent_id`. Returns the updated agent ID and role.
  _(Note: `update_role` and `get_role_responsibilities` tools are mentioned in the old list but not implemented in `src/tools/roles.ts`)_

## Project Management Tools

- **create_project**: Create a new project with metadata, methodology, team structure, and initial assignments.

  - **Input**: `CreateProjectInput`
    - `projectMetadata`: Core metadata (projectId, projectName, projectDescription, creationTimestamp, status: "planning" | "active" | "completed" | "on_hold" | "archived").
    - `selectedMethodology`: Chosen methodology (e.g., 'agile').
    - `teamStructure`: Definition of required roles, counts, and capabilities.
    - `agentAssignments`: Initial assignments of agents to roles.
    - `assignmentFailures`: List of roles that failed assignment and reasons.
  - **Output**: `CreateProjectResponse` object including `status`, `projectId`, `projectUrl`, and a `message`.

- **create_goal**: Create a new project goal.

  - **Input**: `CreateGoalInput`
    - `name`: (Required) Name of the goal.
    - `description`: (Optional) Detailed description.
    - `project_id`: (Optional) ID of the parent project.
    - `initial_status`: (Optional) Initial status ("backlog" | "todo" | "in_progress" | "done" | "blocked", default: "backlog").
  - **Output**: Goal object containing the details of the created goal.

- **get_project_details**: Retrieve details of a specific project.

  - **Input**: `GetProjectDetailsInput`
    - `project_id`: (Required) ID of the project.
  - **Output**: Project object containing detailed project information.

- **get_goal_details**: Retrieve details of a specific goal.

  - **Input**: `GetGoalDetailsInput`
    - `goal_id`: (Required) ID of the goal.
  - **Output**: Goal object containing detailed goal information.

- **list_projects**: List projects, optionally filtering by status.

  - **Input**: `ListProjectsInput`
    - `status`: (Optional) Filter by status ("planning" | "active" | "completed" | "on_hold" | "archived").
  - **Output**: Object containing `count` and an array of `projects`.

- **list_goals**: List goals, optionally filtering by project ID and/or status.

  - **Input**: `ListGoalsInput`
    - `project_id`: (Optional) Filter by parent project ID.
    - `status`: (Optional) Filter by status ("backlog" | "todo" | "in_progress" | "done" | "blocked").
  - **Output**: Object containing `count` and an array of `goals`.

- **link_workflow_to_goal**: Associate a workflow with a goal.

  - **Input**: `LinkWorkflowToGoalInput`
    - `workflow_id`: (Required) ID of the workflow.
    - `goal_id`: (Required) ID of the goal.
  - **Output**: Object indicating success (`{ success: true }`).

- **link_step_to_external_task**: Link a workflow step to an external task (e.g., Linear, Jira).
  - **Input**: `LinkStepToExternalTaskInput`
    - `workflow_id`: (Required) ID of the workflow containing the step.
    - `step_id`: (Required) ID of the step to link.
    - `external_system`: (Required) Name of the external system (e.g., 'linear', 'jira').
    - `external_task_id`: (Required) ID of the task in the external system.
  - **Output**: Object indicating success (`{ success: true }`).

_(Note: `update_project` and `update_goal` tools are mentioned in the old list but not implemented in `src/tools/project_management.ts` yet. They should be added here once implemented.)_

