import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { 
    ProcessedPromptOutput, 
    ProjectMetadata,
    MethodologySelectionInput,
    TeamStructure,
    AgentAssignment,
    AgentAssignmentStatus, // <-- Added import
    AssignmentFailure,
    CreateProjectPayload,
    CreateProjectResponse
} from "../types/project_initialization.js";
import { AgentInfo } from "../dbUtils.js"; // Assuming AgentInfo is needed for find_agents result

// Placeholder for the actual MCP server instance or a way to access its tools
// In a real implementation, this would be passed in or accessed via context.
declare const mcpServer: McpServer; 

/**
 * Orchestrates the Project Initialization process.
 */
export async function initializeProject(promptOutput: ProcessedPromptOutput): Promise<CreateProjectResponse> {
    console.log("Starting Project Initialization...");

    // 1. Generate Project Metadata
    const projectMetadata = generateProjectMetadata(promptOutput);
    console.log("Generated Project Metadata:", projectMetadata);

    // 2. Select Methodology
    const methodologyInput: MethodologySelectionInput = {
        productType: promptOutput.productType,
        estimatedComplexity: promptOutput.estimatedComplexity,
        identifiedConstraints: promptOutput.identifiedConstraints,
        // Assuming innovation requirement needs to be inferred or is part of promptOutput
        innovationRequirement: inferInnovationRequirement(promptOutput), 
    };
    const selectedMethodology = selectMethodology(methodologyInput);
    console.log("Selected Methodology:", selectedMethodology);

    // 3. Define Team Structure
    const teamStructure = defineTeamStructure(selectedMethodology, promptOutput.estimatedComplexity);
    console.log("Defined Team Structure:", teamStructure);

    // 4. Allocate Resources (Agents)
    const { agentAssignments, assignmentFailures } = await allocateResources(teamStructure);
    console.log("Agent Assignments:", agentAssignments);
    if (assignmentFailures.length > 0) {
        console.warn("Assignment Failures:", assignmentFailures);
    }

    // 5. Call Project Management System (via create_project tool)
    const createProjectPayload: CreateProjectPayload = {
        projectMetadata,
        selectedMethodology,
        teamStructure,
        agentAssignments,
        assignmentFailures,
    };

    try {
        console.log("Calling create_project tool...");
        const result = await mcpServer.callTool('create_project', createProjectPayload);
        
        // Assuming the tool returns the CreateProjectResponse structure in its 'data' field
        if (result.data && typeof result.data === 'object') {
             console.log("Project creation successful/partially successful:", result.data);
            return result.data as CreateProjectResponse; 
        } else {
             console.error("Invalid response format from create_project tool:", result);
             throw new Error("Invalid response format from create_project tool.");
        }

    } catch (error) {
        console.error("Error calling create_project tool:", error);
        // Construct a failure response
        return {
            status: 'Failure',
            projectId: projectMetadata.projectId, // Still useful to return the intended ID
            message: `Failed to create project in PMS: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

// --- Helper Functions (Implementations based on the plan) ---

function generateProjectMetadata(promptOutput: ProcessedPromptOutput): ProjectMetadata {
    // Logic to derive name/description, generate ID, set timestamp/status
    const projectId = `proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const projectName = `Project based on: ${promptOutput.requirementsSummary.substring(0, 30)}...`; // Example derivation
    const projectDescription = `Auto-generated project for: ${promptOutput.requirementsSummary}`; // Example derivation
    return {
        projectId,
        projectName,
        projectDescription,
        creationTimestamp: new Date().toISOString(),
        status: 'Planning',
    };
}

function inferInnovationRequirement(promptOutput: ProcessedPromptOutput): 'Low' | 'Medium' | 'High' {
    // Placeholder: Logic to infer innovation requirement from prompt output
    // Example: Check for keywords like "novel", "experimental", "standard"
    if (promptOutput.requirementsSummary.includes("experimental")) return 'High';
    if (promptOutput.requirementsSummary.includes("standard")) return 'Low';
    return 'Medium'; 
}

function selectMethodology(input: MethodologySelectionInput): string {
    // Placeholder: Implement the methodology selection matrix/rules
    // Example simplified logic:
    if (input.estimatedComplexity === 'High' || input.innovationRequirement === 'High') {
        return 'agile';
    }
    if (input.identifiedConstraints.some(c => c.toLowerCase().includes("regulatory"))) {
        return 'waterfall'; // Or a specific regulated process
    }
    return 'lean'; // Default
}

function defineTeamStructure(methodology: string, complexity: 'Low' | 'Medium' | 'High'): TeamStructure {
    // Placeholder: Implement logic based on methodology and complexity
    // Example simplified logic:
    const roles: TeamStructure['requiredRoles'] = [
        { roleName: 'Product Owner', count: 1 },
        { roleName: 'Technical Architect', count: 1 },
        { roleName: 'QA Lead', count: 1 },
    ];
    if (complexity === 'High') {
        roles.push({ roleName: 'Backend Developer', count: 2 });
        roles.push({ roleName: 'Frontend Developer', count: 2 });
    } else {
         roles.push({ roleName: 'Backend Developer', count: 1 });
         roles.push({ roleName: 'Frontend Developer', count: 1 });
    }
     if (methodology === 'agile') {
         // Add Scrum Master role if needed, maybe Orchestrator fills this?
     }
    return { requiredRoles: roles };
}

async function allocateResources(teamStructure: TeamStructure): Promise<{ agentAssignments: AgentAssignment[], assignmentFailures: AssignmentFailure[] }> {
    const assignments: AgentAssignment[] = [];
    const failures: AssignmentFailure[] = [];

    for (const requiredRole of teamStructure.requiredRoles) {
        for (let i = 0; i < requiredRole.count; i++) {
            let assigned = false;
            let agentId: AgentAssignmentStatus = 'Unassigned';
            let failureReason = "No suitable agent found.";

            try {
                // Primary Search
                console.log(`Searching for role: ${requiredRole.roleName} (Primary)`);
                const primaryAgents = await findAvailableAgents(requiredRole.roleName, requiredRole.requiredCapabilities, ['available', 'idle']);
                
                if (primaryAgents.length > 0) {
                    // Simple assignment: pick the first available/idle one not already assigned in this run
                    const availableAgent = primaryAgents.find(agent => !assignments.some(a => a.assignedAgentId === agent.id));
                    if (availableAgent) {
                        agentId = availableAgent.id;
                        assigned = true;
                        console.log(`Assigned ${agentId} to role ${requiredRole.roleName}`);
                    } else {
                         failureReason = "Suitable agent found but already assigned."; // Or implement better load balancing
                    }
                }

                // Fallback 1: Broaden Search (Example: include 'working' agents)
                if (!assigned) {
                    console.log(`Searching for role: ${requiredRole.roleName} (Fallback 1 - include working)`);
                    const secondaryAgents = await findAvailableAgents(requiredRole.roleName, requiredRole.requiredCapabilities, ['working']);
                     if (secondaryAgents.length > 0) {
                        const workingAgent = secondaryAgents.find(agent => !assignments.some(a => a.assignedAgentId === agent.id));
                         if (workingAgent) {
                            agentId = workingAgent.id; // Assigning a working agent might need careful consideration
                            assigned = true;
                            console.log(`Assigned working agent ${agentId} to role ${requiredRole.roleName}`);
                         } else {
                             failureReason = "Suitable working agent found but already assigned.";
                         }
                    }
                }

                // Fallback 2: Spawn Agent (Conceptual - requires spawn_agent tool)
                // if (!assigned) {
                //     console.log(`Attempting to spawn agent for role: ${requiredRole.roleName} (Fallback 2)`);
                //     try {
                //         // Check if spawn_agent tool exists first
                //         // const spawnResult = await mcpServer.callTool('spawn_agent', { role: requiredRole.roleName, capabilities: requiredRole.requiredCapabilities });
                //         // if (spawnResult.success) { // Assuming spawn tool returns success status
                //             agentId = 'Pending Spawn';
                //             assigned = true;
                //             console.log(`Spawn request initiated for role ${requiredRole.roleName}`);
                //         // } else {
                //         //     failureReason = `Spawn attempt failed: ${spawnResult.message}`;
                //         // }
                //     } catch (spawnError) {
                //          failureReason = `Error during spawn attempt: ${spawnError instanceof Error ? spawnError.message : String(spawnError)}`;
                //          console.error(failureReason);
                //     }
                // }

            } catch (error) {
                 failureReason = `Error during agent search: ${error instanceof Error ? error.message : String(error)}`;
                 console.error(failureReason);
            }

            if (assigned) {
                assignments.push({ roleName: requiredRole.roleName, assignedAgentId: agentId });
            } else {
                // Fallback 3: Report Failure
                console.warn(`Failed to assign role: ${requiredRole.roleName}. Reason: ${failureReason}`);
                assignments.push({ roleName: requiredRole.roleName, assignedAgentId: 'Unassigned' });
                failures.push({ roleName: requiredRole.roleName, reason: failureReason });
            }
        }
    }

    return { agentAssignments: assignments, assignmentFailures: failures };
}

async function findAvailableAgents(role: string, capabilities?: string[], statuses?: AgentInfo['status'][]): Promise<AgentInfo[]> {
     // Wrapper around the find_agents tool
     try {
         const result = await mcpServer.callTool('find_agents', { role, capabilities, statuses });
         // Assuming result.data contains the array of AgentInfo objects
         return (result.data as AgentInfo[]) || []; 
     } catch (error) {
         console.error(`Error calling find_agents for role ${role}:`, error);
         return []; // Return empty array on error
     }
}