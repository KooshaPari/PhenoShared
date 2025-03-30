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
		(extra: any) => { // Add type assertion here
			// Get parameters from the request
			const task_description = extra.parameters.task_description;
			const participating_models = extra.parameters.participating_models;
			const coordinator_model = extra.parameters.coordinator_model;

			return {
				messages: [
					{
						role: "system", // Use system role for instructions
						content: {
							type: "text",
							text: `# Collaborative Task Initiation

## Task Context
**Overall Goal:** ${task_description}
**Your Agent ID:** {Your Agent ID}  // Placeholder - Agent should know its own ID
**Your Role:** {Your Role} // Placeholder - Defined by coordinator (e.g., Lead SWE, SWE, QA)
**Coordinator:** ${coordinator_model} (Agent ID: {Coordinator Agent ID}) // Placeholder
**Team Members:** ${participating_models.map(p => `${p.name} (ID: ${p.id}, Role: ${p.role})`).join(", ")} // Use structured agent info

## Core Responsibilities & Expectations
1.  **Task Focus:** Maintain focus on the assigned task(s) throughout the collaboration. If you receive multiple tasks, track them and address them sequentially or as instructed. Do not drop context.
2.  **Proactive Updates:** Regularly communicate your status, progress, any blockers, or completed steps to the coordinator (${coordinator_model}) and relevant team members *without* waiting to be prompted.
3.  **Message Checking:** **Frequently use the 'check_new_messages' tool** to stay informed about incoming instructions, updates, or questions from your team. Respond promptly.
4.  **Clear Communication:** Use precise agent IDs (e.g., 'agent-cline-lead-1', 'agent-roogemini-swe-1') when addressing messages. Clearly state the task or subtask your message relates to. Explain your reasoning.
5.  **Collaboration:** Analyze the problem from your role's perspective, share insights, build upon others' work, provide constructive feedback, and contribute to integrating the final solution.
6.  **Tool Usage:** Utilize available communication and collaboration tools effectively (e.g., `send_message`, `transfer_file`, `check_new_messages`).

## Initial Action
The coordinator (${coordinator_model}) will provide specific instructions or subtasks. Await their message, but use `check_new_messages` periodically. If you are the coordinator, begin by decomposing the task and assigning subtasks using the appropriate tools.`,
						},
					},
				],
				_meta: {
					parameters: {
						task_description: {
							type: "string",
							description: "Description of the task to collaborate on",
						},
						participating_models: {
							type: "array",
							items: { type: "string" },
							description:
								"List of model types participating in the collaboration",
						},
						coordinator_model: {
							type: "string",
							description: "Model type that will coordinate the collaboration",
						},
					},
				},
			};
		}
	);

	// Prompt for model-specific strengths utilization
	server.prompt(
		"model_strengths_utilization",
		"Prompt for leveraging the specific strengths of different AI models",
		(extra: any) => { // Add type assertion here
			// Get parameters from the request
			const task_description = extra.parameters.task_description;
			const model_assignments = extra.parameters.model_assignments;

			const assignmentText = Object.entries(model_assignments)
				.map(([model, task]) => `- ${model}: ${task}`)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						role: "system", // Use system role
						content: {
							type: "text",
							text: `# Task Division Based on Model Strengths

## Overall Task
${task_description}

## Specialized Assignments
Each agent has been assigned a subtask based on their role and capabilities:

${assignmentText} // Format: - Agent ID (Role): Assigned Subtask Description

## Collaboration Process & Expectations
1.  **Focus & Context:** Concentrate on your assigned subtask. Maintain context even if interrupted or working on multi-step processes.
2.  **Proactive Updates:** Report progress, completion, or any issues encountered on your subtask to the coordinator and relevant team members.
3.  **Message Checking:** Regularly use `check_new_messages` for updates or coordination messages.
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
							description: "Map of model types to their assigned subtasks",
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
		(extra: any) => { // Add type assertion here
			// Get parameters from the request
			const source_model = extra.parameters.source_model;
			const target_model = extra.parameters.target_model;
			const knowledge_domain = extra.parameters.knowledge_domain;
			const key_concepts = extra.parameters.key_concepts;

			const conceptsList = key_concepts
				.map((concept: string) => `- ${concept}`)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						role: "system", // Use system role
						content: {
							type: "text",
							text: `# Knowledge Transfer: ${knowledge_domain}

## Transfer Context
**From:** ${source_model} (Agent ID: {Source Agent ID})
**To:** ${target_model} (Agent ID: {Target Agent ID})
**Domain:** ${knowledge_domain}

## Key Concepts
${conceptsList}

## Transfer Guidelines
**For ${target_model} (Recipient):**
1.  Acknowledge receipt and state your current understanding of the concepts.
2.  Ask specific, clarifying questions about anything unclear.
3.  Connect the new information to your existing knowledge or capabilities.
4.  Suggest potential applications based on your understanding.
5.  Use `check_new_messages` to receive further explanations.

**For ${source_model} (Provider):**
1.  Explain concepts clearly, considering ${target_model}'s likely capabilities.
2.  Use examples and analogies where helpful.
3.  Patiently address questions and correct misunderstandings.
4.  Suggest how ${target_model} might leverage this knowledge.
5.  Use `check_new_messages` for questions from the recipient.

## Transfer Goal
Ensure ${target_model} effectively integrates this knowledge for improved team collaboration and task execution.`,
						},
					},
				],
				_meta: {
					parameters: {
						source_model: {
							type: "string",
							description: "Model type providing the knowledge",
						},
						target_model: {
							type: "string",
							description: "Model type receiving the knowledge",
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
		(extra: any) => { // Add type assertion here
			// Get parameters from the request
			const problem_statement = extra.parameters.problem_statement;
			const available_models = extra.parameters.available_models;

			const modelsText = available_models
				.map(
					(model: { type: string; strengths: string[] }) =>
						`- ${model.type}: ${model.strengths.join(", ")}`
				)
				.join("\n");

			return {
				messages: [
					{
						role: "user",
						role: "system", // Use system role
						content: {
							type: "text",
							text: `# Collaborative Problem Solving Framework

## Problem Statement
${problem_statement}

## Available Agents and Roles/Strengths
${modelsText} // Format: - Agent ID (Role): Strengths Summary

## Collaborative Workflow & Expectations
1.  **Problem Analysis** (All Agents)
    *   Decompose the problem from your role's perspective.
    *   Identify challenges, constraints, and success criteria.
    *   Share analysis proactively using `send_message` or `broadcast_message`.
2.  **Approach Brainstorming** (All Agents)
    *   Suggest solutions leveraging your specific strengths/capabilities.
    *   Actively review and build upon suggestions from others.
3.  **Solution Design** (Coordinator-led, Team input)
    *   Coordinator integrates feasible approaches.
    *   Coordinator assigns specific subtasks using `assign_subtasks`.
    *   Team provides feedback on the design.
4.  **Implementation** (Assigned Agents)
    *   Execute your assigned subtask(s). **Maintain context** if your task involves multiple steps.
    *   Provide **proactive status updates** (progress, blockers, completion).
    *   Use `transfer_file` if necessary to share artifacts.
5.  **Evaluation & Refinement** (All Agents)
    *   Coordinator uses `merge_results` to combine outputs.
    *   Team evaluates the integrated solution against criteria.
    *   Identify and address areas needing refinement.

## Communication Protocol
*   **Check Messages:** Use `check_new_messages` **frequently**.
*   **Identify Yourself:** Start messages with your Agent ID.
*   **Be Clear:** State the task/subtask context. Use precise Agent IDs for recipients.
*   **Be Proactive:** Don't wait to be asked for status updates.

## Initial Step
- Use structured formats for sharing complex information
- Explicitly state assumptions and limitations
- Ask for specific input when needed

Please begin with the Problem Analysis phase, with each model contributing their perspective.`,
						},
					},
				],
				_meta: {
					parameters: {
						problem_statement: {
							type: "string",
							description: "Clear statement of the problem to solve",
						},
						available_models: {
							type: "array",
							items: {
								type: "object",
								properties: {
									type: { type: "string" },
									strengths: {
										type: "array",
										items: { type: "string" },
									},
								},
							},
							description: "Available models and their strengths",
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
		(extra: any) => { // Add type assertion here
			// Get parameters from the request
			const conflict_description = extra.parameters.conflict_description;
			const involved_models = extra.parameters.involved_models;
			const mediator_model = extra.parameters.mediator_model;

			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `# Conflict Resolution Framework

## Conflict Description
${conflict_description}

## Involved Models
${involved_models.join(", ")}
${mediator_model ? `\nMediator: ${mediator_model}` : ""}

## Resolution Process
1. **State Positions**
   - Each model should clearly state their position
   - Explain the reasoning and evidence supporting your position
   - Identify your key concerns and priorities

2. **Understand Perspectives**
   - Each model should summarize the other models' positions
   - Identify points of agreement and disagreement
   - Ask clarifying questions to ensure understanding

3. **Find Common Ground**
   - Identify shared goals and values
   - Look for complementary aspects of different positions
   - Separate fundamental needs from specific solutions

4. **Generate Alternatives**
   - Brainstorm solutions that address all models' core concerns
   - Consider hybrid approaches that combine elements from different positions
   - Evaluate alternatives against shared criteria

5. **Reach Consensus**
   - Select the most promising alternative
   - Address any remaining concerns
   - Document the agreed-upon solution and rationale

## Guidelines for Productive Dialogue
- Focus on the problem, not on defending positions
- Acknowledge the validity of other perspectives
- Be specific about concerns rather than making general criticisms
- Look for ways to combine strengths from different approaches

Please begin with each model stating their position on the conflict.`,
						},
					},
				],
				_meta: {
					parameters: {
						conflict_description: {
							type: "string",
							description: "Description of the conflict or disagreement",
						},
						involved_models: {
							type: "array",
							items: { type: "string" },
							description: "Models involved in the conflict",
						},
						mediator_model: {
							type: "string",
							description: "Optional model to serve as mediator",
						},
					},
				},
			};
		}
	);
}
