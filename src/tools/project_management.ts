import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { readDb, writeDb, Project, Goal, DbData } from "../dbUtils.js"; // Changed DB to DbData
import {
    CreateProjectPayload,
    ProjectMetadata,
    TeamStructure,
    AgentAssignment,
    AssignmentFailure
} from "../types/project_initialization.js"; // Import new types

// --- Zod Schemas ---

const ProjectStatusEnum = z.enum(['planning', 'active', 'completed', 'on_hold', 'archived']);
const GoalStatusEnum = z.enum(['backlog', 'todo', 'in_progress', 'done', 'blocked']);

// Define Zod schemas for the imported types to use in the tool definition
const ProjectMetadataSchema = z.object({
    projectId: z.string(),
    projectName: z.string(),
    projectDescription: z.string(),
    creationTimestamp: z.string().datetime(),
    status: ProjectStatusEnum,
});

const TeamStructureSchema = z.object({
    requiredRoles: z.array(z.object({
        roleName: z.string(),
        count: z.number().int().positive(),
        requiredCapabilities: z.array(z.string()).optional(),
    })),
});

const AgentAssignmentSchema = z.object({
    roleName: z.string(),
    assignedAgentId: z.string(), // Includes Agent ID, "Pending Spawn", "Unassigned"
});

const AssignmentFailureSchema = z.object({
    roleName: z.string(),
    reason: z.string(),
});

// Updated schema to match CreateProjectPayload
const CreateProjectInputSchema = z.object({
    projectMetadata: ProjectMetadataSchema.describe("Core metadata for the new project."),
    selectedMethodology: z.string().describe("The methodology chosen for this project (e.g., 'agile')."),
    teamStructure: TeamStructureSchema.describe("The initial team structure definition."),
    agentAssignments: z.array(AgentAssignmentSchema).describe("Assignments of agents to roles."),
    assignmentFailures: z.array(AssignmentFailureSchema).describe("List of roles that failed assignment."),
});
// Type inferred from the updated schema
type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>;

const CreateGoalInputSchema = z.object({
    name: z.string().describe("The name of the goal."),
    description: z.string().optional().describe("A detailed description of the goal."),
    project_id: z.string().optional().describe("Optional: The ID of the parent project this goal belongs to."),
    initial_status: GoalStatusEnum.default('backlog').describe("Initial status of the goal."),
});
type CreateGoalInput = z.infer<typeof CreateGoalInputSchema>;

const GetProjectDetailsInputSchema = z.object({
    project_id: z.string().describe("The ID of the project to retrieve."),
});
type GetProjectDetailsInput = z.infer<typeof GetProjectDetailsInputSchema>;

const GetGoalDetailsInputSchema = z.object({
    goal_id: z.string().describe("The ID of the goal to retrieve."),
});
type GetGoalDetailsInput = z.infer<typeof GetGoalDetailsInputSchema>;

const ListProjectsInputSchema = z.object({
    status: ProjectStatusEnum.optional().describe("Optional: Filter projects by status."),
});
type ListProjectsInput = z.infer<typeof ListProjectsInputSchema>;

const ListGoalsInputSchema = z.object({
    project_id: z.string().optional().describe("Optional: Filter goals by parent project ID."),
    status: GoalStatusEnum.optional().describe("Optional: Filter goals by status."),
});
type ListGoalsInput = z.infer<typeof ListGoalsInputSchema>;

const LinkWorkflowToGoalInputSchema = z.object({
    workflow_id: z.string().describe("The ID of the workflow."),
    goal_id: z.string().describe("The ID of the goal to link the workflow to."),
});
type LinkWorkflowToGoalInput = z.infer<typeof LinkWorkflowToGoalInputSchema>;

const LinkStepToExternalTaskInputSchema = z.object({
    workflow_id: z.string().describe("The ID of the workflow containing the step."),
    step_id: z.string().describe("The ID of the step to link."),
    external_system: z.string().describe("The name of the external system (e.g., 'linear', 'jira')."),
    external_task_id: z.string().describe("The ID of the task in the external system."),
});
type LinkStepToExternalTaskInput = z.infer<typeof LinkStepToExternalTaskInputSchema>;


// --- Core Logic Functions ---

// Exported function containing the core logic for creating a project
export async function createProjectLogic(payload: CreateProjectInput): Promise<CreateProjectResponse> {
    const db: DbData = await readDb(); // Changed DB to DbData
    const {
        projectMetadata,
        selectedMethodology,
        teamStructure,
        agentAssignments,
        assignmentFailures
    } = payload;

    // Use projectId from metadata if provided, otherwise generate (though plan implies it's generated before this call)
    const project_id = projectMetadata.projectId || `proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString(); // Use consistent timestamp

    // Create the project object, incorporating the new fields
    const newProject: Project = {
        id: project_id,
        name: projectMetadata.projectName,
        description: projectMetadata.projectDescription,
        lead_agent_id: agentAssignments.find(a => a.roleName === 'Project Lead')?.assignedAgentId, // Example: Infer lead from assignments
        status: projectMetadata.status,
        methodology: selectedMethodology, // Store methodology
        teamStructure: teamStructure, // Store team structure
        agentAssignments: agentAssignments, // Store assignments
        assignmentFailures: assignmentFailures, // Store failures
        goal_ids: [],
        created_at: projectMetadata.creationTimestamp || now, // Use provided or current time
        updated_at: now,
    };

    // Ensure projects object exists
    if (!db.projects) {
        db.projects = {};
    }
    
    db.projects[project_id] = newProject;
    await writeDb(db);

    let message = `Project "${newProject.name}" created with ID ${project_id}. Methodology: ${selectedMethodology}.`;
    if (assignmentFailures.length > 0) {
        message += ` Failed to assign roles: ${assignmentFailures.map(f => f.roleName).join(', ')}.`;
    }

    console.log(`Project created: ${newProject.name} (${project_id})`);
    
    // Return CreateProjectResponse structure
    return {
        status: assignmentFailures.length > 0 ? 'Partial Failure' : 'Success',
        projectId: project_id,
        projectUrl: `pms://projects/${project_id}`, // Example URL
        message: message
    };
}


/**
 * Register project and goal management tools.
 */
export function registerProjectManagementTools(server: McpServer) {

    server.tool(
        'create_project',
        CreateProjectInputSchema.shape, // Use the updated schema
        async (payload: CreateProjectInput) => {
            // Call the exported logic function
            const responseData = await createProjectLogic(payload);
            return {
                content: [{ type: 'text', text: responseData.message }],
                data: responseData
            };
        }
    );

    server.tool(
        'create_goal',
        CreateGoalInputSchema.shape,
        async ({ name, description, project_id, initial_status }: CreateGoalInput) => {
            const db = await readDb();
            const goal_id = `goal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            const now = new Date().toISOString();

            if (project_id && !db.projects[project_id]) {
                throw new McpError(ErrorCode.InvalidParams, `Parent project ${project_id} not found.`);
            }

            const newGoal: Goal = {
                id: goal_id,
                name,
                description,
                parent_project_id: project_id,
                status: initial_status,
                workflow_ids: [],
                created_at: now,
                updated_at: now,
            };

            db.goals[goal_id] = newGoal;

            // Link goal to project if project_id is provided
            if (project_id) {
                db.projects[project_id].goal_ids = [...(db.projects[project_id].goal_ids || []), goal_id];
                db.projects[project_id].updated_at = now;
            }

            await writeDb(db);

            console.log(`Goal created: ${name} (${goal_id})`);
            return {
                content: [{ type: 'text', text: `Goal "${name}" created with ID ${goal_id}${project_id ? ` under project ${project_id}` : ''}.` }],
                data: newGoal
            };
        }
    );

    server.tool(
        'get_project_details',
        GetProjectDetailsInputSchema.shape,
        async ({ project_id }: GetProjectDetailsInput) => {
            const db = await readDb();
            const project = db.projects?.[project_id];
            if (!project) throw new McpError(ErrorCode.MethodNotFound, `Project ${project_id} not found.`);
            return { content: [{ type: 'text', text: JSON.stringify(project, null, 2) }], data: project };
        }
    );

    server.tool(
        'get_goal_details',
        GetGoalDetailsInputSchema.shape,
        async ({ goal_id }: GetGoalDetailsInput) => {
            const db = await readDb();
            const goal = db.goals?.[goal_id];
            if (!goal) throw new McpError(ErrorCode.MethodNotFound, `Goal ${goal_id} not found.`);
            return { content: [{ type: 'text', text: JSON.stringify(goal, null, 2) }], data: goal };
        }
    );

     server.tool(
        'list_projects',
        ListProjectsInputSchema.shape,
        async ({ status }: ListProjectsInput) => {
            const db = await readDb();
            let projects = Object.values(db.projects || {});
            if (status) {
                projects = projects.filter(p => p.status === status);
            }
            return { content: [{ type: 'text', text: JSON.stringify(projects, null, 2) }], data: { count: projects.length, projects } };
        }
    );

     server.tool(
        'list_goals',
        ListGoalsInputSchema.shape,
        async ({ project_id, status }: ListGoalsInput) => {
            const db = await readDb();
            let goals = Object.values(db.goals || {});
            if (project_id) {
                goals = goals.filter(g => g.parent_project_id === project_id);
            }
             if (status) {
                goals = goals.filter(g => g.status === status);
            }
            return { content: [{ type: 'text', text: JSON.stringify(goals, null, 2) }], data: { count: goals.length, goals } };
        }
    );

    server.tool(
        'link_workflow_to_goal',
        LinkWorkflowToGoalInputSchema.shape,
        async ({ workflow_id, goal_id }: LinkWorkflowToGoalInput) => {
            const db = await readDb();
            const goal = db.goals?.[goal_id];
            const workflow = db.workflows?.[workflow_id];

            if (!goal) throw new McpError(ErrorCode.MethodNotFound, `Goal ${goal_id} not found.`);
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`);

            goal.workflow_ids = [...new Set([...(goal.workflow_ids || []), workflow_id])]; // Add workflow ID, ensure uniqueness
            goal.updated_at = new Date().toISOString();

            // Optionally, add goal_id to all steps in the workflow
            workflow.steps.forEach(step => step.goal_id = goal_id);
            workflow.updated_at = new Date().toISOString(); // Assuming Workflow interface has updated_at

            await writeDb(db);
            return { content: [{ type: 'text', text: `Linked workflow ${workflow_id} to goal ${goal_id}.` }], data: { success: true } };
        }
    );

     server.tool(
        'link_step_to_external_task',
        LinkStepToExternalTaskInputSchema.shape,
        async ({ workflow_id, step_id, external_system, external_task_id }: LinkStepToExternalTaskInput) => {
            const db = await readDb();
            const workflow = db.workflows?.[workflow_id];
            if (!workflow) throw new McpError(ErrorCode.MethodNotFound, `Workflow ${workflow_id} not found.`);
            
            const step = workflow.steps.find(s => s.step_id === step_id);
            if (!step) throw new McpError(ErrorCode.MethodNotFound, `Step ${step_id} not found in workflow ${workflow_id}.`);

            const formatted_external_id = `${external_system}:${external_task_id}`;
            step.external_task_id = formatted_external_id;
            workflow.updated_at = new Date().toISOString(); // Assuming Workflow interface has updated_at

            await writeDb(db);
            return { content: [{ type: 'text', text: `Linked step ${step_id} (workflow ${workflow_id}) to external task ${formatted_external_id}.` }], data: { success: true } };
        }
    );

    // TODO: Add tools for updating project/goal status, assigning leads, etc.
}
