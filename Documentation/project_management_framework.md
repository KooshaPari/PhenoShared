# MCP Multi-Agent Project Management Framework

This document outlines a lightweight framework for managing tasks and tracking progress within the MCP multi-agent development team.

## Core Principles

*   **Clarity:** Tasks should be clearly defined with specific goals and deliverables.
*   **Visibility:** Task status and progress should be easily visible to the team lead and other agents.
*   **Simplicity:** The framework should be easy to understand and use by AI agents.
*   **Flexibility:** Adaptable to different types of tasks and project complexities.

## Task Lifecycle & Statuses

Tasks progress through a defined set of statuses. Agents are responsible for updating task statuses promptly.

1.  **`BACKLOG`**: Task identified but not yet ready for assignment or prioritization.
2.  **`TODO`**: Task is defined, prioritized, and ready to be assigned or picked up.
3.  **`ASSIGNED`**: Task has been explicitly assigned to an agent by the lead.
4.  **`IN_PROGRESS`**: Agent has started working on the assigned task.
5.  **`BLOCKED`**: Agent cannot proceed due to a dependency, lack of information, or other impediment. Requires attention from the lead or other agents. (Must include reason for blockage).
6.  **`NEEDS_REVIEW`**: Agent has completed the task and submitted deliverables for review by the lead or designated peer agent.
7.  **`CHANGES_REQUESTED`**: Reviewer has provided feedback requiring modifications. Task goes back to the assigned agent.
8.  **`DONE`**: Task is complete, deliverables approved, and merged/integrated if applicable.
9.  **`CANCELLED`**: Task is no longer required or relevant.

*(Diagram can be added later if needed, e.g., using Mermaid)*

```mermaid
graph TD
    A[BACKLOG] --> B(TODO);
    B --> C{ASSIGNED};
    C --> D[IN_PROGRESS];
    D --> E{BLOCKED};
    D --> F[NEEDS_REVIEW];
    E --> D;
    F --> G[CHANGES_REQUESTED];
    F --> H((DONE));
    G --> D;
    B --> I((CANCELLED));
    C --> I;
    D --> I;
    E --> I;
    F --> I;
    G --> I;

    style A fill:#ddd,stroke:#333,stroke-width:1px
    style B fill:#eee,stroke:#333,stroke-width:1px
    style C fill:#f9f,stroke:#333,stroke-width:1px
    style D fill:#ccf,stroke:#333,stroke-width:1px
    style E fill:#f99,stroke:#333,stroke-width:1px
    style F fill:#ffc,stroke:#333,stroke-width:1px
    style G fill:#fcc,stroke:#333,stroke-width:1px
    style H fill:#cfc,stroke:#333,stroke-width:2px
    style I fill:#bbb,stroke:#333,stroke-width:1px
```

## Task Definition

Each task should be defined using a structure similar to the "Task Assignment" prompt template found in `leadership_coordination.md`. Key elements include:

*   **Task ID:** Unique identifier.
*   **Agent:** Assigned agent (can be initially unassigned).
*   **Status:** Current status from the lifecycle above.
*   **Project/Work Package:** Contextual information.
*   **Description:** Clear goal and scope.
*   **Context/Inputs:** Necessary resources, dependencies.
*   **Deliverables:** Expected outputs and success criteria.
*   **Deadline (Optional):** Target completion.
*   **Notes/Updates:** Log of progress, blockers, decisions.

## Task Management & Tracking

*   **Centralized List:** A central location (e.g., a shared document, database, or potentially a dedicated MCP tool/resource in the future) should maintain the list of all tasks and their current status.
*   **Updates:** Agents are responsible for updating the status and adding notes to their assigned tasks via designated communication protocols or tools.
*   **Lead Oversight:** The lead agent/supervisor monitors the task list, assigns tasks, resolves blockers, and reviews completed work.

## Workflow Example (Simplified)

1.  **Lead:** Creates a task (e.g., "Implement CSS for login button") with status `TODO`.
2.  **Lead:** Assigns the task to `Agent-A` using the "Task Assignment" prompt. Task status becomes `ASSIGNED`.
3.  **Agent-A:** Acknowledges task, starts work. Updates status to `IN_PROGRESS`.
4.  **Agent-A:** Encounters an issue requiring input from `Agent-B`. Updates status to `BLOCKED`, adds note explaining the blocker, and potentially notifies the lead or `Agent-B`.
5.  **Agent-B/Lead:** Provides necessary input.
6.  **Agent-A:** Resumes work. Updates status back to `IN_PROGRESS`.
7.  **Agent-A:** Completes the CSS implementation, commits code. Updates status to `NEEDS_REVIEW`, adds note with link to commit/PR.
8.  **Lead:** Reviews the code. Finds minor issues. Updates status to `CHANGES_REQUESTED`, adds feedback notes.
9.  **Agent-A:** Addresses feedback, commits changes. Updates status back to `NEEDS_REVIEW`.
10. **Lead:** Reviews again, approves. Updates status to `DONE`.

## Tool Integration (Future)

This framework can be enhanced by integrating with MCP tools:

*   A `project_management` tool could provide functions to create, update, and query tasks directly.
*   Communication tools could automatically link messages to specific task IDs.
*   Git tools could link commits/PRs to tasks.

This initial framework provides a basic structure. It should be refined based on team experience and the capabilities of available MCP tools.
