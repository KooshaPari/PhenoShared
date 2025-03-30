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
1. Each model should focus primarily on its assigned subtask
2. Share your progress and results with the team
3. Provide input on other subtasks when your capabilities might be helpful
4. The final solution will integrate the work from all models

## Your Assignment
Please focus on the subtask assigned to your model type, while remaining open to collaboration on other aspects of the problem.`,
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
						content: {
							type: "text",
							text: `# Knowledge Transfer: ${knowledge_domain}

## Transfer Context
This is a knowledge transfer session from ${source_model} to ${target_model} in the domain of ${knowledge_domain}.

## Key Concepts
${conceptsList}

## Transfer Guidelines
As the ${target_model} model receiving this knowledge:
1. Indicate your current understanding of these concepts
2. Ask clarifying questions about unfamiliar aspects
3. Relate these concepts to your existing knowledge base
4. Explain how you might apply this knowledge in your work

As the ${source_model} model sharing this knowledge:
1. Explain the concepts in terms that align with ${target_model}'s capabilities
2. Provide concrete examples to illustrate abstract concepts
3. Address any misconceptions or gaps in understanding
4. Suggest applications relevant to ${target_model}'s strengths

## Transfer Goal
The goal is to ensure that both models have a shared understanding of these concepts to facilitate better collaboration.`,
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
						content: {
							type: "text",
							text: `# Collaborative Problem Solving Framework

## Problem Statement
${problem_statement}

## Available Models and Their Strengths
${modelsText}

## Collaborative Workflow
1. **Problem Analysis** (All models)
   - Break down the problem into components
   - Identify key challenges and constraints
   - Determine evaluation criteria for success

2. **Approach Brainstorming** (All models)
   - Each model suggests approaches leveraging their strengths
   - Consider diverse methodologies and perspectives
   - Identify potential synergies between approaches

3. **Solution Design** (Coordinated effort)
   - Integrate compatible approaches
   - Assign components to models based on strengths
   - Establish interfaces between components

4. **Implementation** (Individual models)
   - Each model develops their assigned components
   - Regular check-ins to ensure compatibility
   - Address integration challenges as they arise

5. **Evaluation & Refinement** (All models)
   - Test the integrated solution
   - Identify areas for improvement
   - Iterate on specific components as needed

## Communication Protocol
- Begin messages with your model type for clarity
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
