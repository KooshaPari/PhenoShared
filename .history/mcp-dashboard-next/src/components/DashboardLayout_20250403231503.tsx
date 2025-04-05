"use client";

import React, { useState } from "react";

// Helper function to get badge class based on status
const getBadgeClass = (status: string) => {
	if (status === "active") {
		return "bg-green-500/10 text-green-500 border-green-500/30";
	} else if (status === "completed") {
		return "bg-blue-500/10 text-blue-500 border-blue-500/30";
	} else {
		return "bg-gray-500/10 text-gray-500 border-gray-500/30";
	}
};

// Import UI components
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "../components/ui/card";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "../components/ui/table";
import AgentNetworkGraph from "./AgentNetworkGraph";
import CommandInterface from "./CommandInterface";
import ActivityFeed from "./ActivityFeed";

// Define types for our dashboard data
interface Agent {
	id: string;
	name: string;
	type: string;
	status: string;
	current_task?: string;
	progress_metric?: number;
	last_heartbeat?: string;
	error_info?: string;
}

interface Thread {
	id: string;
	title: string;
	status: string;
	participants: string[];
	created_at: string;
	updated_at: string;
	message_count: number;
}

interface Project {
	id: string;
	name: string;
	description: string;
	status: string;
	created_at: string;
	updated_at: string;
	team_members: string[];
}

interface Workflow {
	id: string;
	name: string;
	status: string;
	steps: {
		id: string;
		name: string;
		status: string;
		agent_id?: string;
	}[];
}

interface Connection {
	source: string;
	target: string;
	strength: number;
	lastActive: number;
}

interface DashboardData {
	agents: Agent[];
	threads: Thread[];
	projects: Project[];
	workflows: Workflow[];
	connections: Connection[];
	activity?: ActivityEvent[];
}

interface ActivityEvent {
	id: string;
	timestamp: string;
	type: "message" | "status" | "task" | "error" | "system";
	source: string;
	target?: string;
	content: string;
}

interface DashboardLayoutProps {
	data: DashboardData;
	isLoading: boolean;
	error: Error | null;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
	data,
	isLoading,
	error,
}) => {
	const [commandResponse, setCommandResponse] = useState<string>("");
	const [isProcessingCommand, setIsProcessingCommand] = useState(false);

	// Handle command execution
	const handleCommand = async (command: string) => {
		setIsProcessingCommand(true);

		// Simulate command processing
		setTimeout(() => {
			let response = "";

			// Simple command handling
			if (command.toLowerCase() === "help") {
				response =
					"Available commands:\n" +
					"- help: Show this help message\n" +
					"- list agents: Show all agents\n" +
					"- list projects: Show all projects\n" +
					"- status: Show system status\n" +
					"- select [agent_id]: Select an agent";
			} else if (command.toLowerCase() === "list agents") {
				response =
					`Found ${data.agents.length} agents:\n` +
					data.agents
						.map((a) => `- ${a.name || a.id} (${a.type}): ${a.status}`)
						.join("\n");
			} else if (command.toLowerCase() === "list projects") {
				response =
					`Found ${data.projects.length} projects:\n` +
					data.projects.map((p) => `- ${p.name}: ${p.status}`).join("\n");
			} else if (command.toLowerCase() === "status") {
				const activeAgents = data.agents.filter(
					(a) => a.status === "online"
				).length;
				const activeThreads = data.threads.filter(
					(t) => t.status === "active"
				).length;
				response =
					`System Status:\n` +
					`- Agents: ${activeAgents}/${data.agents.length} online\n` +
					`- Threads: ${activeThreads}/${data.threads.length} active\n` +
					`- Projects: ${data.projects.length} total`;
			} else if (command.toLowerCase().startsWith("select ")) {
				const agentId = command.substring(7).trim();
				const agent = data.agents.find(
					(a) => a.id === agentId || a.name === agentId
				);

				if (agent) {
					setSelectedAgent(agent.id);
					response = `Selected agent: ${agent.name || agent.id}`;
				} else {
					response = `Agent not found: ${agentId}`;
				}
			} else {
				response = `Unknown command: ${command}\nType 'help' for available commands.`;
			}

			setCommandResponse(response);
			setIsProcessingCommand(false);
		}, 500);
	};
	if (isLoading) {
		return (
			<div className='flex items-center justify-center h-screen'>
				<div className='text-primary'>Loading dashboard data...</div>
			</div>
		);
	}

	if (error) {
		return (
			<div className='flex items-center justify-center h-screen'>
				<div className='text-destructive'>
					Error loading dashboard: {error.message}
				</div>
			</div>
		);
	}

	return (
		<div className='container mx-auto p-4 bg-[#1f2022] text-[#f6f5f5]'>
			<header className='flex items-center justify-between mb-6'>
				<div>
					<h1 className='text-3xl font-bold text-[#7ebab5]'>
						MCP Agent Dashboard
					</h1>
					<p className='text-[#f6f5f5]/70'>
						Multi-Agent Orchestration Platform
					</p>
				</div>
				<div className='flex items-center space-x-2'>
					<Badge
						variant='outline'
						className='bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30'>
						v1.0.0
					</Badge>
					<Button
						variant='outline'
						size='sm'
						className='border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10'>
						Settings
					</Button>
				</div>
			</header>

			<div className='grid grid-cols-1 md:grid-cols-3 gap-4 mb-6'>
				<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
					<CardHeader className='pb-2'>
						<CardTitle className='text-[#7ebab5]'>Agents</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							Active agent count
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className='text-4xl font-bold text-[#7ebab5]'>
							{data.agents.filter((a) => a.status === "online").length}
							<span className='text-sm text-[#f6f5f5]/50 ml-2'>
								/ {data.agents.length}
							</span>
						</div>
					</CardContent>
				</Card>

				<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
					<CardHeader className='pb-2'>
						<CardTitle className='text-[#7ebab5]'>Threads</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							Active communication threads
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className='text-4xl font-bold text-[#7ebab5]'>
							{data.threads.filter((t) => t.status === "active").length}
							<span className='text-sm text-[#f6f5f5]/50 ml-2'>
								/ {data.threads.length}
							</span>
						</div>
					</CardContent>
				</Card>

				<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
					<CardHeader className='pb-2'>
						<CardTitle className='text-[#7ebab5]'>Projects</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							Active projects
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className='text-4xl font-bold text-[#7ebab5]'>
							{data.projects.filter((p) => p.status === "active").length}
							<span className='text-sm text-[#f6f5f5]/50 ml-2'>
								/ {data.projects.length}
							</span>
						</div>
					</CardContent>
				</Card>
			</div>

			<div className='mb-6'>
				<Card className='bg-[#2d3748] border-[#7ebab5]/20 overflow-hidden'>
					<CardHeader>
						<CardTitle className='text-[#7ebab5]'>
							Agent Network Visualization
						</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							3D visualization of agent interactions
						</CardDescription>
					</CardHeader>
					<CardContent className='p-0'>
						<AgentNetworkGraph
							agents={data.agents}
							connections={data.connections}
						/>
					</CardContent>
				</Card>
			</div>

			<div className='grid grid-cols-1 md:grid-cols-2 gap-6 mb-6'>
				<CommandInterface
					onCommand={handleCommand}
					isProcessing={isProcessingCommand}
					lastResponse={commandResponse}
				/>

				<ActivityFeed events={data.activity || []} title='Recent Activity' />
			</div>

			<Tabs defaultValue='agents' className='mb-6'>
				<TabsList className='bg-[#2d3748] border-b border-[#7ebab5]/20 w-full justify-start mb-6'>
					<TabsTrigger
						value='agents'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						Agents
					</TabsTrigger>
					<TabsTrigger
						value='threads'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						Threads
					</TabsTrigger>
					<TabsTrigger
						value='projects'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						Projects
					</TabsTrigger>
					<TabsTrigger
						value='workflows'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						Workflows
					</TabsTrigger>
				</TabsList>

				<TabsContent value='agents' className='mt-0'>
					<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
						<CardHeader>
							<CardTitle className='text-[#7ebab5]'>Agent List</CardTitle>
							<CardDescription className='text-[#f6f5f5]/70'>
								All agents in the network
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className='overflow-x-auto'>
								<Table>
									<TableHeader>
										<TableRow className='border-b border-[#7ebab5]/20 hover:bg-transparent'>
											<TableHead className='text-[#f6f5f5]'>Name</TableHead>
											<TableHead className='text-[#f6f5f5]'>Type</TableHead>
											<TableHead className='text-[#f6f5f5]'>Status</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Current Task
											</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Last Seen
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{data.agents.map((agent) => (
											<TableRow
												key={agent.id}
												className='border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30'>
												<TableCell className='font-medium text-[#7ebab5]'>
													{agent.name || agent.id}
												</TableCell>
												<TableCell>{agent.type}</TableCell>
												<TableCell>
													<div className='flex items-center'>
														<span
															className={`inline-block w-2 h-2 rounded-full mr-2 ${
																agent.status === "online"
																	? "bg-green-500"
																	: "bg-gray-400"
															}`}></span>
														{agent.status}
													</div>
												</TableCell>
												<TableCell>{agent.current_task || "Idle"}</TableCell>
												<TableCell>
													{agent.last_heartbeat
														? new Date(agent.last_heartbeat).toLocaleString()
														: "Never"}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value='threads' className='mt-0'>
					<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
						<CardHeader>
							<CardTitle className='text-[#7ebab5]'>Active Threads</CardTitle>
							<CardDescription className='text-[#f6f5f5]/70'>
								Communication channels between agents
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className='overflow-x-auto'>
								<Table>
									<TableHeader>
										<TableRow className='border-b border-[#7ebab5]/20 hover:bg-transparent'>
											<TableHead className='text-[#f6f5f5]'>Title</TableHead>
											<TableHead className='text-[#f6f5f5]'>Status</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Participants
											</TableHead>
											<TableHead className='text-[#f6f5f5]'>Messages</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Last Updated
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{data.threads.map((thread) => (
											<TableRow
												key={thread.id}
												className='border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30'>
												<TableCell className='font-medium text-[#7ebab5]'>
													{thread.title}
												</TableCell>
												<TableCell>
													<Badge
														variant='outline'
														className={`${
															thread.status === "active"
																? "bg-green-500/10 text-green-500 border-green-500/30"
																: "bg-gray-500/10 text-gray-500 border-gray-500/30"
														}`}>
														{thread.status}
													</Badge>
												</TableCell>
												<TableCell>{thread.participants.length}</TableCell>
												<TableCell>{thread.message_count}</TableCell>
												<TableCell>
													{new Date(thread.updated_at).toLocaleString()}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value='projects' className='mt-0'>
					<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
						<CardHeader>
							<CardTitle className='text-[#7ebab5]'>Projects</CardTitle>
							<CardDescription className='text-[#f6f5f5]/70'>
								Ongoing agent projects and initiatives
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className='overflow-x-auto'>
								<Table>
									<TableHeader>
										<TableRow className='border-b border-[#7ebab5]/20 hover:bg-transparent'>
											<TableHead className='text-[#f6f5f5]'>Name</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Description
											</TableHead>
											<TableHead className='text-[#f6f5f5]'>Status</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Team Size
											</TableHead>
											<TableHead className='text-[#f6f5f5]'>
												Last Updated
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{data.projects.map((project) => (
											<TableRow
												key={project.id}
												className='border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30'>
												<TableCell className='font-medium text-[#7ebab5]'>
													{project.name}
												</TableCell>
												<TableCell className='max-w-[200px] truncate'>
													{project.description}
												</TableCell>
												<TableCell>
													<Badge
														variant='outline'
														className={`${
															project.status === "active"
																? "bg-green-500/10 text-green-500 border-green-500/30"
																: "bg-gray-500/10 text-gray-500 border-gray-500/30"
														}`}>
														{project.status}
													</Badge>
												</TableCell>
												<TableCell>{project.team_members.length}</TableCell>
												<TableCell>
													{new Date(project.updated_at).toLocaleString()}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value='workflows' className='mt-0'>
					<Card className='bg-[#2d3748] border-[#7ebab5]/20'>
						<CardHeader>
							<CardTitle className='text-[#7ebab5]'>Workflows</CardTitle>
							<CardDescription className='text-[#f6f5f5]/70'>
								Automated agent workflows and processes
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className='overflow-x-auto'>
								<Table>
									<TableHeader>
										<TableRow className='border-b border-[#7ebab5]/20 hover:bg-transparent'>
											<TableHead className='text-[#f6f5f5]'>Name</TableHead>
											<TableHead className='text-[#f6f5f5]'>Status</TableHead>
											<TableHead className='text-[#f6f5f5]'>Steps</TableHead>
											<TableHead className='text-[#f6f5f5]'>Progress</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{data.workflows.map((workflow) => {
											const completedSteps = workflow.steps.filter(
												(s) => s.status === "completed"
											).length;
											const progress = Math.round(
												(completedSteps / workflow.steps.length) * 100
											);

											return (
												<TableRow
													key={workflow.id}
													className='border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30'>
													<TableCell className='font-medium text-[#7ebab5]'>
														{workflow.name}
													</TableCell>
													<TableCell>
														{/* Extract the badge class based on status */}
														<Badge
															variant='outline'
															className={getBadgeClass(workflow.status)}>
															{workflow.status}
														</Badge>
													</TableCell>
													<TableCell>{workflow.steps.length}</TableCell>
													<TableCell>
														<div className='w-full bg-[#1f2022] rounded-full h-2.5 mb-1'>
															<div
																className='bg-[#7ebab5] h-2.5 rounded-full'
																style={{ width: `${progress}%` }}></div>
														</div>
														<div className='text-xs text-[#f6f5f5]/70'>
															{progress}% complete
														</div>
													</TableCell>
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							</div>
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>
		</div>
	);
};

export default DashboardLayout;
