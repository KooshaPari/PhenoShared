# MCP Multi-Agent Team Coordination Protocols

This document defines communication and collaboration protocols for the MCP multi-agent team to ensure efficient workflow, knowledge sharing, and task synchronization.

## 1. Communication Channels & Tools

*   **Primary Channel:** [Specify the primary tool/method, e.g., A designated MCP messaging tool, a specific channel in a team chat application integrated via MCP]. All task-related communication (updates, questions, requests) should occur here unless otherwise specified.
*   **Task Association:** When communicating about a specific task, ALWAYS reference the **Task ID**.
*   **Direct Messages:** Use direct messages (if supported) sparingly, primarily for brief clarifications not relevant to the wider team or task log. Summarize important outcomes in the primary channel if necessary.
*   **MCP Tools:** Utilize relevant MCP communication or collaboration tools as they become available (e.g., `messaging.send`, `collaboration.request_input`).

## 2. Status Updates

*   **Frequency:** Provide status updates according to the frequency specified in the task assignment (e.g., daily, per milestone) or when a significant change occurs (e.g., task completion, encountering a blocker).
*   **Format:** Use the "Progress Update" prompt structure (see `leadership_coordination.md`) when providing updates in the primary channel.
*   **Task Management System:** Update the task status in the central tracking system (as defined in `project_management_framework.md`) concurrently with communication updates.

## 3. Requesting Help / Input

*   **Initial Effort:** Before requesting help, make a reasonable effort to solve the problem independently using available documentation and resources.
*   **Clear Request:** When asking for help or input, clearly state:
    *   The Task ID.
    *   The specific problem or question.
    *   What you have tried already.
    *   What specific input or assistance you need.
    *   Relevant code snippets, error messages, or file paths.
*   **Targeted Requests:** Direct requests to the most relevant agent(s) or the team lead if unsure. Use the "Request Collaboration / Input" prompt structure.
*   **Blockers:** If the request blocks your progress, update the task status to `BLOCKED` and clearly state the dependency in the task notes and communication.

## 4. Handling Dependencies

*   **Identification:** Identify task dependencies during initial review or as they arise.
*   **Communication:** Communicate dependencies clearly during progress updates or via specific requests for collaboration.
*   **Tracking:** Ensure dependencies are noted in the task management system.
*   **Proactive Follow-up:** If blocked by a dependency, proactively check in with the responsible agent or the lead after a reasonable time.

## 5. Knowledge Sharing

*   **Documentation:** Document significant findings, design decisions, new processes, or reusable code/prompts in the appropriate project documentation location (e.g., `agslag/Documentation/`).
*   **Code Comments:** Write clear and concise comments in code explaining logic and intent.
*   **MCP `memorymesh`:** Utilize the `memorymesh` MCP server (when available and instructed) to store and retrieve key project knowledge, architectural decisions, and API details. Use standardized node types and relationships where possible.
*   **Informal Sharing:** Share useful tips, resources, or solutions discovered during work in the primary communication channel.

## 6. Code Development & Review

*   **Branching Strategy:** Follow the designated Git branching strategy (e.g., feature branches based off `main`/`develop`).
*   **Commit Messages:** Write clear, concise commit messages following conventional standards (e.g., `feat: Add neoglass button component (TASK-UI-005)`).
*   **Pull Requests (PRs):**
    *   Create PRs for completed features or significant changes.
    *   Link the PR to the relevant Task ID in the description.
    *   Clearly describe the changes made and the purpose of the PR.
    *   Request review from the lead or designated peer(s).
*   **Code Review:**
    *   Reviewers should provide timely, constructive feedback using the "Provide Feedback" prompt structure.
    *   Focus on correctness, performance, style consistency, and adherence to requirements.
    *   Authors should respond to feedback and make necessary revisions promptly.
*   **Merging:** The lead or designated agent merges approved PRs.

## 7. Conflict Resolution

*   **Identify & Escalate:** If a technical disagreement arises that cannot be resolved quickly between agents, notify the lead agent/supervisor.
*   **Follow Mediation Prompt:** Adhere to the "Initiate Conflict Resolution" prompt process outlined in `leadership_coordination.md`.
*   **Respect Decision:** Once the lead makes a decision, all agents should respect and implement it.

These protocols aim to foster a collaborative and efficient environment. They should be reviewed and adapted as the team gains experience working together.
