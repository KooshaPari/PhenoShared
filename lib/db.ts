// Mock Agent type for development
export type Agent = {
	id: string;
	name: string;
	description: string;
	status: string;
	type: string;
	model: string;
	createdAt: Date;
	updatedAt: Date;
	parentAgent?: string | null;
};

// Mock database functions for development
export const mockAgents: Agent[] = [
	{
		id: "1",
		name: "Jarvis",
		description: "Main AI assistant",
		status: "active",
		type: "assistant",
		model: "gpt-4o",
		createdAt: new Date(),
		updatedAt: new Date(),
		parentAgent: null,
	},
	{
		id: "2",
		name: "Code Assistant",
		description: "Specialized in code generation and review",
		status: "active",
		type: "specialized",
		model: "claude-3-opus",
		createdAt: new Date(),
		updatedAt: new Date(),
		parentAgent: "1",
	},
	{
		id: "3",
		name: "Research Assistant",
		description: "Specialized in research and data analysis",
		status: "active",
		type: "specialized",
		model: "claude-3-sonnet",
		createdAt: new Date(),
		updatedAt: new Date(),
		parentAgent: "1",
	},
];

// Mock database client
export const prisma = {
	agent: {
		findMany: async () => mockAgents,
		findUnique: async ({ where }: { where: { id: string } }) =>
			mockAgents.find((agent) => agent.id === where.id) || null,
		create: async ({
			data,
		}: {
			data: Omit<Agent, "id" | "createdAt" | "updatedAt">;
		}) => ({
			...data,
			id: String(mockAgents.length + 1),
			createdAt: new Date(),
			updatedAt: new Date(),
		}),
		update: async ({
			where,
			data,
		}: {
			where: { id: string };
			data: Partial<Agent>;
		}) => {
			const agentIndex = mockAgents.findIndex((agent) => agent.id === where.id);
			if (agentIndex === -1) {
				throw new Error("Agent not found");
			}

			const updatedAgent = {
				...mockAgents[agentIndex],
				...data,
				updatedAt: new Date(),
			};

			mockAgents[agentIndex] = updatedAgent;
			return updatedAgent;
		},
		delete: async ({ where }: { where: { id: string } }) => {
			const agentIndex = mockAgents.findIndex((agent) => agent.id === where.id);
			if (agentIndex === -1) {
				throw new Error("Agent not found");
			}

			const deletedAgent = mockAgents[agentIndex];
			mockAgents.splice(agentIndex, 1);
			return deletedAgent;
		},
	},
};
