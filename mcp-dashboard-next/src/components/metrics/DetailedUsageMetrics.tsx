"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Loader2, Download, Filter, RefreshCw } from "lucide-react";
import { formatCurrency, formatNumber, formatDuration, formatDate } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"; // Use path alias
// import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination"; // Comment out missing component import

// Define types for our metrics data
interface DetailedMetric {
  _id: string;
  timestamp: string;
  metricType: string;
  tokensIn?: number;
  tokensOut?: number;
  cacheWrites?: number;
  cacheReads?: number;
  contextTokens?: number;
  cost?: number;
  duration?: number;
  endpoint?: string;
  statusCode?: number;
  dimensions: {
    projectId?: string;
    sessionId?: string;
    agentId?: string;
    modelId?: string;
    modelName?: string;
    roleId?: string;
    userId?: string;
    organizationId?: string;
    workflowId?: string;
    threadId?: string;
  };
  metadata?: Record<string, any>;
}

interface DetailedUsageMetricsProps {
  projectId?: string;
  agentId?: string;
  modelId?: string;
  userId?: string;
  organizationId?: string;
}

const DetailedUsageMetrics: React.FC<DetailedUsageMetricsProps> = ({
  projectId,
  agentId,
  modelId,
  userId,
  organizationId,
}) => {
  const [metrics, setMetrics] = useState<DetailedMetric[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  
  // Filters
  const [metricType, setMetricType] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [limit, setLimit] = useState<number>(20);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  
  // Fetch detailed metrics
  const fetchMetrics = async () => {
    setIsLoading(true);
    
    try {
      // Build query params
      const params = new URLSearchParams();
      
      if (metricType) params.append("metricType", metricType);
      if (startDate) params.append("startDate", new Date(startDate).toISOString());
      if (endDate) params.append("endDate", new Date(endDate).toISOString());
      
      params.append("limit", limit.toString());
      params.append("skip", ((page - 1) * limit).toString());
      
      if (projectId) params.append("projectId", projectId);
      if (agentId) params.append("agentId", agentId);
      if (modelId) params.append("modelId", modelId);
      if (userId) params.append("userId", userId);
      if (organizationId) params.append("organizationId", organizationId);
      
      const response = await fetch(`/api/metrics/detailed?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch detailed metrics");
      }
      
      const data = await response.json();
      setMetrics(data);
      
      // Calculate total pages (in a real implementation, this would come from the API)
      // For now, we'll just assume there are more pages if we got a full page of results
      setTotalPages(data.length < limit ? page : page + 1);
    } catch (error) {
      console.error("Error fetching detailed metrics:", error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Fetch metrics on initial load and when filters change
  useEffect(() => {
    fetchMetrics();
  }, [page, limit, projectId, agentId, modelId, userId, organizationId]);
  
  // Apply filters
  const handleApplyFilters = () => {
    setPage(1); // Reset to first page
    fetchMetrics();
  };
  
  // Reset filters
  const handleResetFilters = () => {
    setMetricType("");
    setStartDate("");
    setEndDate("");
    setPage(1);
    fetchMetrics();
  };
  
  // Export to CSV
  const handleExportCSV = () => {
    // Convert metrics to CSV
    const headers = [
      "Timestamp",
      "Metric Type",
      "Tokens In",
      "Tokens Out",
      "Cache Writes",
      "Cache Reads",
      "Context Tokens",
      "Cost",
      "Duration",
      "Endpoint",
      "Status Code",
      "Project ID",
      "Agent ID",
      "Model ID",
      "Model Name",
    ];
    
    const rows = metrics.map((metric) => [
      metric.timestamp,
      metric.metricType,
      metric.tokensIn || "",
      metric.tokensOut || "",
      metric.cacheWrites || "",
      metric.cacheReads || "",
      metric.contextTokens || "",
      metric.cost || "",
      metric.duration || "",
      metric.endpoint || "",
      metric.statusCode || "",
      metric.dimensions.projectId || "",
      metric.dimensions.agentId || "",
      metric.dimensions.modelId || "",
      metric.dimensions.modelName || "",
    ]);
    
    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(","))
    ].join("\n");
    
    // Create a blob and download
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `usage_metrics_${new Date().toISOString()}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  // Format metric type for display
  const formatMetricType = (type: string) => {
    switch (type) {
      case "token_usage":
        return "Token Usage";
      case "api_call":
        return "API Call";
      case "task_execution":
        return "Task Execution";
      case "agent_activity":
        return "Agent Activity";
      case "workflow_execution":
        return "Workflow Execution";
      default:
        return type;
    }
  };
  
  // Loading state
  if (isLoading && metrics.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-[#7ebab5]" />
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      <Card className="bg-[#2d3748] border-[#7ebab5]/20">
        <CardHeader>
          <CardTitle className="text-[#7ebab5] flex items-center justify-between">
            <span>Detailed Usage Metrics</span>
            <Button
              variant="outline"
              size="sm"
              className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
              onClick={handleExportCSV}
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </CardTitle>
          <CardDescription className="text-[#f6f5f5]/70">
            Detailed view of all usage metrics
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="mb-6 p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
            <h3 className="text-sm font-medium text-[#7ebab5] mb-4 flex items-center">
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#f6f5f5]/70 mb-1">
                  Metric Type
                </label>
                <Select value={metricType} onValueChange={setMetricType}>
                  <SelectTrigger className="w-full bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
                    <SelectItem value="">All Types</SelectItem>
                    <SelectItem value="token_usage">Token Usage</SelectItem>
                    <SelectItem value="api_call">API Call</SelectItem>
                    <SelectItem value="task_execution">Task Execution</SelectItem>
                    <SelectItem value="agent_activity">Agent Activity</SelectItem>
                    <SelectItem value="workflow_execution">Workflow Execution</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <label className="block text-xs font-medium text-[#f6f5f5]/70 mb-1">
                  Start Date
                </label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]"
                />
              </div>
              
              <div>
                <label className="block text-xs font-medium text-[#f6f5f5]/70 mb-1">
                  End Date
                </label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]"
                />
              </div>
              
              <div className="flex items-end space-x-2">
                <Button
                  variant="default"
                  size="sm"
                  className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]"
                  onClick={handleApplyFilters}
                >
                  Apply Filters
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={handleResetFilters}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Reset
                </Button>
              </div>
            </div>
          </div>
          
          {/* Results Table */}
          <div className="rounded-md border border-[#7ebab5]/20 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#1f2022] hover:bg-[#1f2022]">
                  <TableHead className="text-[#f6f5f5]">Timestamp</TableHead>
                  <TableHead className="text-[#f6f5f5]">Type</TableHead>
                  <TableHead className="text-[#f6f5f5]">Tokens</TableHead>
                  <TableHead className="text-[#f6f5f5]">Cost</TableHead>
                  <TableHead className="text-[#f6f5f5]">Duration</TableHead>
                  <TableHead className="text-[#f6f5f5]">Model</TableHead>
                  <TableHead className="text-[#f6f5f5]">Agent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-[#7ebab5] mx-auto" />
                    </TableCell>
                  </TableRow>
                ) : metrics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-[#f6f5f5]/70">
                      No metrics found for the selected filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  metrics.map((metric) => (
                    <TableRow key={metric._id} className="hover:bg-[#1f2022]/50">
                      <TableCell className="text-[#f6f5f5]">
                        {formatDate(new Date(metric.timestamp))}
                      </TableCell>
                      <TableCell className="text-[#f6f5f5]">
                        {formatMetricType(metric.metricType)}
                      </TableCell>
                      <TableCell className="text-[#f6f5f5]">
                        {metric.tokensIn !== undefined && metric.tokensOut !== undefined ? (
                          <span>
                            {formatNumber(metric.tokensIn)} in / {formatNumber(metric.tokensOut)} out
                          </span>
                        ) : (
                          <span>-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-[#f6f5f5]">
                        {metric.cost !== undefined ? formatCurrency(metric.cost) : "-"}
                      </TableCell>
                      <TableCell className="text-[#f6f5f5]">
                        {metric.duration !== undefined ? formatDuration(metric.duration) : "-"}
                      </TableCell>
                      <TableCell className="text-[#f6f5f5]">
                        {metric.dimensions.modelName || metric.dimensions.modelId || "-"}
                      </TableCell>
                      <TableCell className="text-[#f6f5f5]">
                        {metric.dimensions.agentId || "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          
          {/* Pagination - Commented out */}
          {/* <div className="mt-4">
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setPage(Math.max(1, page - 1))}
                    className={`text-[#f6f5f5] ${page === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:text-[#7ebab5]'}`}
                    aria-disabled={page === 1}
                  />
                </PaginationItem>
                
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  // Show pages around current page
                  let pageNum = page;
                  if (page > 2 && totalPages > 5) {
                    pageNum = Math.min(totalPages - 2, page);
                    if (i === 0) return 1;
                    if (i === 1 && pageNum > 3) return "...";
                    if (i === 4) return totalPages;
                    if (i === 3 && pageNum < totalPages - 2) return "...";
                    return pageNum + i - 2;
                  }
                  return i + 1;
                }).map((pageNum, i) => (
                  <PaginationItem key={i}>
                    {pageNum === "..." ? (
                      <span className="px-4 py-2 text-[#f6f5f5]/70">...</span>
                    ) : (
                      <PaginationLink
                        onClick={() => typeof pageNum === 'number' && setPage(pageNum)}
                        isActive={page === pageNum}
                        className={`${page === pageNum ? 'bg-[#7ebab5]/20 text-[#7ebab5]' : 'text-[#f6f5f5] hover:text-[#7ebab5]'}`}
                      >
                        {pageNum}
                      </PaginationLink>
                    )}
                  </PaginationItem>
                ))}
                
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    className={`text-[#f6f5f5] ${page === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:text-[#7ebab5]'}`}
                    aria-disabled={page === totalPages}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div> */}
        </CardContent>
      </Card>
    </div>
  );
};

export default DetailedUsageMetrics;
