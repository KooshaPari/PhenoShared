"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";
import { Loader2 } from "lucide-react";
import { formatCurrency, formatNumber, formatDuration } from "@/lib/utils";

// Define types for our metrics data
interface UsageSummary {
  totalTokensIn: number;
  totalTokensOut: number;
  totalCacheWrites: number;
  totalCacheReads: number;
  totalContextTokens: number;
  totalCost: number;
  totalApiCalls: number;
  totalTasks: number;
  avgTaskDuration: number;
  uniqueAgentCount: number;
  uniqueModelCount: number;
  uniqueProjectCount: number;
}

interface TimeSeriesDataPoint {
  timestamp: string;
  value: number;
}

interface TopConsumer {
  id: string;
  name?: string;
  value: number;
  count: number;
}

interface UsageMetricsOverviewProps {
  projectId?: string;
  agentId?: string;
  modelId?: string;
  userId?: string;
  organizationId?: string;
}

const UsageMetricsOverview: React.FC<UsageMetricsOverviewProps> = ({
  projectId,
  agentId,
  modelId,
  userId,
  organizationId,
}) => {
  const [timeRange, setTimeRange] = useState<string>("30d");
  const [metricType, setMetricType] = useState<string>("cost");
  const [interval, setInterval] = useState<string>("day");
  const [dimension, setDimension] = useState<string>("model");
  
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [timeSeriesData, setTimeSeriesData] = useState<TimeSeriesDataPoint[]>([]);
  const [topConsumers, setTopConsumers] = useState<TopConsumer[]>([]);
  
  // Calculate date range based on selected time range
  const getDateRange = () => {
    const endDate = new Date();
    let startDate = new Date();
    
    switch (timeRange) {
      case "7d":
        startDate.setDate(endDate.getDate() - 7);
        break;
      case "30d":
        startDate.setDate(endDate.getDate() - 30);
        break;
      case "90d":
        startDate.setDate(endDate.getDate() - 90);
        break;
      case "1y":
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(endDate.getDate() - 30);
    }
    
    return { startDate, endDate };
  };
  
  // Fetch usage summary
  const fetchSummary = async () => {
    try {
      const { startDate, endDate } = getDateRange();
      
      // Build query params
      const params = new URLSearchParams({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
      
      if (projectId) params.append("projectId", projectId);
      if (agentId) params.append("agentId", agentId);
      if (modelId) params.append("modelId", modelId);
      if (userId) params.append("userId", userId);
      if (organizationId) params.append("organizationId", organizationId);
      
      const response = await fetch(`/api/metrics/summary?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch usage summary");
      }
      
      const data = await response.json();
      setSummary(data);
    } catch (error) {
      console.error("Error fetching usage summary:", error);
    }
  };
  
  // Fetch time series data
  const fetchTimeSeriesData = async () => {
    try {
      const { startDate, endDate } = getDateRange();
      
      // Build query params
      const params = new URLSearchParams({
        metricName: metricType,
        interval: interval,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
      
      if (projectId) params.append("projectId", projectId);
      if (agentId) params.append("agentId", agentId);
      if (modelId) params.append("modelId", modelId);
      if (userId) params.append("userId", userId);
      if (organizationId) params.append("organizationId", organizationId);
      
      const response = await fetch(`/api/metrics/timeseries?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch time series data");
      }
      
      const data = await response.json();
      
      // Format dates for display
      const formattedData = data.map((item: any) => ({
        ...item,
        timestamp: new Date(item.timestamp).toLocaleDateString(),
      }));
      
      setTimeSeriesData(formattedData);
    } catch (error) {
      console.error("Error fetching time series data:", error);
    }
  };
  
  // Fetch top consumers
  const fetchTopConsumers = async () => {
    try {
      const { startDate, endDate } = getDateRange();
      
      // Build query params
      const params = new URLSearchParams({
        dimension: dimension,
        metricName: metricType,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit: "10",
      });
      
      const response = await fetch(`/api/metrics/top-consumers?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch top consumers");
      }
      
      const data = await response.json();
      setTopConsumers(data);
    } catch (error) {
      console.error("Error fetching top consumers:", error);
    }
  };
  
  // Fetch all data
  const fetchData = async () => {
    setIsLoading(true);
    
    try {
      await Promise.all([
        fetchSummary(),
        fetchTimeSeriesData(),
        fetchTopConsumers(),
      ]);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Fetch data on initial load and when filters change
  useEffect(() => {
    fetchData();
  }, [timeRange, metricType, interval, dimension, projectId, agentId, modelId, userId, organizationId]);
  
  // Generate colors for pie chart
  const COLORS = ['#7ebab5', '#9775fa', '#4dabf7', '#fd7e14', '#20c997', '#e64980', '#be4bdb', '#15aabf', '#fab005', '#82c91e'];
  
  // Format metric value based on type
  const formatMetricValue = (value: number, type: string) => {
    switch (type) {
      case "cost":
        return formatCurrency(value);
      case "tokensIn":
      case "tokensOut":
      case "cacheWrites":
      case "cacheReads":
      case "contextTokens":
        return formatNumber(value) + " tokens";
      case "duration":
        return formatDuration(value);
      case "apiCalls":
      case "tasks":
      default:
        return formatNumber(value);
    }
  };
  
  // Get metric name for display
  const getMetricName = (type: string) => {
    switch (type) {
      case "cost":
        return "Cost";
      case "tokensIn":
        return "Input Tokens";
      case "tokensOut":
        return "Output Tokens";
      case "cacheWrites":
        return "Cache Writes";
      case "cacheReads":
        return "Cache Reads";
      case "contextTokens":
        return "Context Tokens";
      case "duration":
        return "Duration";
      case "apiCalls":
        return "API Calls";
      case "tasks":
        return "Tasks";
      default:
        return type;
    }
  };
  
  // Get dimension name for display
  const getDimensionName = (dim: string) => {
    switch (dim) {
      case "project":
        return "Project";
      case "agent":
        return "Agent";
      case "model":
        return "Model";
      case "role":
        return "Role";
      case "user":
        return "User";
      case "organization":
        return "Organization";
      case "workflow":
        return "Workflow";
      case "thread":
        return "Thread";
      default:
        return dim;
    }
  };
  
  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-[#7ebab5]" />
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">Time Range</label>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32 bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectValue placeholder="Select time range" />
            </SelectTrigger>
            <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">Metric</label>
          <Select value={metricType} onValueChange={setMetricType}>
            <SelectTrigger className="w-40 bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectValue placeholder="Select metric" />
            </SelectTrigger>
            <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectItem value="cost">Cost</SelectItem>
              <SelectItem value="tokensIn">Input Tokens</SelectItem>
              <SelectItem value="tokensOut">Output Tokens</SelectItem>
              <SelectItem value="cacheWrites">Cache Writes</SelectItem>
              <SelectItem value="cacheReads">Cache Reads</SelectItem>
              <SelectItem value="contextTokens">Context Tokens</SelectItem>
              <SelectItem value="duration">Duration</SelectItem>
              <SelectItem value="apiCalls">API Calls</SelectItem>
              <SelectItem value="tasks">Tasks</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">Interval</label>
          <Select value={interval} onValueChange={setInterval}>
            <SelectTrigger className="w-32 bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectValue placeholder="Select interval" />
            </SelectTrigger>
            <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectItem value="hour">Hourly</SelectItem>
              <SelectItem value="day">Daily</SelectItem>
              <SelectItem value="week">Weekly</SelectItem>
              <SelectItem value="month">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">Group By</label>
          <Select value={dimension} onValueChange={setDimension}>
            <SelectTrigger className="w-40 bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectValue placeholder="Select dimension" />
            </SelectTrigger>
            <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
              <SelectItem value="project">Project</SelectItem>
              <SelectItem value="agent">Agent</SelectItem>
              <SelectItem value="model">Model</SelectItem>
              <SelectItem value="role">Role</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="organization">Organization</SelectItem>
              <SelectItem value="workflow">Workflow</SelectItem>
              <SelectItem value="thread">Thread</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">Total Cost</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Estimated API cost
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-[#7ebab5]">
                {formatCurrency(summary.totalCost)}
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">Total Tokens</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Input + Output tokens
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-[#7ebab5]">
                {formatNumber(summary.totalTokensIn + summary.totalTokensOut)}
              </div>
              <div className="text-sm text-[#f6f5f5]/50 mt-1">
                {formatNumber(summary.totalTokensIn)} in / {formatNumber(summary.totalTokensOut)} out
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">API Calls</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Total API requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-[#7ebab5]">
                {formatNumber(summary.totalApiCalls)}
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">Tasks</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Completed tasks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-[#7ebab5]">
                {formatNumber(summary.totalTasks)}
              </div>
              <div className="text-sm text-[#f6f5f5]/50 mt-1">
                Avg. duration: {formatDuration(summary.avgTaskDuration)}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      
      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Time Series Chart */}
        <Card className="bg-[#2d3748] border-[#7ebab5]/20">
          <CardHeader>
            <CardTitle className="text-[#7ebab5]">
              {getMetricName(metricType)} Over Time
            </CardTitle>
            <CardDescription className="text-[#f6f5f5]/70">
              {interval === "hour" ? "Hourly" : interval === "day" ? "Daily" : interval === "week" ? "Weekly" : "Monthly"} {getMetricName(metricType).toLowerCase()}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={timeSeriesData}
                  margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#444" />
                  <XAxis dataKey="timestamp" stroke="#f6f5f5" />
                  <YAxis stroke="#f6f5f5" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2022",
                      borderColor: "#7ebab5",
                      color: "#f6f5f5",
                    }}
                    formatter={(value: any) => [formatMetricValue(value, metricType), getMetricName(metricType)]}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#7ebab5"
                    strokeWidth={2}
                    dot={{ fill: "#7ebab5", r: 4 }}
                    activeDot={{ r: 6, fill: "#7ebab5" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        
        {/* Top Consumers Chart */}
        <Card className="bg-[#2d3748] border-[#7ebab5]/20">
          <CardHeader>
            <CardTitle className="text-[#7ebab5]">
              Top {getDimensionName(dimension)}s by {getMetricName(metricType)}
            </CardTitle>
            <CardDescription className="text-[#f6f5f5]/70">
              Highest {getMetricName(metricType).toLowerCase()} consumers
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topConsumers}
                  layout="vertical"
                  margin={{ top: 20, right: 30, left: 40, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#444" />
                  <XAxis type="number" stroke="#f6f5f5" />
                  <YAxis
                    dataKey="name"
                    type="category"
                    stroke="#f6f5f5"
                    width={100}
                    tickFormatter={(value) => value || "Unknown"}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2022",
                      borderColor: "#7ebab5",
                      color: "#f6f5f5",
                    }}
                    formatter={(value: any) => [formatMetricValue(value, metricType), getMetricName(metricType)]}
                  />
                  <Bar dataKey="value" fill="#7ebab5" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Additional Stats */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">Cache Usage</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Cache writes and reads
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Cache Writes", value: summary.totalCacheWrites },
                        { name: "Cache Reads", value: summary.totalCacheReads },
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={30}
                      outerRadius={60}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      <Cell fill="#7ebab5" />
                      <Cell fill="#9775fa" />
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f2022",
                        borderColor: "#7ebab5",
                        color: "#f6f5f5",
                      }}
                      formatter={(value: any) => [formatNumber(value), "Tokens"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="text-sm text-[#f6f5f5]/70 mt-2 text-center">
                Total: {formatNumber(summary.totalCacheWrites + summary.totalCacheReads)} tokens
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">Unique Entities</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Active entities in the system
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[#f6f5f5]">Agents</span>
                  <span className="text-[#7ebab5] font-medium">{formatNumber(summary.uniqueAgentCount)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#f6f5f5]">Models</span>
                  <span className="text-[#7ebab5] font-medium">{formatNumber(summary.uniqueModelCount)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#f6f5f5]">Projects</span>
                  <span className="text-[#7ebab5] font-medium">{formatNumber(summary.uniqueProjectCount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#7ebab5]">Token Distribution</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Input vs Output tokens
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Input Tokens", value: summary.totalTokensIn },
                        { name: "Output Tokens", value: summary.totalTokensOut },
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={30}
                      outerRadius={60}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      <Cell fill="#4dabf7" />
                      <Cell fill="#fd7e14" />
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f2022",
                        borderColor: "#7ebab5",
                        color: "#f6f5f5",
                      }}
                      formatter={(value: any) => [formatNumber(value), "Tokens"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="text-sm text-[#f6f5f5]/70 mt-2 text-center">
                Total: {formatNumber(summary.totalTokensIn + summary.totalTokensOut)} tokens
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default UsageMetricsOverview;
