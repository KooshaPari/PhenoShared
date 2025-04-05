"use client";

import React, { useState, useEffect, useRef } from "react";
import "./network.css";
import EnhancedAgentNetworkGraph from "@/components/EnhancedAgentNetworkGraph";
import { agentsApi } from "@/lib/api";
import { mockData } from "@/lib/mockData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
	Activity,
	Filter,
	RefreshCw,
	Network,
	Users,
	MessageSquare,
	Zap,
	Info,
} from "lucide-react";

// Define GMK Architect colors
const architectDark = "#1f2022"; // Background
const architectLight = "#f6f5f5"; // Text/Accents
const architectAccent = "#7ebab5"; // Primary Accent

// Define types for our data
interface Agent {
	id: string;
	name: string;
	type: string;
	status: string;
	current_task?: string;
	last_heartbeat?: string;
	metadata?: Record<string, unknown>;
}

interface Connection {
	source: string;
	target: string;
	strength: number;
	lastActive: number;
	type?: string;
}

interface Activity {
	id: string;
	timestamp: string;
	type: string;
	source: string;
	target?: string;
	content: string;
}

const NetworkPage: React.FC = () => {
	// State for data
	const [agents, setAgents] = useState<Agent[]>([]);
	const [connections, setConnections] = useState<Connection[]>([]);
	const [activities, setActivities] = useState<Activity[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [selectedAgent, setSelectedAgent] = useState<string | null>(null);

	// State for filters
	const [agentTypeFilter, setAgentTypeFilter] = useState<string>("all");
	const [agentStatusFilter, setAgentStatusFilter] = useState<string>("all");
	const [connectionStrengthFilter, setConnectionStrengthFilter] =
		useState<number>(0);
	const [showInactiveConnections, setShowInactiveConnections] = useState(true);
	const [searchQuery, setSearchQuery] = useState("");

	// WebSocket reference
	const wsRef = useRef<WebSocket | null>(null);

	// Fetch initial data
	useEffect(() => {
		const fetchData = async () => {
			setLoading(true);
			try {
				// Fetch agents
				const agentsResponse = await agentsApi.getAll();
				setAgents(agentsResponse.data);

				// Use mock connections data for now
				setConnections(mockData.connections);

				// Use mock activity data
				setActivities(mockData.activity);

				setError(null);
			} catch (err) {
				console.error("Error fetching network data:", err);
				setError("Failed to load network data. Please try again.");
			} finally {
				setLoading(false);
			}
		};

		fetchData();

		// Setup WebSocket connection for real-time updates
		const wsUrl = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8080";
		const ws = new WebSocket(wsUrl);

		ws.onopen = () => {
			console.log("WebSocket connected");
			// Subscribe to agent and connection updates
			ws.send(JSON.stringify({ type: "subscribe", channel: "agents" }));
			ws.send(JSON.stringify({ type: "subscribe", channel: "connections" }));
		};

		ws.onmessage = (event) => {
			try {
				const data = JSON.parse(event.data);

				// Handle different message types
				if (data.type === "agent_update") {
					setAgents((prevAgents) => {
						const index = prevAgents.findIndex((a) => a.id === data.agent.id);
						if (index >= 0) {
							const newAgents = [...prevAgents];
							newAgents[index] = data.agent;
							return newAgents;
						} else {
							return [...prevAgents, data.agent];
						}
					});
				} else if (data.type === "connection_update") {
					setConnections((prevConnections) => {
						const index = prevConnections.findIndex(
							(c) =>
								c.source === data.connection.source &&
								c.target === data.connection.target
						);
						if (index >= 0) {
							const newConnections = [...prevConnections];
							newConnections[index] = data.connection;
							return newConnections;
						} else {
							return [...prevConnections, data.connection];
						}
					});
				} else if (data.type === "activity") {
					setActivities((prevActivities) => [
						data.activity,
						...prevActivities.slice(0, 19),
					]);
				}
			} catch (err) {
				console.error("Error processing WebSocket message:", err);
			}
		};

		ws.onerror = (error) => {
			console.error("WebSocket error:", error);
		};

		wsRef.current = ws;

		// Cleanup function
		return () => {
			if (wsRef.current) {
				wsRef.current.close();
			}
		};
	}, []);

	// Apply filters to agents and connections
	const filteredAgents = agents.filter((agent) => {
		// Apply type filter
		if (agentTypeFilter !== "all" && agent.type !== agentTypeFilter)
			return false;

		// Apply status filter
		if (agentStatusFilter !== "all" && agent.status !== agentStatusFilter)
			return false;

		// Apply search query
		if (
			searchQuery &&
			!agent.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
			!agent.id.toLowerCase().includes(searchQuery.toLowerCase())
		)
			return false;

		return true;
	});

	const filteredConnections = connections.filter((connection) => {
		// Filter by connection strength
		if (connection.strength < connectionStrengthFilter) return false;

		// Filter inactive connections if needed
		if (
			!showInactiveConnections &&
			Date.now() - connection.lastActive > 3600000
		)
			return false;

		// Only show connections between filtered agents
		const sourceAgent = filteredAgents.find((a) => a.id === connection.source);
		const targetAgent = filteredAgents.find((a) => a.id === connection.target);
		if (!sourceAgent || !targetAgent) return false;

		return true;
	});

	// Get unique agent types for filter dropdown
	const agentTypes = ["all", ...new Set(agents.map((agent) => agent.type))];

	// Get unique agent statuses for filter dropdown
	const agentStatuses = [
		"all",
		...new Set(agents.map((agent) => agent.status)),
	];

	// Handle agent selection
	const handleAgentSelect = (agentId: string | null) => {
		setSelectedAgent(agentId);
	};

	// Handle refresh
	const handleRefresh = async () => {
		setLoading(true);
		try {
			const agentsResponse = await agentsApi.getAll();
			setAgents(agentsResponse.data);
			setError(null);
		} catch (err) {
			console.error("Error refreshing data:", err);
			setError("Failed to refresh data. Please try again.");
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className='h-full w-full flex flex-col p-4 md:p-6 bg-gradient-to-br from-background to-background/80 network-visualization-page'>
			<div className='flex justify-between items-center mb-6'>
				<h1 className='text-2xl font-bold text-primary'>
					Network Visualization
				</h1>
				<Button
					variant='outline'
					size='sm'
					onClick={handleRefresh}
					disabled={loading}>
					<RefreshCw className='mr-2 h-4 w-4' />
					Refresh
				</Button>
			</div>

			<div className='grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-12rem)]'>
				{/* Left sidebar with filters */}
				<Card className='lg:col-span-1 overflow-auto border border-primary/10 bg-card/80 backdrop-blur-sm shadow-lg network-card'>
					<CardHeader>
						<CardTitle className='flex items-center'>
							<Filter className='mr-2 h-5 w-5' />
							Filters
						</CardTitle>
					</CardHeader>
					<CardContent className='space-y-4'>
						<div className='space-y-2'>
							<Label htmlFor='search'>Search Agents</Label>
							<Input
								id='search'
								placeholder='Search by name or ID...'
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
							/>
						</div>

						<div className='space-y-2'>
							<Label htmlFor='agent-type'>Agent Type</Label>
							<Select
								value={agentTypeFilter}
								onValueChange={setAgentTypeFilter}>
								<SelectTrigger id='agent-type'>
									<SelectValue placeholder='Select type' />
								</SelectTrigger>
								<SelectContent>
									{agentTypes.map((type) => (
										<SelectItem key={type} value={type}>
											{type === "all"
												? "All Types"
												: type.charAt(0).toUpperCase() + type.slice(1)}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className='space-y-2'>
							<Label htmlFor='agent-status'>Agent Status</Label>
							<Select
								value={agentStatusFilter}
								onValueChange={setAgentStatusFilter}>
								<SelectTrigger id='agent-status'>
									<SelectValue placeholder='Select status' />
								</SelectTrigger>
								<SelectContent>
									{agentStatuses.map((status) => (
										<SelectItem key={status} value={status}>
											{status === "all"
												? "All Statuses"
												: status.charAt(0).toUpperCase() + status.slice(1)}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className='my-4 h-px w-full bg-gradient-to-r from-transparent via-primary/20 to-transparent gradient-separator' />

						<div className='space-y-2'>
							<Label htmlFor='connection-strength'>
								Connection Strength: {connectionStrengthFilter.toFixed(1)}
							</Label>
							<input
								id='connection-strength'
								type='range'
								min={0}
								max={1}
								step={0.1}
								value={connectionStrengthFilter}
								onChange={(e) =>
									setConnectionStrengthFilter(parseFloat(e.target.value))
								}
								className='w-full h-2 appearance-none rounded-full bg-secondary/50 accent-primary'
								title='Connection strength filter'
							/>
						</div>

						<div className='flex items-center space-x-2'>
							<input
								id='show-inactive'
								type='checkbox'
								checked={showInactiveConnections}
								onChange={(e) => setShowInactiveConnections(e.target.checked)}
								className='h-4 w-4 rounded border-primary/30 bg-secondary/50 text-primary focus:ring-primary/30'
								title='Show inactive connections'
							/>
							<Label htmlFor='show-inactive'>Show Inactive Connections</Label>
						</div>

						<div className='my-4 h-px w-full bg-gradient-to-r from-transparent via-primary/20 to-transparent gradient-separator' />

						<div className='pt-2'>
							<h3 className='text-sm font-medium mb-2'>Network Stats</h3>
							<div className='grid grid-cols-2 gap-2 text-sm'>
								<div className='flex justify-between'>
									<span className='text-muted-foreground'>Agents:</span>
									<span>{filteredAgents.length}</span>
								</div>
								<div className='flex justify-between'>
									<span className='text-muted-foreground'>Connections:</span>
									<span>{filteredConnections.length}</span>
								</div>
								<div className='flex justify-between'>
									<span className='text-muted-foreground'>Online:</span>
									<span>
										{agents.filter((a) => a.status === "online").length}
									</span>
								</div>
								<div className='flex justify-between'>
									<span className='text-muted-foreground'>Offline:</span>
									<span>
										{agents.filter((a) => a.status === "offline").length}
									</span>
								</div>
							</div>
						</div>
					</CardContent>
				</Card>

				{/* Main visualization area */}
				<div className='lg:col-span-2 h-full'>
					<Card className='h-full border border-primary/10 bg-card/80 backdrop-blur-sm shadow-lg network-card'>
						<CardContent className='p-0 h-full'>
							{(() => {
								if (loading) {
									return (
										<div className='flex items-center justify-center h-full'>
											<div className='text-center'>
												<div className='relative mx-auto mb-6 h-16 w-16'>
													<div className='absolute inset-0 rounded-full border-2 border-primary/20'></div>
													<div className='absolute inset-0 rounded-full border-t-2 border-primary animate-spin'></div>
													<div className='absolute inset-2 rounded-full border-r-2 border-primary/40 animate-spin animation-delay-150'></div>
													<div className='absolute inset-4 rounded-full border-b-2 border-primary/60 animate-spin animation-delay-300'></div>
												</div>
												<p className='text-lg font-medium text-primary/80'>
													Loading network data...
												</p>
												<p className='text-sm text-muted-foreground mt-2'>
													Preparing visualization
												</p>
											</div>
										</div>
									);
								} else if (error) {
									return (
										<div className='flex items-center justify-center h-full'>
											<div className='text-center'>
												<div className='relative mx-auto mb-6 h-16 w-16 text-destructive/80'>
													<div className='absolute inset-0 flex items-center justify-center'>
														<Info className='h-10 w-10 animate-pulse' />
													</div>
													<div className='absolute inset-0 rounded-full border-2 border-destructive/20'></div>
												</div>
												<p className='text-lg font-medium text-destructive'>
													{error}
												</p>
												<p className='text-sm text-muted-foreground mt-2 mb-4'>
													Please try again or check your connection
												</p>
												<Button
													variant='outline'
													size='sm'
													onClick={handleRefresh}
													className='bg-card/50 hover:bg-card border-destructive/20 hover:border-destructive/40 text-destructive hover:text-destructive'>
													<RefreshCw className='mr-2 h-4 w-4' />
													Try Again
												</Button>
											</div>
										</div>
									);
								} else {
									return (
										<EnhancedAgentNetworkGraph
											agents={filteredAgents}
											connections={filteredConnections}
											height='100%'
											showControls={true}
											showGizmo={true}
											onAgentSelect={handleAgentSelect}
										/>
									);
								}
							})()}
						</CardContent>
					</Card>
				</div>

				{/* Right sidebar with details and activity */}
				<Card className='lg:col-span-1 overflow-auto border border-primary/10 bg-card/80 backdrop-blur-sm shadow-lg network-card'>
					<Tabs defaultValue='details'>
						<CardHeader className='pb-0'>
							<TabsList className='grid w-full grid-cols-2'>
								<TabsTrigger value='details' className='flex items-center'>
									<Users className='mr-2 h-4 w-4' />
									Details
								</TabsTrigger>
								<TabsTrigger value='activity' className='flex items-center'>
									<Activity className='mr-2 h-4 w-4' />
									Activity
								</TabsTrigger>
							</TabsList>
						</CardHeader>

						<CardContent>
							<TabsContent value='details' className='space-y-4 mt-4'>
								{selectedAgent ? (
									<div>
										{/* Agent details */}
										<div className='space-y-4'>
											<div className='flex items-center gap-3'>
												<div className='flex-shrink-0'>
													<div className='relative h-10 w-10 rounded-full flex items-center justify-center'>
														<div className='absolute inset-0 rounded-full bg-primary/10'></div>
														<div className='text-lg font-bold text-primary'>
															{(
																agents.find((a) => a.id === selectedAgent)
																	?.name || selectedAgent
															).charAt(0)}
														</div>
													</div>
												</div>
												<div>
													<h3 className='text-lg font-semibold gradient-text'>
														{agents.find((a) => a.id === selectedAgent)?.name ||
															selectedAgent}
													</h3>
													<p className='text-sm text-muted-foreground'>
														{selectedAgent}
													</p>
												</div>
											</div>

											<div className='grid grid-cols-2 gap-2'>
												<div>
													<p className='text-sm text-muted-foreground'>Type</p>
													<p className='font-medium'>
														{agents.find((a) => a.id === selectedAgent)?.type ||
															"Unknown"}
													</p>
												</div>
												<div>
													<p className='text-sm text-muted-foreground'>
														Status
													</p>
													<Badge
														variant={
															agents.find((a) => a.id === selectedAgent)
																?.status === "online"
																? "default"
																: "secondary"
														}>
														{agents.find((a) => a.id === selectedAgent)
															?.status || "Unknown"}
													</Badge>
												</div>
											</div>

											{agents.find((a) => a.id === selectedAgent)
												?.current_task && (
												<div>
													<p className='text-sm text-muted-foreground'>
														Current Task
													</p>
													<p>
														{
															agents.find((a) => a.id === selectedAgent)
																?.current_task
														}
													</p>
												</div>
											)}

											<div>
												<p className='text-sm text-muted-foreground'>
													Last Active
												</p>
												<p>
													{agents.find((a) => a.id === selectedAgent)
														?.last_heartbeat
														? new Date(
																agents.find((a) => a.id === selectedAgent)
																	?.last_heartbeat as string
														  ).toLocaleString()
														: "Unknown"}
												</p>
											</div>

											<div className='my-4 h-px w-full bg-gradient-to-r from-transparent via-primary/20 to-transparent gradient-separator' />

											<div>
												<h4 className='text-sm font-medium mb-2'>
													Connections
												</h4>
												<div className='space-y-2'>
													{connections
														.filter(
															(c) =>
																c.source === selectedAgent ||
																c.target === selectedAgent
														)
														.map((connection, index) => {
															const otherAgentId =
																connection.source === selectedAgent
																	? connection.target
																	: connection.source;
															const otherAgent = agents.find(
																(a) => a.id === otherAgentId
															);
															const direction =
																connection.source === selectedAgent
																	? "outgoing"
																	: "incoming";

															return (
																<div
																	key={`${connection.source}-${connection.target}-${connection.lastActive}`}
																	className='flex items-center justify-between p-2 rounded-md bg-secondary/20'>
																	<div className='flex items-center'>
																		<div className='mr-2'>
																			{direction === "outgoing" ? (
																				<Zap className='h-4 w-4 text-primary' />
																			) : (
																				<MessageSquare className='h-4 w-4 text-primary' />
																			)}
																		</div>
																		<div>
																			<p className='text-sm font-medium'>
																				{otherAgent?.name || otherAgentId}
																			</p>
																			<p className='text-xs text-muted-foreground'>
																				Strength:{" "}
																				{connection.strength.toFixed(1)}
																			</p>
																		</div>
																	</div>
																	<Badge variant='outline' className='text-xs'>
																		{new Date(
																			connection.lastActive
																		).toLocaleTimeString()}
																	</Badge>
																</div>
															);
														})}

													{connections.filter(
														(c) =>
															c.source === selectedAgent ||
															c.target === selectedAgent
													).length === 0 && (
														<p className='text-sm text-muted-foreground'>
															No connections found
														</p>
													)}
												</div>
											</div>
										</div>
									</div>
								) : (
									<div className='flex flex-col items-center justify-center h-[300px] text-center'>
										<Network className='h-12 w-12 text-muted-foreground mb-4' />
										<h3 className='text-lg font-medium'>No Agent Selected</h3>
										<p className='text-sm text-muted-foreground mt-2'>
											Click on an agent in the visualization to view details
										</p>
									</div>
								)}
							</TabsContent>

							<TabsContent value='activity' className='mt-4'>
								<div className='space-y-4'>
									<h3 className='text-sm font-medium'>Recent Activity</h3>

									{activities.length > 0 ? (
										<div className='space-y-2'>
											{activities.map((activity) => {
												const sourceAgent = agents.find(
													(a) => a.id === activity.source
												);
												const targetAgent = activity.target
													? agents.find((a) => a.id === activity.target)
													: null;

												return (
													<div
														key={activity.id}
														className='p-2 rounded-md bg-secondary/20'>
														<div className='flex justify-between items-start mb-1'>
															<span className='text-xs font-medium'>
																{sourceAgent?.name || activity.source}
																{targetAgent && ` → ${targetAgent.name}`}
															</span>
															<Badge variant='outline' className='text-xs'>
																{new Date(
																	activity.timestamp
																).toLocaleTimeString()}
															</Badge>
														</div>
														<p className='text-sm'>{activity.content}</p>
													</div>
												);
											})}
										</div>
									) : (
										<p className='text-sm text-muted-foreground'>
											No recent activity
										</p>
									)}
								</div>
							</TabsContent>
						</CardContent>
					</Tabs>
				</Card>
			</div>
		</div>
	);
};

export default NetworkPage;
