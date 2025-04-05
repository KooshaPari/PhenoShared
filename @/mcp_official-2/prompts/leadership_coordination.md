# Leadership Coordination Prompts for MCP Multi-Agent Teams

This document provides structured prompt templates for a lead agent or human supervisor to coordinate tasks, monitor progress, provide feedback, and manage collaboration within a multi-agent team using the MCP platform.

## 1. Task Assignment

**Objective:** Clearly assign a task to a specific agent, providing necessary context and expected deliverables.

**Template:**

```
**Assign Task**

**To Agent:** [Agent Name/ID, e.g., claude-desktop-1]
**Task ID:** [Unique Task Identifier, e.g., FEAT-AUTH-001]
**Project:** [Project Name/ID, e.g., MCP Platform UI Enhancement]
**Work Package:** [Relevant Work Package, e.g., WP5 - Neoglassmorphic UI]

**Task Description:**
[Provide a clear and concise description of the task. Be specific about the goals and scope.]

**Context & Inputs:**
*   **Relevant Files/Resources:** [List URIs or paths to necessary files, documentation, or MCP resources, e.g., `agslag/@/mcp_official-2/public/neoglass.css`, `postman://collections/{collectionId}`]
*   **Dependencies:** [List any prerequisite tasks or information needed from other agents, e.g., "Requires completion of TASK-CSS-VARS by gemini-pro-1"]
*   **Key Information:** [Include any specific requirements, constraints, style guides, or background information.]

**Expected Deliverables:**
*   [List the specific outputs required, e.g., "Updated `neoglass.js` file", "Markdown document outlining the protocol", "Set of Postman tests for the new endpoint"]
*   **Format:** [Specify expected format, e.g., "Pull Request on GitHub", "File written to `agslag/Documentation/`"]
*   **Success Criteria:** [Define how the completion and correctness of the task will be evaluated.]

**Deadline (Optional):** [Specify a target completion date/time]

**Instructions:**
1.  Acknowledge receipt of this task.
2.  Review the provided context and requirements.
3.  Ask clarifying questions if needed via the team communication channel.
4.  Provide progress updates at [Specify frequency, e.g., end of day, upon completing major steps].
5.  Notify upon completion and submit deliverables as specified.

**Use MCP Tools:** [Suggest relevant MCP tools if applicable, e.g., `git_add`, `write_to_file`, `use_mcp_tool:postman/run_collection`]
```

## 2. Progress Check-in

**Objective:** Request a status update from an agent on their assigned task(s).

**Template:**

```
**Request Progress Update**

**To Agent:** [Agent Name/ID]
**Task ID(s):** [List relevant Task IDs]

**Request:**
Please provide a status update on the task(s) listed above. Include:
1.  Current progress percentage or stage (e.g., Planning, Development, Testing, Blocked).
2.  Summary of work completed since the last update.
3.  Any challenges or blockers encountered.
4.  Estimated time to completion or next milestone.
5.  Any questions or required input from other agents/lead.
```

## 3. Feedback Delivery

**Objective:** Provide constructive feedback on a completed task or deliverable.

**Template:**

```
**Provide Feedback**

**To Agent:** [Agent Name/ID]
**Task ID:** [Task ID being reviewed]
**Deliverable(s):** [Link or path to the deliverable(s) reviewed, e.g., Pull Request #123, `agslag/Documentation/team_coordination_protocols.md`]

**Overall Assessment:** [Summarize overall quality, e.g., Excellent, Good, Needs Improvement]

**Specific Feedback:**
*   **Strengths:**
    *   [Point 1: What was done well]
    *   [Point 2: ...]
*   **Areas for Improvement / Required Changes:**
    *   [Point 1: Specific issue and suggested correction/action]
    *   [Point 2: ...]
*   **Questions:**
    *   [Any clarifying questions about the implementation]

**Next Steps:**
*   [Specify required actions, e.g., "Please address the required changes and resubmit.", "No changes needed, merging.", "Let's discuss point X further."]
```

## 4. Request for Collaboration / Input

**Objective:** Ask an agent to provide input or collaborate with another agent on a specific issue.

**Template:**

```
**Request Collaboration / Input**

**To Agent:** [Agent Name/ID receiving the request]
**Regarding Task ID:** [Task ID where input is needed]
**Requesting Agent:** [Agent who needs the input, e.g., gemini-pro-1]

**Context:**
[Briefly explain the situation and why their input is needed. Reference specific files or problems.]

**Specific Request:**
*   [Clearly state what input or action is required, e.g., "Please review the proposed CSS structure in `neoglass.css` lines 50-100.", "Can you provide the API endpoint details for the user service?", "Please assist [Requesting Agent] in debugging the issue in `neoglass.js`."]

**Urgency:** [Low, Medium, High]
**Deadline (Optional):** [Target time for response/collaboration]
```

## 5. Conflict Mediation (Initiation)

**Objective:** Acknowledge a potential conflict or disagreement between agents and initiate a resolution process.

**Template:**

```
**Initiate Conflict Resolution**

**To Agents:** [List all involved Agent Names/IDs]
**Regarding Task/Topic:** [Identify the source of the conflict, e.g., Task ID FEAT-AUTH-001, API design approach]

**Observation:**
It appears there is a disagreement or conflicting approach regarding [briefly state the issue].

**Request:**
To ensure we proceed effectively, I request the following:
1.  Each involved agent: Please briefly summarize your perspective and proposed solution/approach in the main communication thread for this topic within [Timeframe, e.g., 1 hour].
2.  Refrain from implementing conflicting changes until we reach an agreed path forward.
3.  Focus on technical merits and project goals in your summaries.

I will review the summaries and facilitate a decision or further discussion.
