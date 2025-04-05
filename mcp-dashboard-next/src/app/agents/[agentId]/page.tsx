"use client";

import React, { useEffect, useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "../../../components/ui/card.js";
import { Badge } from "../../../components/ui/badge.js";
import { ApiClient } from "../../../lib/api-client.js";
import { Agent } from "../../../types/api.js";
import {
	LineChart,
	Line,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	ResponsiveContainer,
} from "recharts";

// Sample performance data for the chart
const performanceData = [
	{ day: "Mon", tasks: 12, errors: 1 },
	{ day: "Tue", tasks: 19, errors: 0 },
	{ day: "Wed", tasks: 15, errors: 1 },
	{ day: "Thu", tasks: 22, errors: 0 },
	{ day: "Fri", tasks: 28, errors: 2 },
	{ day: "Sat", tasks: 18, errors: 0 },
	{ day: "Sun", tasks: 11, errors: 0 },
];

// API client instance
const apiClient = new ApiClient();

interface AgentProfilePageProps {
	params: {
		agentId: string;
	};
}

export default function AgentProfilePage({ params }: AgentProfilePageProps) {
	const { agentId } = params;
	const [agent, setAgent] = useState<Agent | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	// Fetch agent data based on agentId
	useEffect(() => {
		const fetchAgentData = async () => {
			try {
				setLoading(true);
				const data = await apiClient.getAgentById(agentId);
				setAgent(data);
				setError(null);
			} catch (err) {
				console.error("Error fetching agent data:", err);
				setError("Failed to load agent data. Please try again later.");
			} finally {
				setLoading(false);
			}
		};

		fetchAgentData();
	}, [agentId]);

	if (loading) {
		return (
			<div className='flex justify-center items-center h-64'>
				Loading agent data...
			</div>
		);
	}

	if (error) {
		return <div className='text-red-500'>{error}</div>;
	}

	if (!agent) {
		return <div>Agent not found.</div>;
	}

	return (
		<div className='container mx-auto p-4 space-y-6'>
			<h1 className='text-3xl font-bold'>
				Agent Profile: {agent.name} ({agentId})
			</h1>

			<Card>
				<CardHeader>
					<CardTitle>Agent Details</CardTitle>
					<CardDescription>Core information about the agent.</CardDescription>
				</CardHeader>
				<CardContent className='space-y-4'>
					<div>
						<strong>ID:</strong> {agent.id}
					</div>
					<div>
						<strong>Name:</strong> {agent.name}
					</div>
					<div>
						<strong>Role:</strong> {agent.role}
					</div>
					<div>
						<strong>Model:</strong> {agent.modelType} ({agent.modelVersion})
					</div>
					<div>
						<strong>Status:</strong>{" "}
						<Badge
							variant={
								agent.status === "available" ? "secondary" : "destructive"
							}>
							{agent.status}
						</Badge>{" "}
						{/* Changed 'success' to 'secondary' */}
					</div>
					<div>
						<strong>Last Heartbeat:</strong>{" "}
						{new Date(agent.lastHeartbeat).toLocaleString()}
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Capabilities</CardTitle>
					<CardDescription>
						Skills and tools the agent possesses.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className='flex flex-wrap gap-2'>
						{agent.capabilities.map((cap) => (
							<Badge key={cap} variant='secondary'>
								{cap}
							</Badge> // Use lowercase 'secondary'
						))}
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Performance Metrics</CardTitle>
					<CardDescription>Historical performance data.</CardDescription>
				</CardHeader>
				<CardContent className='space-y-2'>
					<div>
						<strong>Uptime:</strong> {agent.performance.uptime}
					</div>
					<div>
						<strong>Tasks Completed:</strong> {agent.performance.tasksCompleted}
					</div>
					<div>
						<strong>Error Rate:</strong> {agent.performance.errorRate}
					</div>
					<div className='h-64 mt-4'>
						<h3 className='text-lg font-medium mb-2'>Weekly Performance</h3>
						<ResponsiveContainer width='100%' height='100%'>
							<LineChart
								data={performanceData}
								margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
								<CartesianGrid strokeDasharray='3 3' />
								<XAxis dataKey='day' />
								<YAxis />
								<Tooltip />
								<Line
									type='monotone'
									dataKey='tasks'
									stroke='#7ebab5'
									strokeWidth={2}
								/>
								<Line
									type='monotone'
									dataKey='errors'
									stroke='#ff6b6b'
									strokeWidth={2}
								/>
							</LineChart>
						</ResponsiveContainer>
					</div>
				</CardContent>
			</Card>

			{/* Removed Configuration and Monitoring Card sections */}
		</div>
	);
}
