"use client";

import React, { useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "../../components/ui/card.js";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "../../components/ui/tabs.js";
import { Button } from "../../components/ui/button.js";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "../../components/ui/select.js";
import {
	BarChart as BarChartIcon,
	LineChart as LineChartIcon,
	PieChart as PieChartIcon,
	Calendar,
	Download,
	RefreshCw,
} from "lucide-react";

// Fix unused imports warning by using them in the TabsTrigger components

// Import recharts components
import {
	BarChart,
	Bar,
	LineChart,
	Line,
	PieChart,
	Pie,
	Cell,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	Legend,
	ResponsiveContainer,
} from "recharts";

// Mock data for development
const mockPerformanceData = {
	daily: [
		{
			date: "2023-06-01",
			tasks_completed: 12,
			agents_active: 3,
			response_time: 1.2,
		},
		{
			date: "2023-06-02",
			tasks_completed: 15,
			agents_active: 4,
			response_time: 1.1,
		},
		{
			date: "2023-06-03",
			tasks_completed: 10,
			agents_active: 3,
			response_time: 1.3,
		},
		{
			date: "2023-06-04",
			tasks_completed: 8,
			agents_active: 2,
			response_time: 1.5,
		},
		{
			date: "2023-06-05",
			tasks_completed: 14,
			agents_active: 4,
			response_time: 1.0,
		},
		{
			date: "2023-06-06",
			tasks_completed: 16,
			agents_active: 4,
			response_time: 0.9,
		},
		{
			date: "2023-06-07",
			tasks_completed: 18,
			agents_active: 4,
			response_time: 0.8,
		},
	],
	weekly: [
		{
			week: "Week 22",
			tasks_completed: 65,
			agents_active: 3,
			response_time: 1.2,
		},
		{
			week: "Week 23",
			tasks_completed: 72,
			agents_active: 4,
			response_time: 1.1,
		},
		{
			week: "Week 24",
			tasks_completed: 80,
			agents_active: 4,
			response_time: 1.0,
		},
		{
			week: "Week 25",
			tasks_completed: 85,
			agents_active: 4,
			response_time: 0.9,
		},
	],
	monthly: [
		{
			month: "Jan 2023",
			tasks_completed: 250,
			agents_active: 2,
			response_time: 1.5,
		},
		{
			month: "Feb 2023",
			tasks_completed: 280,
			agents_active: 3,
			response_time: 1.4,
		},
		{
			month: "Mar 2023",
			tasks_completed: 310,
			agents_active: 3,
			response_time: 1.3,
		},
		{
			month: "Apr 2023",
			tasks_completed: 340,
			agents_active: 3,
			response_time: 1.2,
		},
		{
			month: "May 2023",
			tasks_completed: 380,
			agents_active: 4,
			response_time: 1.1,
		},
		{
			month: "Jun 2023",
			tasks_completed: 320,
			agents_active: 4,
			response_time: 1.0,
		},
	],
};

const mockAgentPerformance = [
	{
		agent: "Research Agent",
		tasks_completed: 120,
		avg_time: 2.5,
		success_rate: 95,
	},
	{
		agent: "Writing Agent",
		tasks_completed: 85,
		avg_time: 3.2,
		success_rate: 92,
	},
	{
		agent: "Review Agent",
		tasks_completed: 65,
		avg_time: 1.8,
		success_rate: 98,
	},
	{
		agent: "Manager Agent",
		tasks_completed: 45,
		avg_time: 1.2,
		success_rate: 99,
	},
];

const mockResourceUsage = {
	cpu: [
		{ time: "00:00", usage: 25 },
		{ time: "04:00", usage: 15 },
		{ time: "08:00", usage: 35 },
		{ time: "12:00", usage: 65 },
		{ time: "16:00", usage: 55 },
		{ time: "20:00", usage: 40 },
		{ time: "23:59", usage: 30 },
	],
	memory: [
		{ time: "00:00", usage: 40 },
		{ time: "04:00", usage: 38 },
		{ time: "08:00", usage: 45 },
		{ time: "12:00", usage: 60 },
		{ time: "16:00", usage: 70 },
		{ time: "20:00", usage: 65 },
		{ time: "23:59", usage: 50 },
	],
	api_calls: [
		{ time: "00:00", count: 120 },
		{ time: "04:00", count: 80 },
		{ time: "08:00", count: 250 },
		{ time: "12:00", count: 380 },
		{ time: "16:00", count: 420 },
		{ time: "20:00", count: 310 },
		{ time: "23:59", count: 180 },
	],
};

// Helper functions to reduce complexity
const getDataForTimeRange = (timeRange: "daily" | "weekly" | "monthly") => {
	switch (timeRange) {
		case "daily":
			return mockPerformanceData.daily;
		case "weekly":
			return mockPerformanceData.weekly;
		default:
			return mockPerformanceData.monthly;
	}
};

const getDataKeyForTimeRange = (timeRange: "daily" | "weekly" | "monthly") => {
	switch (timeRange) {
		case "daily":
			return "day";
		case "weekly":
			return "week";
		default:
			return "month";
	}
};

const getTimeRangeLabel = (timeRange: "daily" | "weekly" | "monthly") => {
	switch (timeRange) {
		case "daily":
			return "Last 7 days";
		case "weekly":
			return "Last 4 weeks";
		default:
			return "Last 6 months";
	}
};

const calculateTotalTasks = (timeRange: "daily" | "weekly" | "monthly") => {
	const data = getDataForTimeRange(timeRange);
	return data.reduce((sum, item) => sum + item.tasks_completed, 0);
};

const calculateAvgResponseTime = (
	timeRange: "daily" | "weekly" | "monthly"
) => {
	const data = getDataForTimeRange(timeRange);
	const total = data.reduce((sum, item) => sum + item.response_time, 0);
	return (total / data.length).toFixed(1);
};

const calculateAvgActiveAgents = (
	timeRange: "daily" | "weekly" | "monthly"
) => {
	const data = getDataForTimeRange(timeRange);
	const total = data.reduce((sum, item) => sum + item.agents_active, 0);
	return Math.round(total / data.length);
};

export default function AnalyticsPage() {
	const [timeRange, setTimeRange] = useState<"daily" | "weekly" | "monthly">(
		"daily"
	);

	return (
		<div className='container mx-auto'>
			<div className='flex justify-between items-center mb-6'>
				<h1 className='text-2xl font-bold text-[#7ebab5]'>Analytics</h1>
				<div className='flex space-x-2'>
					<Select
						value={timeRange}
						onValueChange={(value: any) => setTimeRange(value)}>
						<SelectTrigger className='w-[180px] bg-[#2d3748]/80 border-[#7ebab5]/20 text-[#f6f5f5]'>
							<SelectValue placeholder='Select time range' />
						</SelectTrigger>
						<SelectContent className='bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]'>
							<SelectItem value='daily'>Daily</SelectItem>
							<SelectItem value='weekly'>Weekly</SelectItem>
							<SelectItem value='monthly'>Monthly</SelectItem>
						</SelectContent>
					</Select>
					<Button
						variant='outline'
						className='border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10'>
						<Calendar size={16} className='mr-1' />
						Date Range
					</Button>
					<Button
						variant='outline'
						className='border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10'>
						<RefreshCw size={16} className='mr-1' />
						Refresh
					</Button>
					<Button
						variant='outline'
						className='border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10'>
						<Download size={16} className='mr-1' />
						Export
					</Button>
				</div>
			</div>

			<div className='grid grid-cols-1 md:grid-cols-3 gap-4 mb-6'>
				<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
					<CardHeader className='pb-2'>
						<CardTitle className='text-[#7ebab5]'>Tasks Completed</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							Total tasks completed by all agents
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className='text-4xl font-bold text-[#7ebab5]'>
							{timeRange === "daily"
								? mockPerformanceData.daily.reduce(
										(sum, day) => sum + day.tasks_completed,
										0
								  )
								: timeRange === "weekly"
								? mockPerformanceData.weekly.reduce(
										(sum, week) => sum + week.tasks_completed,
										0
								  )
								: mockPerformanceData.monthly.reduce(
										(sum, month) => sum + month.tasks_completed,
										0
								  )}
						</div>
						<div className='text-sm text-[#f6f5f5]/70 mt-1'>
							{timeRange === "daily"
								? "Last 7 days"
								: timeRange === "weekly"
								? "Last 4 weeks"
								: "Last 6 months"}
						</div>
					</CardContent>
				</Card>

				<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
					<CardHeader className='pb-2'>
						<CardTitle className='text-[#7ebab5]'>
							Average Response Time
						</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							Average time to complete tasks
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className='text-4xl font-bold text-[#7ebab5]'>
							{timeRange === "daily"
								? (
										mockPerformanceData.daily.reduce(
											(sum, day) => sum + day.response_time,
											0
										) / mockPerformanceData.daily.length
								  ).toFixed(1)
								: timeRange === "weekly"
								? (
										mockPerformanceData.weekly.reduce(
											(sum, week) => sum + week.response_time,
											0
										) / mockPerformanceData.weekly.length
								  ).toFixed(1)
								: (
										mockPerformanceData.monthly.reduce(
											(sum, month) => sum + month.response_time,
											0
										) / mockPerformanceData.monthly.length
								  ).toFixed(1)}{" "}
							s
						</div>
						<div className='text-sm text-[#f6f5f5]/70 mt-1'>
							{timeRange === "daily"
								? "Last 7 days"
								: timeRange === "weekly"
								? "Last 4 weeks"
								: "Last 6 months"}
						</div>
					</CardContent>
				</Card>

				<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
					<CardHeader className='pb-2'>
						<CardTitle className='text-[#7ebab5]'>Active Agents</CardTitle>
						<CardDescription className='text-[#f6f5f5]/70'>
							Average number of active agents
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className='text-4xl font-bold text-[#7ebab5]'>
							{timeRange === "daily"
								? Math.round(
										mockPerformanceData.daily.reduce(
											(sum, day) => sum + day.agents_active,
											0
										) / mockPerformanceData.daily.length
								  )
								: timeRange === "weekly"
								? Math.round(
										mockPerformanceData.weekly.reduce(
											(sum, week) => sum + week.agents_active,
											0
										) / mockPerformanceData.weekly.length
								  )
								: Math.round(
										mockPerformanceData.monthly.reduce(
											(sum, month) => sum + month.agents_active,
											0
										) / mockPerformanceData.monthly.length
								  )}
						</div>
						<div className='text-sm text-[#f6f5f5]/70 mt-1'>
							{timeRange === "daily"
								? "Last 7 days"
								: timeRange === "weekly"
								? "Last 4 weeks"
								: "Last 6 months"}
						</div>
					</CardContent>
				</Card>
			</div>

			<Tabs defaultValue='performance' className='mb-6'>
				<TabsList className='bg-[#2d3748]/80 border-[#7ebab5]/20 w-full justify-start mb-6'>
					<TabsTrigger
						value='performance'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						<BarChartIcon size={16} className='mr-1' />
						Performance
					</TabsTrigger>
					<TabsTrigger
						value='agents'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						<PieChartIcon size={16} className='mr-1' />
						Agent Performance
					</TabsTrigger>
					<TabsTrigger
						value='resources'
						className='text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]'>
						<LineChartIcon size={16} className='mr-1' />
						Resource Usage
					</TabsTrigger>
				</TabsList>

				<TabsContent value='performance' className='mt-0'>
					<div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
						<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
							<CardHeader>
								<CardTitle className='text-[#7ebab5]'>
									Tasks Completed
								</CardTitle>
								<CardDescription className='text-[#f6f5f5]/70'>
									Number of tasks completed over time
								</CardDescription>
							</CardHeader>
							<CardContent className='h-80'>
								<ResponsiveContainer width='100%' height='100%'>
									<BarChart
										data={
											timeRange === "daily"
												? mockPerformanceData.daily
												: timeRange === "weekly"
												? mockPerformanceData.weekly
												: mockPerformanceData.monthly
										}
										margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
										<CartesianGrid strokeDasharray='3 3' stroke='#444' />
										<XAxis
											dataKey={
												timeRange === "daily"
													? "day"
													: timeRange === "weekly"
													? "week"
													: "month"
											}
											stroke='#f6f5f5'
										/>
										<YAxis stroke='#f6f5f5' />
										<Tooltip
											contentStyle={{
												backgroundColor: "#1f2022",
												border: "1px solid #7ebab5",
												borderRadius: "4px",
											}}
											labelStyle={{ color: "#f6f5f5" }}
										/>
										<Legend wrapperStyle={{ color: "#f6f5f5" }} />
										<Bar
											dataKey='tasks_completed'
											name='Tasks Completed'
											fill='#7ebab5'
											radius={[4, 4, 0, 0]}
										/>
									</BarChart>
								</ResponsiveContainer>
							</CardContent>
						</Card>

						<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
							<CardHeader>
								<CardTitle className='text-[#7ebab5]'>Response Time</CardTitle>
								<CardDescription className='text-[#f6f5f5]/70'>
									Average response time over time
								</CardDescription>
							</CardHeader>
							<CardContent className='h-80'>
								<ResponsiveContainer width='100%' height='100%'>
									<LineChart
										data={
											timeRange === "daily"
												? mockPerformanceData.daily
												: timeRange === "weekly"
												? mockPerformanceData.weekly
												: mockPerformanceData.monthly
										}
										margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
										<CartesianGrid strokeDasharray='3 3' stroke='#444' />
										<XAxis
											dataKey={
												timeRange === "daily"
													? "day"
													: timeRange === "weekly"
													? "week"
													: "month"
											}
											stroke='#f6f5f5'
										/>
										<YAxis stroke='#f6f5f5' />
										<Tooltip
											contentStyle={{
												backgroundColor: "#1f2022",
												border: "1px solid #7ebab5",
												borderRadius: "4px",
											}}
											labelStyle={{ color: "#f6f5f5" }}
										/>
										<Legend wrapperStyle={{ color: "#f6f5f5" }} />
										<Line
											type='monotone'
											dataKey='response_time'
											name='Response Time (s)'
											stroke='#7ebab5'
											strokeWidth={2}
											dot={{ fill: "#7ebab5", r: 4 }}
											activeDot={{
												fill: "#f6f5f5",
												r: 6,
												stroke: "#7ebab5",
												strokeWidth: 2,
											}}
										/>
									</LineChart>
								</ResponsiveContainer>
							</CardContent>
						</Card>
					</div>
				</TabsContent>

				<TabsContent value='agents' className='mt-0'>
					<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
						<CardHeader>
							<CardTitle className='text-[#7ebab5]'>
								Agent Performance
							</CardTitle>
							<CardDescription className='text-[#f6f5f5]/70'>
								Performance metrics for each agent
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className='overflow-x-auto'>
								<table className='w-full'>
									<thead>
										<tr className='border-b border-[#7ebab5]/20'>
											<th className='text-left p-4 text-[#f6f5f5]'>Agent</th>
											<th className='text-left p-4 text-[#f6f5f5]'>
												Tasks Completed
											</th>
											<th className='text-left p-4 text-[#f6f5f5]'>
												Avg. Time (s)
											</th>
											<th className='text-left p-4 text-[#f6f5f5]'>
												Success Rate
											</th>
											<th className='text-left p-4 text-[#f6f5f5]'>
												Performance
											</th>
										</tr>
									</thead>
									<tbody>
										{mockAgentPerformance.map((agent) => (
											<tr
												key={agent.agent}
												className='border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30'>
												<td className='p-4 font-medium text-[#7ebab5]'>
													{agent.agent}
												</td>
												<td className='p-4'>{agent.tasks_completed}</td>
												<td className='p-4'>{agent.avg_time}</td>
												<td className='p-4'>{agent.success_rate}%</td>
												<td className='p-4'>
													<div className='w-full bg-[#1f2022] rounded-full h-2 mb-1'>
														<div
															className='bg-[#7ebab5] h-2 rounded-full'
															style={{ width: `${agent.success_rate}%` }}
														/>
													</div>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>

							<div className='grid grid-cols-1 md:grid-cols-2 gap-6 mt-6'>
								<div className='h-60 bg-[#1f2022]/50 rounded-lg p-4'>
									<h3 className='text-[#7ebab5] font-medium mb-2'>
										Tasks by Agent
									</h3>
									<ResponsiveContainer width='100%' height='85%'>
										<PieChart>
											<Pie
												data={mockAgentData}
												dataKey='tasks_completed'
												nameKey='name'
												cx='50%'
												cy='50%'
												outerRadius={80}
												fill='#7ebab5'
												label={(entry) => entry.name}>
												{mockAgentData.map((entry, index) => (
													<Cell
														key={`cell-${index}`}
														fill={
															[
																"#7ebab5",
																"#5a9f9a",
																"#3d8a85",
																"#267570",
																"#0e605b",
																"#004c47",
															][index % 6]
														}
													/>
												))}
											</Pie>
											<Tooltip
												contentStyle={{
													backgroundColor: "#1f2022",
													border: "1px solid #7ebab5",
													borderRadius: "4px",
												}}
												labelStyle={{ color: "#f6f5f5" }}
											/>
										</PieChart>
									</ResponsiveContainer>
								</div>
								<div className='h-60 bg-[#1f2022]/50 rounded-lg p-4'>
									<h3 className='text-[#7ebab5] font-medium mb-2'>
										Success Rate Comparison
									</h3>
									<ResponsiveContainer width='100%' height='85%'>
										<BarChart
											data={mockAgentData}
											margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
											layout='vertical'>
											<CartesianGrid
												strokeDasharray='3 3'
												stroke='#444'
												horizontal={false}
											/>
											<XAxis type='number' domain={[0, 100]} stroke='#f6f5f5' />
											<YAxis
												dataKey='name'
												type='category'
												stroke='#f6f5f5'
												width={100}
											/>
											<Tooltip
												contentStyle={{
													backgroundColor: "#1f2022",
													border: "1px solid #7ebab5",
													borderRadius: "4px",
												}}
												labelStyle={{ color: "#f6f5f5" }}
												formatter={(value) => [`${value}%`, "Success Rate"]}
											/>
											<Bar
												dataKey='success_rate'
												name='Success Rate'
												fill='#7ebab5'
												radius={[0, 4, 4, 0]}
											/>
										</BarChart>
									</ResponsiveContainer>
								</div>
							</div>
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value='resources' className='mt-0'>
					<div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
						<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
							<CardHeader>
								<CardTitle className='text-[#7ebab5]'>CPU Usage</CardTitle>
								<CardDescription className='text-[#f6f5f5]/70'>
									CPU utilization over time
								</CardDescription>
							</CardHeader>
							<CardContent className='h-60'>
								<ResponsiveContainer width='100%' height='100%'>
									<LineChart
										data={mockResourceData}
										margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
										<CartesianGrid strokeDasharray='3 3' stroke='#444' />
										<XAxis dataKey='time' stroke='#f6f5f5' />
										<YAxis stroke='#f6f5f5' domain={[0, 100]} />
										<Tooltip
											contentStyle={{
												backgroundColor: "#1f2022",
												border: "1px solid #7ebab5",
												borderRadius: "4px",
											}}
											labelStyle={{ color: "#f6f5f5" }}
											formatter={(value) => [`${value}%`, "CPU Usage"]}
										/>
										<Line
											type='monotone'
											dataKey='usage'
											name='CPU Usage'
											stroke='#7ebab5'
											strokeWidth={2}
											dot={{ fill: "#7ebab5", r: 4 }}
											activeDot={{
												fill: "#f6f5f5",
												r: 6,
												stroke: "#7ebab5",
												strokeWidth: 2,
											}}
										/>
									</LineChart>
								</ResponsiveContainer>
							</CardContent>
						</Card>

						<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
							<CardHeader>
								<CardTitle className='text-[#7ebab5]'>Memory Usage</CardTitle>
								<CardDescription className='text-[#f6f5f5]/70'>
									Memory utilization over time
								</CardDescription>
							</CardHeader>
							<CardContent className='h-60 flex items-center justify-center'>
								<div className='text-center text-[#f6f5f5]/70'>
									Line chart visualization would be implemented here
								</div>
							</CardContent>
						</Card>

						<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20'>
							<CardHeader>
								<CardTitle className='text-[#7ebab5]'>API Calls</CardTitle>
								<CardDescription className='text-[#f6f5f5]/70'>
									Number of API calls over time
								</CardDescription>
							</CardHeader>
							<CardContent className='h-60 flex items-center justify-center'>
								<div className='text-center text-[#f6f5f5]/70'>
									Line chart visualization would be implemented here
								</div>
							</CardContent>
						</Card>
					</div>

					<Card className='bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 mt-6'>
						<CardHeader>
							<CardTitle className='text-[#7ebab5]'>
								Resource Usage Summary
							</CardTitle>
							<CardDescription className='text-[#f6f5f5]/70'>
								Detailed breakdown of resource utilization
							</CardDescription>
						</CardHeader>
						<CardContent className='h-80 flex items-center justify-center'>
							<div className='text-center text-[#f6f5f5]/70'>
								Detailed resource usage visualization would be implemented here
							</div>
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>
		</div>
	);
}
