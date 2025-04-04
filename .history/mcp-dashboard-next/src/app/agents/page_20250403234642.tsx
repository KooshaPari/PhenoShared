"use client";

import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Search, Plus, Filter, RefreshCw, 
  MoreHorizontal, Play, Pause, Trash2 
} from "lucide-react";
import AppLayout from "@/components/AppLayout";
import EnhancedAgentNetworkGraph from "@/components/EnhancedAgentNetworkGraph";

// Mock data for development
const mockAgents = [
  { 
    id: "agent-1", 
    name: "Research Agent", 
    type: "gpt", 
    status: "online", 
    current_task: "Analyzing data", 
    last_heartbeat: new Date().toISOString(),
    description: "Specialized in data research and analysis",
    capabilities: ["web_search", "data_analysis", "report_generation"],
    created_at: new Date(Date.now() - 604800000).toISOString(),
    metadata: {
      model: "gpt-4",
      temperature: 0.7,
      max_tokens: 4000
    }
  },
  { 
    id: "agent-2", 
    name: "Writing Agent", 
    type: "claude", 
    status: "online", 
    current_task: "Drafting report", 
    last_heartbeat: new Date().toISOString(),
    description: "Expert in content creation and writing",
    capabilities: ["content_writing", "editing", "summarization"],
    created_at: new Date(Date.now() - 432000000).toISOString(),
    metadata: {
      model: "claude-2",
      temperature: 0.8,
      max_tokens: 8000
    }
  },
  { 
    id: "agent-3", 
    name: "Review Agent", 
    type: "gemini", 
    status: "offline", 
    current_task: null, 
    last_heartbeat: new Date(Date.now() - 3600000).toISOString(),
    description: "Specialized in content review and quality assurance",
    capabilities: ["content_review", "fact_checking", "grammar_correction"],
    created_at: new Date(Date.now() - 518400000).toISOString(),
    metadata: {
      model: "gemini-pro",
      temperature: 0.3,
      max_tokens: 4000
    }
  },
  { 
    id: "agent-4", 
    name: "Manager Agent", 
    type: "manager", 
    status: "online", 
    current_task: "Coordinating tasks", 
    last_heartbeat: new Date().toISOString(),
    description: "Orchestrates and manages other agents",
    capabilities: ["task_assignment", "progress_monitoring", "resource_allocation"],
    created_at: new Date(Date.now() - 691200000).toISOString(),
    metadata: {
      model: "gpt-4",
      temperature: 0.5,
      max_tokens: 4000
    }
  },
];

const mockConnections = [
  { source: "agent-1", target: "agent-2", strength: 0.8, lastActive: Date.now() - 300000 },
  { source: "agent-2", target: "agent-3", strength: 0.5, lastActive: Date.now() - 3600000 },
  { source: "agent-4", target: "agent-1", strength: 0.7, lastActive: Date.now() - 600000 },
  { source: "agent-4", target: "agent-2", strength: 0.6, lastActive: Date.now() - 1200000 },
  { source: "agent-4", target: "agent-3", strength: 0.4, lastActive: Date.now() - 7200000 },
];

export default function AgentsPage() {
  const [agents, setAgents] = useState(mockAgents);
  const [connections, setConnections] = useState(mockConnections);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid" | "network">("list");
  
  // Filter agents based on search query
  const filteredAgents = agents.filter(agent => 
    agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    agent.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
    agent.description.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  // Handle agent selection
  const handleAgentSelect = (agentId: string | null) => {
    setSelectedAgent(agentId);
  };
  
  // Get agent type badge color
  const getAgentTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case "gpt":
        return "bg-blue-500/10 text-blue-500 border-blue-500/30";
      case "claude":
        return "bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30";
      case "gemini":
        return "bg-purple-500/10 text-purple-500 border-purple-500/30";
      case "manager":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    }
  };
  
  // Render agent details
  const renderAgentDetails = () => {
    if (!selectedAgent) return null;
    
    const agent = agents.find(a => a.id === selectedAgent);
    if (!agent) return null;
    
    return (
      <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 mt-6">
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="text-[#7ebab5]">{agent.name}</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70 mt-1">
                {agent.description}
              </CardDescription>
            </div>
            <div className="flex space-x-2">
              <Badge variant="outline" className={getAgentTypeColor(agent.type)}>
                {agent.type}
              </Badge>
              <Badge variant="outline" className={agent.status === "online" ? "bg-green-500/10 text-green-500 border-green-500/30" : "bg-gray-500/10 text-gray-500 border-gray-500/30"}>
                {agent.status}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-[#7ebab5] mb-2">Agent Information</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#f6f5f5]/70">ID:</span>
                  <span className="text-[#f6f5f5]">{agent.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#f6f5f5]/70">Current Task:</span>
                  <span className="text-[#f6f5f5]">{agent.current_task || "Idle"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#f6f5f5]/70">Created:</span>
                  <span className="text-[#f6f5f5]">{new Date(agent.created_at).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#f6f5f5]/70">Last Heartbeat:</span>
                  <span className="text-[#f6f5f5]">{new Date(agent.last_heartbeat).toLocaleString()}</span>
                </div>
              </div>
              
              <h3 className="text-sm font-medium text-[#7ebab5] mt-4 mb-2">Capabilities</h3>
              <div className="flex flex-wrap gap-2">
                {agent.capabilities.map(capability => (
                  <Badge key={capability} variant="outline" className="bg-[#1f2022]/50 text-[#f6f5f5] border-[#7ebab5]/20">
                    {capability.replace('_', ' ')}
                  </Badge>
                ))}
              </div>
            </div>
            
            <div>
              <h3 className="text-sm font-medium text-[#7ebab5] mb-2">Configuration</h3>
              <div className="bg-[#1f2022] rounded-md p-3 font-mono text-xs overflow-auto max-h-[200px]">
                <pre className="text-[#f6f5f5]">
                  {JSON.stringify(agent.metadata, null, 2)}
                </pre>
              </div>
              
              <div className="mt-4 flex space-x-2">
                <Button variant="outline" size="sm" className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10">
                  <Play size={16} className="mr-1" />
                  Start
                </Button>
                <Button variant="outline" size="sm" className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10">
                  <Pause size={16} className="mr-1" />
                  Pause
                </Button>
                <Button variant="outline" size="sm" className="border-red-500/20 text-red-500 hover:bg-red-500/10">
                  <Trash2 size={16} className="mr-1" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };
  
  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-[#7ebab5]">Agents</h1>
        <div className="flex space-x-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-[#f6f5f5]/50" size={16} />
            <Input
              placeholder="Search agents..."
              className="pl-8 bg-[#2d3748]/80 border-[#7ebab5]/20 text-[#f6f5f5] w-64"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button variant="outline" className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10">
            <Filter size={16} className="mr-1" />
            Filter
          </Button>
          <Button variant="outline" className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10">
            <RefreshCw size={16} className="mr-1" />
            Refresh
          </Button>
          <Button className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]">
            <Plus size={16} className="mr-1" />
            New Agent
          </Button>
        </div>
      </div>
      
      <Tabs defaultValue="list" onValueChange={(value) => setViewMode(value as any)}>
        <div className="flex justify-between items-center mb-4">
          <TabsList className="bg-[#2d3748]/80 border-[#7ebab5]/20">
            <TabsTrigger value="list" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
              List View
            </TabsTrigger>
            <TabsTrigger value="grid" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
              Grid View
            </TabsTrigger>
            <TabsTrigger value="network" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
              Network View
            </TabsTrigger>
          </TabsList>
          
          <div className="text-sm text-[#f6f5f5]/70">
            Showing {filteredAgents.length} of {agents.length} agents
          </div>
        </div>
        
        <TabsContent value="list" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#7ebab5]/20">
                      <th className="text-left p-4 text-[#f6f5f5]">Name</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Type</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Status</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Description</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Current Task</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Last Seen</th>
                      <th className="text-right p-4 text-[#f6f5f5]">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAgents.map((agent) => (
                      <tr 
                        key={agent.id} 
                        className={`border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30 cursor-pointer ${selectedAgent === agent.id ? 'bg-[#7ebab5]/5' : ''}`}
                        onClick={() => handleAgentSelect(agent.id)}
                      >
                        <td className="p-4 font-medium text-[#7ebab5]">{agent.name}</td>
                        <td className="p-4">
                          <Badge variant="outline" className={getAgentTypeColor(agent.type)}>
                            {agent.type}
                          </Badge>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center">
                            <span
                              className={`inline-block w-2 h-2 rounded-full mr-2 ${
                                agent.status === "online"
                                  ? "bg-green-500"
                                  : "bg-gray-400"
                              }`}
                            ></span>
                            {agent.status}
                          </div>
                        </td>
                        <td className="p-4 max-w-[200px] truncate">{agent.description}</td>
                        <td className="p-4">{agent.current_task || "Idle"}</td>
                        <td className="p-4">
                          {agent.last_heartbeat
                            ? new Date(agent.last_heartbeat).toLocaleString()
                            : "Never"}
                        </td>
                        <td className="p-4 text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                            <MoreHorizontal size={16} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="grid" className="mt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredAgents.map((agent) => (
              <Card 
                key={agent.id} 
                className={`bg-[#2d3748]/80 backdrop-blur-md border hover:border-[#7ebab5]/50 cursor-pointer transition-all ${
                  selectedAgent === agent.id 
                    ? 'border-[#7ebab5] shadow-[0_0_10px_rgba(126,186,181,0.3)]' 
                    : 'border-[#7ebab5]/20'
                }`}
                onClick={() => handleAgentSelect(agent.id)}
              >
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-[#7ebab5]">{agent.name}</CardTitle>
                    <Badge variant="outline" className={getAgentTypeColor(agent.type)}>
                      {agent.type}
                    </Badge>
                  </div>
                  <CardDescription className="text-[#f6f5f5]/70">
                    {agent.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center">
                      <span
                        className={`inline-block w-2 h-2 rounded-full mr-2 ${
                          agent.status === "online"
                            ? "bg-green-500"
                            : "bg-gray-400"
                        }`}
                      ></span>
                      <span className="text-sm text-[#f6f5f5]">{agent.status}</span>
                    </div>
                    <div className="text-sm text-[#f6f5f5]/70">
                      {agent.current_task ? (
                        <span>Working on: <span className="text-[#f6f5f5]">{agent.current_task}</span></span>
                      ) : (
                        <span>Currently idle</span>
                      )}
                    </div>
                    <div className="text-xs text-[#f6f5f5]/50">
                      Last seen: {new Date(agent.last_heartbeat).toLocaleString()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
        
        <TabsContent value="network" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 overflow-hidden">
            <CardContent className="p-0">
              <EnhancedAgentNetworkGraph
                agents={filteredAgents}
                connections={connections}
                height="600px"
                showControls={true}
                showGizmo={true}
                onAgentSelect={handleAgentSelect}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      {renderAgentDetails()}
    </AppLayout>
  );
}
