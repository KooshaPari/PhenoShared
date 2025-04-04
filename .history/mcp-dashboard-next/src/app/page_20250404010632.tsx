"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AgentNetworkGraph from "@/components/AgentNetworkGraph";

// Mock data for development
const mockData = {
	agents: [
		{
			id: "claude_agent1",
			name: "Claude Assistant",
			type: "claude",
			status: "online",
			current_task: "Analyzing requirements",
			last_heartbeat: new Date().toISOString(),
		},
		{
			id: "gpt_agent1",
			name: "GPT Assistant",
			type: "gpt",
			status: "online",
			current_task: "Writing code",
			last_heartbeat: new Date().toISOString(),
		},
		{
			id: "gemini_agent1",
			name: "Gemini Assistant",
			type: "gemini",
			status: "online",
			current_task: "Reviewing PR",
			last_heartbeat: new Date().toISOString(),
		},
		{
			id: "claude_agent2",
			name: "Claude Researcher",
			type: "claude",
			status: "offline",
			last_heartbeat: new Date(Date.now() - 3600000).toISOString(),
		},
	],
	threads: [
		{
			id: "thread1",
			title: "Project Planning",
			status: "active",
			participants: ["claude_agent1", "gpt_agent1"],
			created_at: new Date(Date.now() - 86400000).toISOString(),
			updated_at: new Date().toISOString(),
			message_count: 24,
		},
		{
			id: "thread2",
			title: "Code Review",
			status: "active",
			participants: ["gpt_agent1", "gemini_agent1"],
			created_at: new Date(Date.now() - 43200000).toISOString(),
			updated_at: new Date().toISOString(),
			message_count: 18,
		},
		{
			id: "thread3",
			title: "Research Discussion",
			status: "inactive",
			participants: ["claude_agent1", "claude_agent2"],
			created_at: new Date(Date.now() - 172800000).toISOString(),
			updated_at: new Date(Date.now() - 86400000).toISOString(),
			message_count: 32,
		},
	],
	projects: [
		{
			id: "project1",
			name: "MCP Dashboard",
			description: "Building a 3D visualization dashboard",
			status: "active",
			created_at: new Date(Date.now() - 604800000).toISOString(),
			updated_at: new Date().toISOString(),
			team_members: ["claude_agent1", "gpt_agent1", "gemini_agent1"],
		},
		{
			id: "project2",
			name: "Agent Communication Protocol",
			description: "Designing a new communication protocol",
			status: "planning",
			created_at: new Date(Date.now() - 259200000).toISOString(),
			updated_at: new Date(Date.now() - 86400000).toISOString(),
			team_members: ["claude_agent1", "claude_agent2"],
		},
	],
	workflows: [
		{
			id: "workflow1",
			name: "Dashboard Development",
			status: "in_progress",
			steps: [
				{
					id: "step1",
					name: "Requirements Analysis",
					status: "completed",
					agent_id: "claude_agent1",
				},
				{
					id: "step2",
					name: "UI Design",
					status: "completed",
					agent_id: "gemini_agent1",
				},
				{
					id: "step3",
					name: "Frontend Implementation",
					status: "in_progress",
					agent_id: "gpt_agent1",
				},
				{ id: "step4", name: "Backend Integration", status: "pending" },
				{ id: "step5", name: "Testing", status: "pending" },
			],
		},
		{
			id: "workflow2",
			name: "Protocol Design",
			status: "planning",
			steps: [
				{
					id: "step1",
					name: "Research",
					status: "in_progress",
					agent_id: "claude_agent2",
				},
				{ id: "step2", name: "Specification", status: "pending" },
				{ id: "step3", name: "Implementation", status: "pending" },
				{ id: "step4", name: "Documentation", status: "pending" },
			],
		},
	],
	connections: [
		{
			source: "claude_agent1",
			target: "gpt_agent1",
			strength: 0.8,
			lastActive: Date.now() - 300000,
		},
		{
			source: "gpt_agent1",
			target: "gemini_agent1",
			strength: 0.6,
			lastActive: Date.now() - 600000,
		},
		{
			source: "claude_agent1",
			target: "gemini_agent1",
			strength: 0.4,
			lastActive: Date.now() - 1800000,
		},
		{
			source: "claude_agent1",
			target: "claude_agent2",
			strength: 0.2,
			lastActive: Date.now() - 86400000,
		},
	],
};

export default function Home() {
	// In production, use the real data hook
	// const { data, isLoading, error } = useDashboardData();

	// For development, use mock data
	const [isLoading, setIsLoading] = useState(true);
	const [error] = useState<Error | null>(null);

	useEffect(() => {
		// Simulate loading delay
		const timer = setTimeout(() => {
			setIsLoading(false);
		}, 1000);

		return () => clearTimeout(timer);
	}, []);

	return (
		<div className='container mx-auto'>
			<h1 className='text-3xl font-bold mb-6 text-[#7ebab5]'>Dashboard</h1>

			{isLoading ? (
				<div className='flex items-center justify-center h-64'>
					<p className='text-lg'>Loading...</p>
				</div>
			) : error ? (
				<div className='bg-red-500/10 border border-red-500/20 p-4 rounded-lg'>
					<p className='text-red-500'>{error.message}</p>
				</div>
			) : (
				<div className='space-y-6'>
					{/* Agent Network Visualization */}
					<Card>
						<CardHeader>
							<CardTitle>Agent Network</CardTitle>
						</CardHeader>
						<CardContent className='h-[400px]'>
							<AgentNetworkGraph
								agents={mockData.agents}
								connections={mockData.connections}
							/>
						</CardContent>
					</Card>

					{/* Dashboard Tabs */}
					<Tabs defaultValue='agents'>
						<TabsList className='grid grid-cols-4 w-full max-w-md mb-4'>
							<TabsTrigger value='agents'>Agents</TabsTrigger>
							<TabsTrigger value='threads'>Threads</TabsTrigger>
							<TabsTrigger value='projects'>Projects</TabsTrigger>
							<TabsTrigger value='workflows'>Workflows</TabsTrigger>
						</TabsList>

						{/* Agents Tab */}
						<TabsContent value='agents'>
							<Card>
								<CardHeader>
									<CardTitle>Active Agents</CardTitle>
								</CardHeader>
								<CardContent>
									<div className='overflow-x-auto'>
										<table className='w-full'>
											<thead>
												<tr className='border-b'>
													<th className='text-left p-2'>Name</th>
													<th className='text-left p-2'>Type</th>
													<th className='text-left p-2'>Status</th>
													<th className='text-left p-2'>Current Task</th>
												</tr>
											</thead>
											<tbody>
												{mockData.agents.map((agent) => (
													<tr
														key={agent.id}
														className='border-b hover:bg-muted/50'>
														<td className='p-2'>{agent.name}</td>
														<td className='p-2'>{agent.type}</td>
														<td className='p-2'>
															<span
																className={`inline-block w-2 h-2 rounded-full mr-2 ${
																	agent.status === "online"
																		? "bg-green-500"
																		: "bg-gray-500"
																}`}></span>
															{agent.status}
														</td>
														<td className='p-2'>
															{agent.current_task || "Idle"}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</CardContent>
							</Card>
						</TabsContent>

						{/* Threads Tab */}
						<TabsContent value='threads'>
							<Card>
								<CardHeader>
									<CardTitle>Active Threads</CardTitle>
								</CardHeader>
								<CardContent>
									<div className='overflow-x-auto'>
										<table className='w-full'>
											<thead>
												<tr className='border-b'>
													<th className='text-left p-2'>Title</th>
													<th className='text-left p-2'>Status</th>
													<th className='text-left p-2'>Participants</th>
													<th className='text-left p-2'>Messages</th>
													<th className='text-left p-2'>Last Updated</th>
												</tr>
											</thead>
											<tbody>
												{mockData.threads.map((thread) => (
													<tr
														key={thread.id}
														className='border-b hover:bg-muted/50'>
														<td className='p-2'>{thread.title}</td>
														<td className='p-2'>{thread.status}</td>
														<td className='p-2'>
															{thread.participants.length}
														</td>
														<td className='p-2'>{thread.message_count}</td>
														<td className='p-2'>
															{new Date(thread.updated_at).toLocaleString()}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</CardContent>
							</Card>
						</TabsContent>

						{/* Projects Tab */}
						<TabsContent value='projects'>
							<Card>
								<CardHeader>
									<CardTitle>Projects</CardTitle>
								</CardHeader>
								<CardContent>
									<div className='overflow-x-auto'>
										<table className='w-full'>
											<thead>
												<tr className='border-b'>
													<th className='text-left p-2'>Name</th>
													<th className='text-left p-2'>Status</th>
													<th className='text-left p-2'>Team Size</th>
													<th className='text-left p-2'>Created</th>
													<th className='text-left p-2'>Last Updated</th>
												</tr>
											</thead>
											<tbody>
												{mockData.projects.map((project) => (
													<tr
														key={project.id}
														className='border-b hover:bg-muted/50'>
														<td className='p-2'>{project.name}</td>
														<td className='p-2'>{project.status}</td>
														<td className='p-2'>
															{project.team_members.length}
														</td>
														<td className='p-2'>
															{new Date(project.created_at).toLocaleString()}
														</td>
														<td className='p-2'>
															{new Date(project.updated_at).toLocaleString()}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</CardContent>
							</Card>
						</TabsContent>

						{/* Workflows Tab */}
						<TabsContent value='workflows'>
							<Card>
								<CardHeader>
									<CardTitle>Workflows</CardTitle>
								</CardHeader>
								<CardContent>
									<div className='overflow-x-auto'>
										<table className='w-full'>
											<thead>
												<tr className='border-b'>
													<th className='text-left p-2'>Name</th>
													<th className='text-left p-2'>Status</th>
													<th className='text-left p-2'>Steps</th>
													<th className='text-left p-2'>Progress</th>
												</tr>
											</thead>
											<tbody>
												{mockData.workflows.map((workflow) => {
													const completedSteps = workflow.steps.filter(
														(s) => s.status === "completed"
													).length;
													const totalSteps = workflow.steps.length;
													const progress = Math.round(
														(completedSteps / totalSteps) * 100
													);

													return (
														<tr
															key={workflow.id}
															className='border-b hover:bg-muted/50'>
															<td className='p-2'>{workflow.name}</td>
															<td className='p-2'>{workflow.status}</td>
															<td className='p-2'>{workflow.steps.length}</td>
															<td className='p-2'>
																<div className='w-full bg-muted rounded-full h-2.5'>
																	<div
																		className='bg-primary h-2.5 rounded-full'
																		style={{ width: `${progress}%` }}></div>
																</div>
																<span className='text-xs text-muted-foreground'>
																	{progress}%
																</span>
															</td>
														</tr>
													);
												})}
											</tbody>
										</table>
									</div>
								</CardContent>
							</Card>
						</TabsContent>
					</Tabs>
				</div>
			)}
		</div>
	);
}
