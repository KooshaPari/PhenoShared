// Import the specific functions we need
import { getAllAgents } from "../dbUtils.js";
import { createProjectLogic } from "../tools/project_management.js";
// Removed mcpServer placeholder declaration
/**
 * Orchestrates the Project Initialization process.
 */
export async function initializeProject(promptOutput) {
    console.log("Starting Project Initialization...");
    // 1. Generate Project Metadata
    const projectMetadata = generateProjectMetadata(promptOutput);
    console.log("Generated Project Metadata:", projectMetadata);
    // 2. Select Methodology
    const methodologyInput = {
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
    const createProjectPayload = {
        projectMetadata,
        selectedMethodology,
        teamStructure,
        agentAssignments,
        assignmentFailures,
    };
    try {
        console.log("Calling createProjectLogic function...");
        // Directly call the imported logic function
        const responseData = await createProjectLogic(createProjectPayload);
        console.log("Project creation successful/partially successful:", responseData);
        return responseData;
    }
    catch (error) {
        console.error("Error during project creation logic:", error);
        // Construct a failure response
        return {
            status: "Failure",
            projectId: projectMetadata.projectId, // Still useful to return the intended ID
            message: `Failed to create project in PMS: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}
// --- Helper Functions (Implementations based on the plan) ---
function generateProjectMetadata(promptOutput) {
    // Logic to derive name/description, generate ID, set timestamp/status
    const projectId = `proj-${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 7)}`;
    const projectName = `Project based on: ${promptOutput.requirementsSummary.substring(0, 30)}...`; // Example derivation
    const projectDescription = `Auto-generated project for: ${promptOutput.requirementsSummary}`; // Example derivation
    return {
        projectId,
        projectName,
        projectDescription,
        creationTimestamp: new Date().toISOString(),
        status: "planning", // Changed to lowercase
    };
}
function inferInnovationRequirement(promptOutput) {
    // Placeholder: Logic to infer innovation requirement from prompt output
    // Example: Check for keywords like "novel", "experimental", "standard"
    if (promptOutput.requirementsSummary.includes("experimental"))
        return "High";
    if (promptOutput.requirementsSummary.includes("standard"))
        return "Low";
    return "Medium";
}
function selectMethodology(input) {
    console.log("Selecting methodology based on input:", input);
    // Rule 1: Strict Regulatory Compliance often necessitates Waterfall or modified Agile
    if (input.identifiedConstraints.some((c) => c.toLowerCase().includes("strict regulatory compliance") ||
        c.toLowerCase().includes("regulatory"))) {
        console.log("Methodology selected: waterfall (due to regulatory constraints)");
        return "waterfall"; // Consider a 'regulated-agile' if defined later
    }
    // Rule 2: High Complexity and High Innovation strongly suggest Agile
    if (input.estimatedComplexity === "High" &&
        input.innovationRequirement === "High") {
        console.log("Methodology selected: agile (due to high complexity/innovation)");
        return "agile";
    }
    // Rule 3: High Complexity or High Innovation (but not both) can also use Agile
    if (input.estimatedComplexity === "High" ||
        input.innovationRequirement === "High") {
        console.log("Methodology selected: agile (due to high complexity or innovation)");
        return "agile";
    }
    // Rule 4: Medium Complexity/Innovation might fit Lean or Agile
    if (input.estimatedComplexity === "Medium" ||
        input.innovationRequirement === "Medium") {
        // Could add more nuanced rules here based on product type or constraints
        console.log("Methodology selected: lean (default for medium complexity/innovation)");
        return "lean";
    }
    // Default for Low Complexity/Innovation
    console.log("Methodology selected: lean (default for low complexity/innovation)");
    return "lean";
}
function defineTeamStructure(methodology, complexity) {
    console.log(`Defining team structure for methodology: ${methodology}, complexity: ${complexity}`);
    const roles = [];
    // Core roles usually present
    roles.push({ roleName: "Product Owner", count: 1 });
    roles.push({ roleName: "Technical Architect", count: 1 });
    roles.push({ roleName: "QA Lead", count: 1 });
    // Complexity-based roles
    switch (complexity) {
        case "Low":
            roles.push({ roleName: "Backend Developer", count: 1 });
            roles.push({ roleName: "Frontend Developer", count: 1 });
            // Maybe add DevOps later or if specific needs arise
            break;
        case "Medium":
            roles.push({ roleName: "Backend Developer", count: 1 });
            roles.push({ roleName: "Frontend Developer", count: 1 });
            roles.push({ roleName: "DevOps Engineer", count: 1 }); // Add DevOps for medium
            break;
        case "High":
            roles.push({ roleName: "Backend Developer", count: 2 }); // More devs for high complexity
            roles.push({ roleName: "Frontend Developer", count: 2 });
            roles.push({ roleName: "DevOps Engineer", count: 1 });
            roles.push({ roleName: "Security Analyst", count: 1 }); // Add security for high complexity
            break;
    }
    // Methodology-specific roles (Example)
    if (methodology === "agile") {
        // Consider adding a Scrum Master or assigning facilitation to Orchestrator/Lead
        // For now, let's assume Orchestrator handles Scrum Master duties or it's not a separate agent role yet.
        console.log("Agile methodology selected, Scrum Master role implicitly handled.");
    }
    else if (methodology === "waterfall") {
        // Waterfall might have different emphasis, e.g., more upfront design/analysis roles
        // Add specific roles if needed for waterfall
    }
    // TODO: Add logic to include requiredCapabilities based on project type/domain if available
    console.log("Defined roles:", roles);
    return { requiredRoles: roles };
}
async function allocateResources(teamStructure) {
    const assignments = [];
    const failures = [];
    for (const requiredRole of teamStructure.requiredRoles) {
        for (let i = 0; i < requiredRole.count; i++) {
            let assigned = false;
            let agentId = "Unassigned";
            let failureReason = "No suitable agent found.";
            try {
                // Primary Search
                console.log(`Searching for role: ${requiredRole.roleName} (Primary)`);
                const primaryAgents = await findAvailableAgents(requiredRole.roleName, requiredRole.requiredCapabilities, ["available", "idle"]);
                if (primaryAgents.length > 0) {
                    // Simple assignment: pick the first available/idle one not already assigned in this run
                    const availableAgent = primaryAgents.find((agent) => !assignments.some((a) => a.assignedAgentId === agent.id));
                    if (availableAgent) {
                        agentId = availableAgent.id;
                        assigned = true;
                        console.log(`Assigned ${agentId} to role ${requiredRole.roleName}`);
                    }
                    else {
                        failureReason = "Suitable agent found but already assigned."; // Or implement better load balancing
                    }
                }
                // Fallback 1: Broaden Search (Example: include 'working' agents)
                if (!assigned) {
                    console.log(`Searching for role: ${requiredRole.roleName} (Fallback 1 - include working)`);
                    const secondaryAgents = await findAvailableAgents(requiredRole.roleName, requiredRole.requiredCapabilities, ["working"]);
                    if (secondaryAgents.length > 0) {
                        const workingAgent = secondaryAgents.find((agent) => !assignments.some((a) => a.assignedAgentId === agent.id));
                        if (workingAgent) {
                            agentId = workingAgent.id; // Assigning a working agent might need careful consideration
                            assigned = true;
                            console.log(`Assigned working agent ${agentId} to role ${requiredRole.roleName}`);
                        }
                        else {
                            failureReason =
                                "Suitable working agent found but already assigned.";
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
            }
            catch (error) {
                failureReason = `Error during agent search: ${error instanceof Error ? error.message : String(error)}`;
                console.error(failureReason);
            }
            if (assigned) {
                assignments.push({
                    roleName: requiredRole.roleName,
                    assignedAgentId: agentId,
                });
            }
            else {
                // Fallback 3: Report Failure
                console.warn(`Failed to assign role: ${requiredRole.roleName}. Reason: ${failureReason}`);
                assignments.push({
                    roleName: requiredRole.roleName,
                    assignedAgentId: "Unassigned",
                });
                failures.push({
                    roleName: requiredRole.roleName,
                    reason: failureReason,
                });
            }
        }
    }
    return { agentAssignments: assignments, assignmentFailures: failures };
}
async function findAvailableAgents(role, capabilities, statuses) {
    // Directly call getAllAgents from dbUtils
    try {
        // Note: getAllAgents takes modelType as first arg, pass undefined if not needed
        const agents = await getAllAgents(undefined, statuses, capabilities, undefined, role, undefined);
        return agents || [];
    }
    catch (error) {
        console.error(`Error calling getAllAgents for role ${role}:`, error);
        console.error(`Error calling find_agents for role ${role}:`, error);
        return []; // Return empty array on error
    }
}
