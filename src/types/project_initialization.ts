/**
 * Defines the data structures used in the Project Initialization process.
 */

/**
 * Output from the Initial Prompt Processing step.
 */
export interface ProcessedPromptOutput {
  requirementsSummary: string;
  identifiedConstraints: string[];
  keyObjectives: string[];
  productType: string; // e.g., "WebApp", "MobileApp", "SaaS"
  estimatedComplexity: 'Low' | 'Medium' | 'High';
  businessDomain: string; // e.g., "E-commerce", "Healthcare"
}

/**
 * Metadata for the newly created project.
 */
export interface ProjectMetadata {
  projectId: string; // Unique ID (e.g., UUID)
  projectName: string;
  projectDescription: string;
  creationTimestamp: string; // ISO 8601 format
  status: 'planning' | 'active' | 'completed' | 'on_hold' | 'archived'; // Initial status (lowercase)
}

/**
 * Input for the Methodology Selection logic.
 */
export interface MethodologySelectionInput {
  productType: string;
  estimatedComplexity: 'Low' | 'Medium' | 'High';
  identifiedConstraints: string[];
  innovationRequirement: 'Low' | 'Medium' | 'High';
}

/**
 * Defines the required roles and counts for the initial team.
 */
export interface TeamStructure {
  requiredRoles: {
    roleName: string; // Matches roles defined in agent_roles_and_workflows.md
    count: number;
    requiredCapabilities?: string[];
  }[];
}

/**
 * Represents the assignment of an agent to a required role.
 */
export type AgentAssignmentStatus = string | 'Pending Spawn' | 'Unassigned'; // string is Agent ID

export interface AgentAssignment {
  roleName: string;
  assignedAgentId: AgentAssignmentStatus;
}

/**
 * Represents a failure to assign an agent to a required role.
 */
export interface AssignmentFailure {
  roleName: string;
  reason: string; // e.g., "No available agents found", "Spawn failed"
}

/**
 * Payload sent to the Project Management System (PMS) to create a project.
 */
export interface CreateProjectPayload {
  projectMetadata: ProjectMetadata;
  selectedMethodology: string; // e.g., "agile", "waterfall"
  teamStructure: TeamStructure;
  agentAssignments: AgentAssignment[];
  assignmentFailures: AssignmentFailure[];
}

/**
 * Response received from the PMS after attempting project creation.
 */
export interface CreateProjectResponse {
  status: 'Success' | 'Partial Failure' | 'Failure';
  projectId: string; // Confirmed ID from PMS, might be empty on total failure
  projectUrl?: string; // Link to project in PMS
  message: string; // Details on success/failure/partial failure
}