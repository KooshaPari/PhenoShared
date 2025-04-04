"use client";

import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, LineChart, PieChart, Activity } from "lucide-react";
import UsageMetricsOverview from "@/components/metrics/UsageMetricsOverview";
import CostProjector from "@/components/metrics/CostProjector";
import DetailedUsageMetrics from "@/components/metrics/DetailedUsageMetrics";

export default function MetricsPage() {
  const [projectFilter, setProjectFilter] = useState<string>("");
  const [agentFilter, setAgentFilter] = useState<string>("");
  const [modelFilter, setModelFilter] = useState<string>("");
  
  // Mock data for filters
  const projects = [
    { id: "project-1", name: "Website Redesign" },
    { id: "project-2", name: "API Integration" },
    { id: "project-3", name: "Data Analysis" },
  ];
  
  const agents = [
    { id: "agent-1", name: "Claude 3.5 Sonnet" },
    { id: "agent-2", name: "GPT-4o" },
    { id: "agent-3", name: "Gemini 1.5 Pro" },
  ];
  
  const models = [
    { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet" },
    { id: "gpt-4o", name: "GPT-4o" },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro" },
  ];
  
  return (
    <div className="container mx-auto p-4 bg-[#1f2022] text-[#f6f5f5]">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-[#7ebab5]">Usage Metrics & Analytics</h1>
        <p className="text-[#f6f5f5]/70">
          Track and analyze API usage, costs, and performance metrics
        </p>
      </header>
      
      {/* Filters */}
      <Card className="bg-[#2d3748] border-[#7ebab5]/20 mb-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-[#7ebab5] text-lg">Filters</CardTitle>
          <CardDescription className="text-[#f6f5f5]/70">
            Filter metrics by project, agent, or model
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">
                Project
              </label>
              <Select value={projectFilter} onValueChange={setProjectFilter}>
                <SelectTrigger className="w-full bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectValue placeholder="All Projects" />
                </SelectTrigger>
                <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectItem value="">All Projects</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">
                Agent
              </label>
              <Select value={agentFilter} onValueChange={setAgentFilter}>
                <SelectTrigger className="w-full bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectValue placeholder="All Agents" />
                </SelectTrigger>
                <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectItem value="">All Agents</SelectItem>
                  {agents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-[#f6f5f5]/70 mb-1">
                Model
              </label>
              <Select value={modelFilter} onValueChange={setModelFilter}>
                <SelectTrigger className="w-full bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectValue placeholder="All Models" />
                </SelectTrigger>
                <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectItem value="">All Models</SelectItem>
                  {models.map((model) => (
                    <SelectItem key={model.id} value={model.id}>
                      {model.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Tabs */}
      <Tabs defaultValue="overview" className="mb-6">
        <TabsList className="bg-[#2d3748]/80 border-[#7ebab5]/20 w-full justify-start mb-6">
          <TabsTrigger
            value="overview"
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <BarChart size={16} className="mr-1" />
            Overview
          </TabsTrigger>
          <TabsTrigger
            value="detailed"
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <LineChart size={16} className="mr-1" />
            Detailed Metrics
          </TabsTrigger>
          <TabsTrigger
            value="projector"
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <PieChart size={16} className="mr-1" />
            Cost Projector
          </TabsTrigger>
          <TabsTrigger
            value="recommendations"
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <Activity size={16} className="mr-1" />
            Recommendations
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview" className="mt-0">
          <UsageMetricsOverview
            projectId={projectFilter || undefined}
            agentId={agentFilter || undefined}
            modelId={modelFilter || undefined}
          />
        </TabsContent>
        
        <TabsContent value="detailed" className="mt-0">
          <DetailedUsageMetrics
            projectId={projectFilter || undefined}
            agentId={agentFilter || undefined}
            modelId={modelFilter || undefined}
          />
        </TabsContent>
        
        <TabsContent value="projector" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CostProjector initialModelId={modelFilter || undefined} />
            
            <Card className="bg-[#2d3748] border-[#7ebab5]/20">
              <CardHeader>
                <CardTitle className="text-[#7ebab5]">Cost Optimization Tips</CardTitle>
                <CardDescription className="text-[#f6f5f5]/70">
                  Strategies to reduce API costs
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Use Prompt Caching</h3>
                  <p className="text-[#f6f5f5]/70 text-sm">
                    Enable prompt caching to reduce token costs for repeated or similar requests.
                    Cache reads are significantly cheaper than full token processing.
                  </p>
                </div>
                
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Optimize Prompt Length</h3>
                  <p className="text-[#f6f5f5]/70 text-sm">
                    Keep prompts concise and focused. Remove unnecessary context and examples
                    when not needed for the specific task.
                  </p>
                </div>
                
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Use Appropriate Models</h3>
                  <p className="text-[#f6f5f5]/70 text-sm">
                    Match model capabilities to task requirements. Use smaller, more efficient
                    models for simpler tasks and reserve advanced models for complex work.
                  </p>
                </div>
                
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Implement Rate Limiting</h3>
                  <p className="text-[#f6f5f5]/70 text-sm">
                    Set appropriate rate limits to prevent accidental API overuse and
                    establish usage budgets for different projects or teams.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="recommendations" className="mt-0">
          <Card className="bg-[#2d3748] border-[#7ebab5]/20">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">Usage Recommendations</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                AI-generated recommendations based on your usage patterns
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Model Selection Optimization</h3>
                  <p className="text-[#f6f5f5]/70 mb-4">
                    Based on your usage patterns, you could reduce costs by switching some tasks to more efficient models.
                  </p>
                  <div className="bg-[#2d3748] p-3 rounded-md border border-[#7ebab5]/10">
                    <p className="text-sm text-[#f6f5f5]">
                      <span className="font-medium">Recommendation:</span> Consider using Claude 3 Haiku instead of Claude 3.5 Sonnet for simple classification tasks.
                      This could reduce token costs by approximately 75% for these operations.
                    </p>
                  </div>
                </div>
                
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Prompt Optimization</h3>
                  <p className="text-[#f6f5f5]/70 mb-4">
                    Your prompts contain patterns that could be optimized to reduce token usage.
                  </p>
                  <div className="bg-[#2d3748] p-3 rounded-md border border-[#7ebab5]/10">
                    <p className="text-sm text-[#f6f5f5]">
                      <span className="font-medium">Recommendation:</span> Reduce redundant examples in prompts for the "Data Analysis" project.
                      We detected similar examples being repeated, which increases token usage unnecessarily.
                    </p>
                  </div>
                </div>
                
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Cache Utilization</h3>
                  <p className="text-[#f6f5f5]/70 mb-4">
                    Your cache hit rate could be improved to reduce costs.
                  </p>
                  <div className="bg-[#2d3748] p-3 rounded-md border border-[#7ebab5]/10">
                    <p className="text-sm text-[#f6f5f5]">
                      <span className="font-medium">Recommendation:</span> Enable prompt caching for repetitive tasks in the "API Integration" project.
                      We detected similar prompts being sent without utilizing the cache, which could reduce costs by up to 30%.
                    </p>
                  </div>
                </div>
                
                <div className="p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
                  <h3 className="text-[#7ebab5] font-medium mb-2">Usage Pattern Analysis</h3>
                  <p className="text-[#f6f5f5]/70 mb-4">
                    We've detected potential inefficiencies in your API usage patterns.
                  </p>
                  <div className="bg-[#2d3748] p-3 rounded-md border border-[#7ebab5]/10">
                    <p className="text-sm text-[#f6f5f5]">
                      <span className="font-medium">Recommendation:</span> Consider batching similar requests in the "Website Redesign" project.
                      We noticed multiple small requests that could be combined, reducing overhead and potentially improving response quality.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
