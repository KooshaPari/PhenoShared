"use client";

import React, { useState, useEffect } from "react";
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
	const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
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
		<div className='container mx-auto p-4'>
			<h1 className='text-3xl font-bold mb-6 text-foreground'>
				MCP Agent Dashboard
			</h1>

			<div className='grid grid-cols-1 md:grid-cols-3 gap-4 mb-6'>
				<div className='bg-white p-4 rounded-lg shadow'>
					<h2 className='text-lg font-semibold'>Agents</h2>
					<p className='text-sm text-gray-500'>Active agent count</p>
					<div className='text-4xl font-bold text-teal-500'>
						{data.agents.filter((a) => a.status === "online").length}
						<span className='text-sm text-gray-500 ml-2'>
							/ {data.agents.length}
						</span>
					</div>
				</div>

				<div className='bg-white p-4 rounded-lg shadow'>
					<h2 className='text-lg font-semibold'>Threads</h2>
					<p className='text-sm text-gray-500'>Active communication threads</p>
					<div className='text-4xl font-bold text-teal-500'>
						{data.threads.filter((t) => t.status === "active").length}
						<span className='text-sm text-gray-500 ml-2'>
							/ {data.threads.length}
						</span>
					</div>
				</div>

				<div className='bg-white p-4 rounded-lg shadow'>
					<h2 className='text-lg font-semibold'>Projects</h2>
					<p className='text-sm text-gray-500'>Active projects</p>
					<div className='text-4xl font-bold text-teal-500'>
						{data.projects.filter((p) => p.status === "active").length}
						<span className='text-sm text-gray-500 ml-2'>
							/ {data.projects.length}
						</span>
					</div>
				</div>
			</div>

			<div className='mb-6'>
				<div className='bg-white p-4 rounded-lg shadow'>
					<h2 className='text-lg font-semibold'>Agent Network Visualization</h2>
					<p className='text-sm text-gray-500 mb-4'>
						3D visualization of agent interactions
					</p>
					<AgentNetworkGraph
						agents={data.agents}
						connections={data.connections}
					/>
				</div>
			</div>

			<div className='grid grid-cols-1 md:grid-cols-2 gap-6 mb-6'>
				<CommandInterface
					onCommand={handleCommand}
					isProcessing={isProcessingCommand}
					lastResponse={commandResponse}
				/>

				<ActivityFeed events={data.activity || []} title='Recent Activity' />
			</div>

			<div className='bg-white p-4 rounded-lg shadow mb-6'>
				<h2 className='text-lg font-semibold mb-4'>Agent List</h2>
				<div className='overflow-x-auto'>
					<table className='w-full'>
						<thead>
							<tr className='border-b'>
								<th className='text-left p-2'>Name</th>
								<th className='text-left p-2'>Type</th>
								<th className='text-left p-2'>Status</th>
								<th className='text-left p-2'>Current Task</th>
								<th className='text-left p-2'>Last Seen</th>
							</tr>
						</thead>
						<tbody>
							{data.agents.map((agent) => (
								<tr key={agent.id} className='border-b hover:bg-gray-50'>
									<td className='p-2'>{agent.name || agent.id}</td>
									<td className='p-2'>{agent.type}</td>
									<td className='p-2'>
										<span
											className={`inline-block w-2 h-2 rounded-full mr-2 ${
												agent.status === "online"
													? "bg-green-500"
													: "bg-gray-400"
											}`}></span>
										{agent.status}
									</td>
									<td className='p-2'>{agent.current_task || "Idle"}</td>
									<td className='p-2'>
										{agent.last_heartbeat
											? new Date(agent.last_heartbeat).toLocaleString()
											: "Never"}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<div className='bg-white p-4 rounded-lg shadow mb-6'>
				<h2 className='text-lg font-semibold mb-4'>Active Threads</h2>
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
							{data.threads.map((thread) => (
								<tr key={thread.id} className='border-b hover:bg-gray-50'>
									<td className='p-2'>{thread.title}</td>
									<td className='p-2'>{thread.status}</td>
									<td className='p-2'>{thread.participants.length}</td>
									<td className='p-2'>{thread.message_count}</td>
									<td className='p-2'>
										{new Date(thread.updated_at).toLocaleString()}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
};

export default DashboardLayout;
