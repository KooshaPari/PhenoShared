"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "../components/DashboardLayout";
import useDashboardData from "../hooks/useDashboardData";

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
	const [error, setError] = useState<Error | null>(null);

	useEffect(() => {
		// Simulate loading delay
		const timer = setTimeout(() => {
			setIsLoading(false);
		}, 1000);

		return () => clearTimeout(timer);
	}, []);

	return (
		<div className='min-h-screen bg-background'>
			<DashboardLayout data={mockData} isLoading={isLoading} error={error} />
		</div>
	);
}
