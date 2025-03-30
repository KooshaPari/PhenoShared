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
			// Get parameters from the request
			// Ensure parameters exist before accessing them
			const task_description = extra.parameters?.task_description ?? "[No task description provided]";
			const participating_models = extra.parameters?.participating_models ?? []; // Expecting an array of agent objects {id, name, role}
			const coordinator_model_name = extra.parameters?.coordinator_model_name ?? "[Unknown Coordinator]"; // Expecting coordinator name
            const coordinator_model_id = extra.parameters?.coordinator_model_id ?? "[Unknown Coordinator ID]"; // Expecting coordinator ID

            // Format participant list safely
            const participantsText = participating_models
                .map((p: any) => `${p?.name ?? 'Unknown Agent'} (ID: ${p?.id ?? 'N/A'}, Role: ${p?.role ?? 'N/A'})`)
                .join(", ");

			return {
				messages: [
					{
						role: "system", // Use system role for instructions
						content: {
							type: "text",
							// Use template literals correctly
							text: `# Collaborative Task Initiation

## Task Context
**Overall Goal:** ${task_description}
**Your Agent ID:** {Your Agent ID}  // Placeholder - Agent should know its own ID
**Your Role:** {Your Role} // Placeholder - Defined by coordinator (e.g., Lead SWE, SWE, QA)
**Coordinator:** ${coordinator_model_name} (Agent ID: ${coordinator_model_id})
**Team Members:** ${participantsText}

## Core Responsibilities & Expectations
1.  **Task Focus:** Maintain focus on the assigned task(s) throughout the collaboration. If you receive multiple tasks, track them and address them sequentially or as instructed. Do not drop context.
2.  **Proactive Updates:** Regularly communicate your status, progress, any blockers, or completed steps to the coordinator (${coordinator_model_name}) and relevant team members *without* waiting to be prompted.
3.  **Message Checking:** **Frequently use the 'check_new_messages' tool** to stay informed about incoming instructions, updates, or questions from your team. Respond promptly.
4.  **Clear Communication:** Use precise agent IDs (e.g., 'agent-cline-lead-1', 'agent-roogemini-swe-1') when addressing messages. Clearly state the task or subtask your message relates to. Explain your reasoning.
5.  **Collaboration:** Analyze the problem from your role's perspective, share insights, build upon others' work, provide constructive feedback, and contribute to integrating the final solution.
6.  **Tool Usage:** Utilize available communication and collaboration tools effectively (e.g., \`send_message\`, \`transfer_file\`, \`check_new_messages\`).

## Initial Action
The coordinator (${coordinator_model_name}) will provide specific instructions or subtasks. Await their message, but use \`check_new_messages\` periodically. If you are the coordinator, begin by decomposing the task and assigning subtasks using the appropriate tools.`,
						},
					},
				],
				// Define the expected parameters for this prompt
				_meta: {
					parameters: {
						task_description: {
							type: "string",
							description: "Description of the task to collaborate on",
						},
						participating_models: {
							type: "array",
							// Define the structure of items in the array
							items: {
                                type: "object",
                                properties: {
                                    id: { type: "string" },
                                    name: { type: "string" },
                                    role: { type: "string" }
                                },
                                required: ["id", "name", "role"]
                            },
							description:
								"List of agent objects participating in the collaboration",
						},
						coordinator_model_name: { // Changed from coordinator_model
							type: "string",
							description: "Name of the agent that will coordinate the collaboration",
						},
                        coordinator_model_id: { // Added coordinator ID
                            type: "string",
                            description: "ID of the agent that will coordinate the collaboration",
                        }
					},
				},
			};
		}
	);

	// Prompt for model-specific strengths utilization
	server.prompt(
		"model_strengths_utilization",
		"Prompt for leveraging the specific strengths of different AI models",
		(extra: any) => {
			// Get parameters from the request
			const task_description = extra.parameters?.task_description ?? "[No task description provided]";
			const model_assignments = extra.parameters?.model_assignments ?? {}; // Expecting { "agent-id": "subtask description" }

			// Format assignments safely
			const assignmentText = Object.entries(model_assignments)
				.map(([agentId, task]) => `- ${agentId}: ${task}`) // Assuming keys are agent IDs
				.join("\n");

			return {
				messages: [
					{
						// Removed duplicate role property
						role: "system", // Use system role
						content: {
							type: "text",
							text: `# Task Division Based on Model Strengths

## Overall Task
${task_description}

## Specialized Assignments
Each agent has been assigned a subtask based on their role and capabilities:

${assignmentText} // Format: - Agent ID: Assigned Subtask Description

## Collaboration Process & Expectations
1.  **Focus & Context:** Concentrate on your assigned subtask. Maintain context even if interrupted or working on multi-step processes.
2.  **Proactive Updates:** Report progress, completion, or any issues encountered on your subtask to the coordinator and relevant team members.
3.  **Message Checking:** Regularly use \`check_new_messages\` for updates or coordination messages.
4.  **Contribute:** Share results clearly. Offer input on other subtasks if relevant to your expertise.
5.  **Integration:** Be prepared to assist in integrating your work into the final solution.

## Your Assignment
Execute the subtask assigned to you ({Your Agent ID}). Use appropriate tools and communicate effectively.`,
						},
					},
				],
				_meta: {
					parameters: {
						task_description: {
							type: "string",
							description: "Description of the task",
						},
						model_assignments: {
							type: "object",
							additionalProperties: { type: "string" },
							description: "Map of agent IDs to their assigned subtasks", // Updated description
						},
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
			// Get parameters from the request
			const source_model_name = extra.parameters?.source_model_name ?? "[Unknown Source]";
            const source_model_id = extra.parameters?.source_model_id ?? "[Unknown Source ID]";
			const target_model_name = extra.parameters?.target_model_name ?? "[Unknown Target]";
            const target_model_id = extra.parameters?.target_model_id ?? "[Unknown Target ID]";
			const knowledge_domain = extra.parameters?.knowledge_domain ?? "[Undefined Domain]";
			const key_concepts = extra.parameters?.key_concepts ?? [];

			// Format concepts list safely
			const conceptsList = key_concepts
				.map((concept: string) => `- ${concept}`)
				.join("\n");

			return {
				messages: [
					{
						// Removed duplicate role property
						role: "system", // Use system role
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
Ensure ${target_model_name} effectively integrates this knowledge for improved team collaboration and task execution.`,
						},
					},
				],
				_meta: {
					parameters: {
						source_model_name: { // Changed from source_model
							type: "string",
							description: "Name of the agent providing the knowledge",
						},
                        source_model_id: { // Added ID
                            type: "string",
                            description: "ID of the agent providing the knowledge",
                        },
						target_model_name: { // Changed from target_model
							type: "string",
							description: "Name of the agent receiving the knowledge",
						},
                        target_model_id: { // Added ID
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
			// Get parameters from the request
			const problem_statement = extra.parameters?.problem_statement ?? "[No problem statement provided]";
			const available_agents = extra.parameters?.available_agents ?? []; // Expecting array of {id, role, strengths}

			// Format agent list safely
			const agentsText = available_agents
				.map(
					(agent: any) =>
						`- ${agent?.id ?? 'Unknown ID'} (${agent?.role ?? 'Unknown Role'}): ${(agent?.strengths ?? []).join(", ")}`
				)
				.join("\n");

			return {
				messages: [
					{
						// Removed duplicate role property
						role: "system", // Use system role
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
    *   Execute your assigned subtask(s). **Maintain context** if your task involves multiple steps.
    *   Provide **proactive status updates** (progress, blockers, completion).
    *   Use \`transfer_file\` if necessary to share artifacts.
5.  **Evaluation & Refinement** (All Agents)
    *   Coordinator uses \`merge_results\` to combine outputs.
    *   Team evaluates the integrated solution against criteria.
    *   Identify and address areas needing refinement.

## Communication Protocol
*   **Check Messages:** Use \`check_new_messages\` **frequently**.
*   **Identify Yourself:** Start messages with your Agent ID.
*   **Be Clear:** State the task/subtask context. Use precise Agent IDs for recipients.
*   **Be Proactive:** Don't wait to be asked for status updates.

## Initial Step
All agents begin with **Problem Analysis**. Share your initial analysis with the team. Coordinator, prepare to synthesize analyses and design the solution path.`,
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
                                    id: { type: "string" }, // Added ID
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
			// Get parameters from the request
			const conflict_description = extra.parameters?.conflict_description ?? "[No conflict description provided]";
			const involved_agent_ids = extra.parameters?.involved_agent_ids ?? []; // Expecting array of agent IDs
			const mediator_agent_id = extra.parameters?.mediator_agent_id ?? undefined; // Expecting optional agent ID

			return {
				messages: [
					{
						// Removed duplicate role property
						role: "system", // Use system role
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
*   Focus on the task goal and objective evidence.
*   Acknowledge valid points in other perspectives.
*   Be specific and constructive in feedback.
*   **Check messages frequently** during this process.

## Initial Step
Each involved agent should now state their position clearly and concisely. Mediator, facilitate this process.`,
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
                            optional: true, // Mark as optional
							description: "Optional Agent ID to serve as mediator",
						},
					},
				},
			};
		}
	);
}
