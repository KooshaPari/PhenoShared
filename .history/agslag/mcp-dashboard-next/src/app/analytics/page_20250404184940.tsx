"use client";

import React, { useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	BarChart as BarChartIcon,
	LineChart as LineChartIcon,
	PieChart as PieChartIcon,
	Calendar,
	Download,
	RefreshCw,
} from "lucide-react";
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

// Mock data (assuming this remains the same)
const mockPerformanceData = {
	daily: [
		{ date: "2023-06-01", tasks_completed: 12, agents_active: 3, response_time: 1.2 },
		{ date: "2023-06-02", tasks_completed: 15, agents_active: 4, response_time: 1.1 },
		{ date: "2023-06-03", tasks_completed: 10, agents_active: 3, response_time: 1.3 },
		{ date: "2023-06-04", tasks_completed: 8, agents_active: 2, response_time: 1.5 },
		{ date: "2023-06-05", tasks_completed: 14, agents_active: 4, response_time: 1.0 },
		{ date: "2023-06-06", tasks_completed: 16, agents_active: 4, response_time: 0.9 },
		{ date: "2023-06-07", tasks_completed: 18, agents_active: 4, response_time: 0.8 },
	],
	weekly: [
		{ week: "Week 22", tasks_completed: 65, agents_active: 3, response_time: 1.2 },
		{ week: "Week 23", tasks_completed: 72, agents_active: 4, response_time: 1.1 },
		{ week: "Week 24", tasks_completed: 80, agents_active: 4, response_time: 1.0 },
		{ week: "Week 25", tasks_completed: 85, agents_active: 4, response_time: 0.9 },
	],
	monthly: [
		{ month: "Jan 2023", tasks_completed: 250, agents_active: 2, response_time: 1.5 },
		{ month: "Feb 2023", tasks_completed: 280, agents_active: 3, response_time: 1.4 },
		{ month: "Mar 2023", tasks_completed: 310, agents_active: 3, response_time: 1.3 },
		{ month: "Apr 2023", tasks_completed: 340, agents_active: 3, response_time: 1.2 },
		{ month: "May 2023", tasks_completed: 380, agents_active: 4, response_time: 1.1 },
		{ month: "Jun 2023", tasks_completed: 320, agents_active: 4, response_time: 1.0 },
	],
};
const mockAgentPerformance = [
	{ agent: "Research Agent", tasks_completed: 120, avg_time: 2.5, success_rate: 95 },
	{ agent: "Writing Agent", tasks_completed: 85, avg_time: 3.2, success_rate: 92 },
	{ agent: "Review Agent", tasks_completed: 65, avg_time: 1.8, success_rate: 98 },
	{ agent: "Manager Agent", tasks_completed: 45, avg_time: 1.2, success_rate: 99 },
];
const mockResourceUsage = {
	cpu: [
		{ time: "00:00", usage: 25 }, { time: "04:00", usage: 15 }, { time: "08:00", usage: 35 },
		{ time: "12:00", usage: 65 }, { time: "16:00", usage: 55 }, { time: "20:00", usage: 40 },
		{ time: "23:59", usage: 30 },
	],
	memory: [
		{ time: "00:00", usage: 40 }, { time: "04:00", usage: 38 }, { time: "08:00", usage: 45 },
		{ time: "12:00", usage: 60 }, { time: "16:00", usage: 70 }, { time: "20:00", usage: 65 },
		{ time: "23:59", usage: 50 },
	],
	api_calls: [
		{ time: "00:00", count: 120 }, { time: "04:00", count: 80 }, { time: "08:00", count: 250 },
		{ time: "12:00", count: 380 }, { time: "16:00", count: 420 }, { time: "20:00", count: 310 },
		{ time: "23:59", count: 180 },
	],
};

type TimeRange = "daily" | "weekly" | "monthly";

// Helper functions
const getDataForTimeRange = (timeRange: TimeRange) => {
	return mockPerformanceData[timeRange];
};
const getDataKeyForTimeRange = (timeRange: TimeRange) => {
	return timeRange === 'daily' ? 'date' : timeRange === 'weekly' ? 'week' : 'month';
};
const getTimeRangeLabel = (timeRange: TimeRange) => {
	return timeRange === 'daily' ? 'Last 7 days' : timeRange === 'weekly' ? 'Last 4 weeks' : 'Last 6 months';
};
const calculateTotalTasks = (timeRange: TimeRange) => {
	return getDataForTimeRange(timeRange).reduce((sum, item) => sum + item.tasks_completed, 0);
};
const calculateAvgResponseTime = (timeRange: TimeRange) => {
	const data = getDataForTimeRange(timeRange);
	const total = data.reduce((sum, item) => sum + item.response_time, 0);
	return (total / data.length).toFixed(1);
};
const calculateAvgActiveAgents = (timeRange: TimeRange) => {
	const data = getDataForTimeRange(timeRange);
	const total = data.reduce((sum, item) => sum + item.agents_active, 0);
	return Math.round(total / data.length);
};

export default function AnalyticsPage() {
	const [timeRange, setTimeRange] = useState<TimeRange>("daily");
	const pieChartColors = ["#7ebab5", "#5a9f9a", "#3d8a85", "#267570", "#0e605b", "#004c47"];

	return (
		<div className='container mx-auto'>
			{/* Header Section */}
			<div className='flex justify-between items-center mb-6'>
				<h1 className='text-2xl font-bold text-[#7ebab5]'>Analytics</h1>
				<div className='flex space-x-2'>
					<Select value={timeRange} onValueChange={(value: any) => setTimeRange(value)}>
						<SelectTrigger className='w-[180px] bg-[#2d3748]/80 border-[#7ebab5]/20 text-[#f6f5f5]'>
							<SelectValue placeholder='Select time range' />
						</SelectTrigger>
						<SelectContent className='bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]'>
							<SelectItem value='daily'>Daily</SelectItem>
							<SelectItem value='weekly'>Weekly</SelectItem>
							<SelectItem value='monthly'>Monthly</SelectItem>
						</SelectContent>
					</Select>
