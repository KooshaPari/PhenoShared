"use client";

import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Search, Plus, Filter, RefreshCw, 
  Play, Pause, RotateCcw, Edit, Trash2, MoreHorizontal 
} from "lucide-react";
import AppLayout from "@/components/AppLayout";
import WorkflowDiagram from "@/components/WorkflowDiagram";

// Mock data for development
const mockWorkflows = [
  {
    id: "workflow-1",
    name: "Content Generation Pipeline",
    description: "Automated workflow for researching, writing, and publishing content",
    status: "active",
    createdAt: new Date(Date.now() - 604800000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    createdBy: "admin",
    steps: [
      {
        id: "step-1",
        name: "Topic Research",
        description: "Research trending topics and keywords",
        status: "completed",
        agentId: "agent-1",
        agentType: "gpt",
        inputs: { keywords: ["AI", "machine learning", "automation"] },
        outputs: { topics: ["The future of AI in healthcare", "Automation trends in 2023"] },
        nextSteps: ["step-2"]
      },
      {
        id: "step-2",
        name: "Content Outline",
        description: "Create detailed outlines for each topic",
        status: "completed",
        agentId: "agent-2",
        agentType: "claude",
        inputs: { topics: ["The future of AI in healthcare", "Automation trends in 2023"] },
        outputs: { outlines: [{ title: "The future of AI in healthcare", sections: ["Current applications", "Emerging technologies", "Ethical considerations"] }] },
        nextSteps: ["step-3"]
      },
      {
        id: "step-3",
        name: "Draft Writing",
        description: "Write first draft based on outline",
        status: "running",
        agentId: "agent-2",
        agentType: "claude",
        inputs: { outlines: [{ title: "The future of AI in healthcare", sections: ["Current applications", "Emerging technologies", "Ethical considerations"] }] },
        outputs: {},
        nextSteps: ["step-4"]
      },
      {
        id: "step-4",
        name: "Review and Edit",
        description: "Review content for accuracy and quality",
        status: "pending",
        agentId: "agent-3",
        agentType: "gemini",
        inputs: {},
        outputs: {},
        nextSteps: ["step-5"]
      },
      {
        id: "step-5",
        name: "Publish",
        description: "Format and publish content to various platforms",
        status: "pending",
        agentId: "agent-4",
        agentType: "manager",
        inputs: {},
        outputs: {},
        nextSteps: []
      }
    ]
  },
  {
    id: "workflow-2",
    name: "Market Research Analysis",
    description: "Collect and analyze market data to identify trends and opportunities",
    status: "paused",
    createdAt: new Date(Date.now() - 1209600000).toISOString(),
    updatedAt: new Date(Date.now() - 172800000).toISOString(),
    createdBy: "admin",
    steps: [
      {
        id: "step-1",
        name: "Data Collection",
        description: "Gather market data from various sources",
        status: "completed",
        agentId: "agent-1",
        agentType: "gpt",
        inputs: { sources: ["industry reports", "competitor websites", "social media"] },
        outputs: { data: { marketSize: "$2.5B", growthRate: "12%", competitors: ["Company A", "Company B"] } },
        nextSteps: ["step-2"]
      },
      {
        id: "step-2",
        name: "Data Analysis",
        description: "Analyze collected data to identify patterns and insights",
        status: "paused",
        agentId: "agent-1",
        agentType: "gpt",
        inputs: { data: { marketSize: "$2.5B", growthRate: "12%", competitors: ["Company A", "Company B"] } },
        outputs: {},
        nextSteps: ["step-3", "step-4"]
      },
      {
        id: "step-3",
        name: "Competitor Analysis",
        description: "Detailed analysis of competitor strategies",
        status: "pending",
        agentId: "agent-3",
        agentType: "gemini",
        inputs: {},
        outputs: {},
        nextSteps: ["step-5"]
      },
      {
        id: "step-4",
        name: "Market Trends",
        description: "Identify key market trends and opportunities",
        status: "pending",
        agentId: "agent-2",
        agentType: "claude",
        inputs: {},
        outputs: {},
        nextSteps: ["step-5"]
      },
      {
        id: "step-5",
        name: "Report Generation",
        description: "Create comprehensive market analysis report",
        status: "pending",
        agentId: "agent-4",
        agentType: "manager",
        inputs: {},
        outputs: {},
        nextSteps: []
      }
    ]
  },
  {
    id: "workflow-3",
    name: "Customer Support Automation",
    description: "Automated workflow for handling customer inquiries and support tickets",
    status: "draft",
    createdAt: new Date(Date.now() - 259200000).toISOString(),
    updatedAt: new Date(Date.now() - 259200000).toISOString(),
    createdBy: "admin",
    steps: [
      {
        id: "step-1",
        name: "Ticket Classification",
        description: "Classify incoming support tickets by type and priority",
        status: "pending",
        agentId: "agent-1",
        agentType: "gpt",
        inputs: {},
        outputs: {},
        nextSteps: ["step-2"]
      },
      {
        id: "step-2",
        name: "Initial Response",
        description: "Generate initial response based on ticket type",
        status: "pending",
        agentId: "agent-2",
        agentType: "claude",
        inputs: {},
        outputs: {},
        nextSteps: ["step-3", "step-4"]
      },
      {
        id: "step-3",
        name: "Simple Issue Resolution",
        description: "Resolve simple issues automatically",
        status: "pending",
        agentId: "agent-2",
        agentType: "claude",
        inputs: {},
        outputs: {},
        nextSteps: ["step-5"]
      },
      {
        id: "step-4",
        name: "Complex Issue Escalation",
        description: "Escalate complex issues to human support",
        status: "pending",
        agentId: "agent-4",
        agentType: "manager",
        inputs: {},
        outputs: {},
        nextSteps: ["step-5"]
      },
      {
        id: "step-5",
        name: "Satisfaction Survey",
        description: "Send customer satisfaction survey after resolution",
        status: "pending",
        agentId: "agent-3",
        agentType: "gemini",
        inputs: {},
        outputs: {},
        nextSteps: []
      }
    ]
  }
];

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState(mockWorkflows);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  
  // Filter workflows based on search query
  const filteredWorkflows = workflows.filter(workflow => 
    workflow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    workflow.description.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  // Handle workflow selection
  const handleWorkflowSelect = (workflowId: string) => {
    setSelectedWorkflow(workflowId === selectedWorkflow ? null : workflowId);
  };
  
  // Handle workflow action
  const handleWorkflowAction = (workflowId: string, action: "start" | "pause" | "reset" | "edit" | "delete") => {
    console.log(`Action ${action} on workflow ${workflowId}`);
    
    // In a real application, this would call an API to perform the action
    if (action === "delete") {
      setWorkflows(workflows.filter(w => w.id !== workflowId));
      if (selectedWorkflow === workflowId) {
        setSelectedWorkflow(null);
      }
    } else if (action === "start") {
      setWorkflows(workflows.map(w => 
        w.id === workflowId ? { ...w, status: "active", updatedAt: new Date().toISOString() } : w
      ));
    } else if (action === "pause") {
      setWorkflows(workflows.map(w => 
        w.id === workflowId ? { ...w, status: "paused", updatedAt: new Date().toISOString() } : w
      ));
    } else if (action === "reset") {
      setWorkflows(workflows.map(w => {
        if (w.id === workflowId) {
          return {
            ...w,
            updatedAt: new Date().toISOString(),
            steps: w.steps.map(step => ({
              ...step,
              status: "pending",
              outputs: {}
            }))
          };
        }
        return w;
      }));
    }
  };
  
  // Get status badge color
  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-500/10 text-green-500 border-green-500/30";
      case "completed":
        return "bg-blue-500/10 text-blue-500 border-blue-500/30";
      case "paused":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
      case "failed":
        return "bg-red-500/10 text-red-500 border-red-500/30";
      case "draft":
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    }
  };
  
  // Get status icon
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
        return <Play size={14} className="mr-1" />;
      case "paused":
        return <Pause size={14} className="mr-1" />;
      case "completed":
        return null;
      case "failed":
        return null;
      case "draft":
        return <Edit size={14} className="mr-1" />;
      default:
        return null;
    }
  };
  
  // Calculate workflow progress
  const calculateProgress = (steps: any[]) => {
    if (steps.length === 0) return 0;
    
    const completedSteps = steps.filter(step => step.status === "completed").length;
    return Math.round((completedSteps / steps.length) * 100);
  };
  
  // Render workflow details
  const renderWorkflowDetails = () => {
    if (!selectedWorkflow) return null;
    
    const workflow = workflows.find(w => w.id === selectedWorkflow);
    if (!workflow) return null;
    
    return (
      <WorkflowDiagram 
        workflow={workflow} 
        isEditable={true}
        onWorkflowAction={(action) => handleWorkflowAction(workflow.id, action)}
      />
    );
  };
  
  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-[#7ebab5]">Workflows</h1>
        <div className="flex space-x-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-[#f6f5f5]/50" size={16} />
            <Input
              placeholder="Search workflows..."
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
            New Workflow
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
          </TabsList>
          
          <div className="text-sm text-[#f6f5f5]/70">
            Showing {filteredWorkflows.length} of {workflows.length} workflows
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
                      <th className="text-left p-4 text-[#f6f5f5]">Status</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Description</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Steps</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Progress</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Last Updated</th>
                      <th className="text-right p-4 text-[#f6f5f5]">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkflows.map((workflow) => {
                      const progress = calculateProgress(workflow.steps);
                      
                      return (
                        <tr 
                          key={workflow.id} 
                          className={`border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30 cursor-pointer ${selectedWorkflow === workflow.id ? 'bg-[#7ebab5]/5' : ''}`}
                          onClick={() => handleWorkflowSelect(workflow.id)}
                        >
                          <td className="p-4 font-medium text-[#7ebab5]">{workflow.name}</td>
                          <td className="p-4">
                            <Badge variant="outline" className={getStatusColor(workflow.status)}>
                              <div className="flex items-center">
                                {getStatusIcon(workflow.status)}
                                <span>{workflow.status}</span>
                              </div>
                            </Badge>
                          </td>
                          <td className="p-4 max-w-[200px] truncate">{workflow.description}</td>
                          <td className="p-4">{workflow.steps.length}</td>
                          <td className="p-4">
                            <div className="w-full bg-[#1f2022] rounded-full h-2 mb-1">
                              <div 
                                className="bg-[#7ebab5] h-2 rounded-full"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <div className="text-xs text-[#f6f5f5]/70">
                              {progress}% complete
                            </div>
                          </td>
                          <td className="p-4 text-sm text-[#f6f5f5]/70">
                            {new Date(workflow.updatedAt).toLocaleString()}
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex justify-end space-x-1">
                              {workflow.status === "active" ? (
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleWorkflowAction(workflow.id, "pause");
                                  }}
                                >
                                  <Pause size={16} />
                                </Button>
                              ) : workflow.status === "paused" || workflow.status === "draft" ? (
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleWorkflowAction(workflow.id, "start");
                                  }}
                                >
                                  <Play size={16} />
                                </Button>
                              ) : null}
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleWorkflowAction(workflow.id, "reset");
                                }}
                              >
                                <RotateCcw size={16} />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-[#f6f5f5]/70 hover:text-red-500"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleWorkflowAction(workflow.id, "delete");
                                }}
                              >
                                <Trash2 size={16} />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="grid" className="mt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWorkflows.map((workflow) => {
              const progress = calculateProgress(workflow.steps);
              
              return (
                <Card 
                  key={workflow.id} 
                  className={`bg-[#2d3748]/80 backdrop-blur-md border hover:border-[#7ebab5]/50 cursor-pointer transition-all ${
                    selectedWorkflow === workflow.id 
                      ? 'border-[#7ebab5] shadow-[0_0_10px_rgba(126,186,181,0.3)]' 
                      : 'border-[#7ebab5]/20'
                  }`}
                  onClick={() => handleWorkflowSelect(workflow.id)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <CardTitle className="text-[#7ebab5]">{workflow.name}</CardTitle>
                      <Badge variant="outline" className={getStatusColor(workflow.status)}>
                        <div className="flex items-center">
                          {getStatusIcon(workflow.status)}
                          <span>{workflow.status}</span>
                        </div>
                      </Badge>
                    </div>
                    <CardDescription className="text-[#f6f5f5]/70">
                      {workflow.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between text-xs text-[#f6f5f5]/70">
                        <div>
                          <span className="font-medium">Steps:</span> {workflow.steps.length}
                        </div>
                        <div>
                          <span className="font-medium">Updated:</span> {new Date(workflow.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                      
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[#f6f5f5]/70">Progress</span>
                          <span className="text-[#f6f5f5]">{progress}%</span>
                        </div>
                        <div className="w-full bg-[#1f2022] rounded-full h-2">
                          <div 
                            className="bg-[#7ebab5] h-2 rounded-full"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                      
                      <div className="flex justify-between">
                        <div className="text-xs text-[#f6f5f5]/70">
                          <span className="font-medium">Created by:</span> {workflow.createdBy}
                        </div>
                        <div className="flex space-x-1">
                          {workflow.status === "active" ? (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleWorkflowAction(workflow.id, "pause");
                              }}
                            >
                              <Pause size={14} />
                            </Button>
                          ) : workflow.status === "paused" || workflow.status === "draft" ? (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleWorkflowAction(workflow.id, "start");
                              }}
                            >
                              <Play size={14} />
                            </Button>
                          ) : null}
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleWorkflowAction(workflow.id, "reset");
                            }}
                          >
                            <RotateCcw size={14} />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 text-[#f6f5f5]/70 hover:text-red-500"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleWorkflowAction(workflow.id, "delete");
                            }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
      
      {renderWorkflowDetails()}
    </AppLayout>
  );
}
