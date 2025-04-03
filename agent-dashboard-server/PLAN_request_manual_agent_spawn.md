# Plan: Add `request_manual_agent_spawn` Tool

**Objective:** Create a new MCP tool `request_manual_agent_spawn` that allows an orchestrator agent to request the spawning of a new worker agent, presents the details and system prompt to the user for approval within the tool's execution flow, and then proceeds with the (simulated) spawning action upon approval.

**Affected Files:**

1.  `../src/tools/collaboration.ts`: Define and register the new tool.
2.  `../src/dbUtils.ts`: Potentially add helper functions if state needs to be managed across the pause (though we'll aim to avoid this initially).
3.  *(Implied)* Client-side UI (e.g., VS Code extension): Needs modification to handle the specific response from the tool that requests user approval.

**Detailed Steps:**

1.  **Define Input Schema:**
    *   In `../src/tools/collaboration.ts`, define `RequestManualAgentSpawnInputSchema` using Zod.
    *   Inputs will include:
        *   `requesting_agent_id`: string (ID of the agent calling the tool, acts as orchestrator)
        *   `agent_type`: enum (e.g., "cline-vscode", "claude-desktop", "generic-worker")
        *   `role`: string
        *   `capabilities`: array of strings
        *   `initial_task_description`: optional string
        *   `approval_response`: optional boolean (Internal flag set by the client after user interaction, `true` for approve, `false` for reject)
        *   `internal_state_token`: optional string (Internal token to manage state across the pause)

2.  **Implement Tool Logic (`request_manual_agent_spawn`):**
    *   This tool will operate in two phases, managed internally using the `approval_response` and `internal_state_token`.
    *   **Phase 1 (Initial Call - `approval_response` is undefined):**
        *   Generate a unique `new_agent_id`.
        *   Generate the `initial_system_prompt`, including the `requesting_agent_id` (as orchestrator ID), role, capabilities, and initial instructions.
        *   Determine the required `spawn_action` description (e.g., "Run 'claude' command", "Requires UI automation sequence").
        *   Generate a unique `internal_state_token`.
        *   **(Crucial Part):** Return a specific response structure that the *client UI* can interpret as a request for user interaction. This response must contain all necessary information for the user and the token for the next phase.
            ```json
            // Example Phase 1 Response Structure
            {
              "status": "requires_user_approval",
              "message": "A new agent spawn requires your approval.",
              "details": {
                "proposed_agent_id": "...",
                "agent_type": "...",
                "role": "...",
                "capabilities": [...],
                "initial_system_prompt": "...",
                "spawn_action_description": "..."
              },
              "internal_state_token": "unique_token_123" // To link Phase 2 call
            }
            ```
    *   **Phase 2 (Callback - `approval_response` is provided):**
        *   The client UI, after user interaction, calls the tool *again*, providing the `internal_state_token` and the `approval_response` (true/false).
        *   Verify the `internal_state_token` (potentially using temporary storage or just checking if it's expected).
        *   If `approval_response` is `false`: Return a "Spawn rejected by user" status.
        *   If `approval_response` is `true`:
            *   Proceed with the spawn action (logging placeholders, similar to the existing `spawn_agent`).
            *   Return a final success message including the `new_agent_id` and instructions for the orchestrator to monitor for registration.
            ```json
            // Example Phase 2 Success Response Structure
            {
              "status": "spawn_initiated",
              "message": "Agent spawn approved and initiated (simulated). Monitor for registration.",
              "agent_id": "...",
              "timestamp": "..."
            }
            ```

3.  **Register the Tool:** Add `request_manual_agent_spawn` to the `registerCollaborationTools` function in `../src/tools/collaboration.ts`.

**Workflow Diagram (Mermaid):**

```mermaid
sequenceDiagram
    participant OrchestratorAgent
    participant MCP_Server
    participant ClientUI_User

    OrchestratorAgent->>MCP_Server: Call request_manual_agent_spawn (Phase 1)
    Note over MCP_Server: Generate ID, prompt, action, token
    MCP_Server-->>OrchestratorAgent: Return { status: "requires_user_approval", details, token }
    OrchestratorAgent->>ClientUI_User: Forward approval request details
    ClientUI_User->>ClientUI_User: User Reviews & Approves/Rejects
    ClientUI_User->>OrchestratorAgent: Send approval_response (true/false)
    OrchestratorAgent->>MCP_Server: Call request_manual_agent_spawn (Phase 2, with token & response)
    alt User Approved (response=true)
        Note over MCP_Server: Verify token, Execute spawn action (simulated)
        MCP_Server-->>OrchestratorAgent: Return { status: "spawn_initiated", agent_id }
    else User Rejected (response=false)
        Note over MCP_Server: Verify token
        MCP_Server-->>OrchestratorAgent: Return { status: "spawn_rejected" }
    end
```

**Assumptions:**

*   The client application (VS Code extension, web UI, etc.) is capable of interpreting the `requires_user_approval` status and presenting the necessary UI elements (prompt display, Approve/Reject buttons).
*   The client application will correctly call the tool again (Phase 2) with the user's response and the provided `internal_state_token`.
*   For simplicity in this plan, we assume the state (like the generated prompt and agent details) doesn't need persistent storage between Phase 1 and Phase 2, relying on the client/orchestrator to hold it or pass it back if necessary. A more robust implementation might store pending spawns in `dbUtils.ts`.