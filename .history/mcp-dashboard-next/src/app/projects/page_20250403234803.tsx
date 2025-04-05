"use client";

import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Search, Plus, Filter, RefreshCw, 
  Calendar, Clock, Users, MoreHorizontal 
} from "lucide-react";
import AppLayout from "@/components/AppLayout";
import ProjectDiagram from "@/components/ProjectDiagram";

// Mock data for development
const mockProjects = [
  {
    id: "project-1",
    name: "Market Research Report",
    description: "Comprehensive analysis of market trends and competitor landscape",
    status: "active",
    startDate: new Date(Date.now() - 604800000).toISOString(),
    endDate: new Date(Date.now() + 604800000).toISOString(),
    team: ["agent-1", "agent-2", "agent-4"],
    progress: 65,
    tasks: [
      {
        id: "task-1",
        name: "Data Collection",
        description: "Gather market data from various sources",
        status: "completed",
        assignedAgents: ["agent-1"],
        dependencies: [],
        duration: 24,
        startDate: new Date(Date.now() - 604800000).toISOString(),
        endDate: new Date(Date.now() - 432000000).toISOString(),
        progress: 100
      },
      {
        id: "task-2",
        name: "Data Analysis",
        description: "Analyze collected data and identify trends",
        status: "completed",
        assignedAgents: ["agent-1"],
        dependencies: ["task-1"],
        duration: 36,
        startDate: new Date(Date.now() - 432000000).toISOString(),
        endDate: new Date(Date.now() - 259200000).toISOString(),
        progress: 100
      },
      {
        id: "task-3",
        name: "Report Writing",
        description: "Draft comprehensive report based on analysis",
        status: "in_progress",
        assignedAgents: ["agent-2"],
        dependencies: ["task-2"],
        duration: 48,
        startDate: new Date(Date.now() - 259200000).toISOString(),
        endDate: new Date(Date.now() + 172800000).toISOString(),
        progress: 60
      },
      {
        id: "task-4",
        name: "Review",
        description: "Review and refine the report",
        status: "not_started",
        assignedAgents: ["agent-3"],
        dependencies: ["task-3"],
        duration: 24,
        startDate: new Date(Date.now() + 172800000).toISOString(),
        endDate: new Date(Date.now() + 345600000).toISOString(),
        progress: 0
      },
      {
        id: "task-5",
        name: "Finalization",
        description: "Finalize and deliver the report",
        status: "not_started",
        assignedAgents: ["agent-2", "agent-4"],
        dependencies: ["task-4"],
        duration: 12,
        startDate: new Date(Date.now() + 345600000).toISOString(),
        endDate: new Date(Date.now() + 432000000).toISOString(),
        progress: 0
      }
    ]
  },
  {
    id: "project-2",
    name: "Content Creation",
    description: "Generate blog posts and social media content for Q3 marketing campaign",
    status: "active",
    startDate: new Date(Date.now() - 432000000).toISOString(),
    endDate: new Date(Date.now() + 432000000).toISOString(),
    team: ["agent-2", "agent-3"],
    progress: 40,
    tasks: [
      {
        id: "task-1",
        name: "Topic Research",
        description: "Research trending topics in the industry",
        status: "completed",
        assignedAgents: ["agent-2"],
        dependencies: [],
        duration: 16,
        startDate: new Date(Date.now() - 432000000).toISOString(),
        endDate: new Date(Date.now() - 345600000).toISOString(),
        progress: 100
      },
      {
        id: "task-2",
        name: "Outline Creation",
        description: "Create outlines for blog posts and social content",
        status: "completed",
        assignedAgents: ["agent-2"],
        dependencies: ["task-1"],
        duration: 24,
        startDate: new Date(Date.now() - 345600000).toISOString(),
        endDate: new Date(Date.now() - 172800000).toISOString(),
        progress: 100
      },
      {
        id: "task-3",
        name: "Draft Writing",
        description: "Write first drafts of all content pieces",
        status: "in_progress",
        assignedAgents: ["agent-2"],
        dependencies: ["task-2"],
        duration: 48,
        startDate: new Date(Date.now() - 172800000).toISOString(),
        endDate: new Date(Date.now() + 172800000).toISOString(),
        progress: 45
      },
      {
        id: "task-4",
        name: "Editing",
        description: "Review and edit all content",
        status: "not_started",
        assignedAgents: ["agent-3"],
        dependencies: ["task-3"],
        duration: 36,
        startDate: new Date(Date.now() + 172800000).toISOString(),
        endDate: new Date(Date.now() + 345600000).toISOString(),
        progress: 0
      },
      {
        id: "task-5",
        name: "Publishing",
        description: "Format and publish content across platforms",
        status: "not_started",
        assignedAgents: ["agent-2", "agent-3"],
        dependencies: ["task-4"],
        duration: 12,
        startDate: new Date(Date.now() + 345600000).toISOString(),
        endDate: new Date(Date.now() + 432000000).toISOString(),
        progress: 0
      }
    ]
  },
  {
    id: "project-3",
    name: "Competitive Analysis",
    description: "In-depth analysis of top 5 competitors in the market",
    status: "draft",
    startDate: new Date(Date.now() + 86400000).toISOString(),
    endDate: new Date(Date.now() + 1209600000).toISOString(),
    team: ["agent-1", "agent-4"],
    progress: 0,
    tasks: [
      {
        id: "task-1",
        name: "Competitor Identification",
        description: "Identify and prioritize top competitors",
        status: "not_started",
        assignedAgents: ["agent-1"],
        dependencies: [],
        duration: 16,
        startDate: new Date(Date.now() + 86400000).toISOString(),
        endDate: new Date(Date.now() + 259200000).toISOString(),
        progress: 0
      },
      {
        id: "task-2",
        name: "Data Collection",
        description: "Gather data on competitors' products, pricing, and strategies",
        status: "not_started",
        assignedAgents: ["agent-1"],
        dependencies: ["task-1"],
        duration: 48,
        startDate: new Date(Date.now() + 259200000).toISOString(),
        endDate: new Date(Date.now() + 604800000).toISOString(),
        progress: 0
      },
      {
        id: "task-3",
        name: "SWOT Analysis",
        description: "Perform SWOT analysis for each competitor",
        status: "not_started",
        assignedAgents: ["agent-1", "agent-4"],
        dependencies: ["task-2"],
        duration: 36,
        startDate: new Date(Date.now() + 604800000).toISOString(),
        endDate: new Date(Date.now() + 950400000).toISOString(),
        progress: 0
      },
      {
        id: "task-4",
        name: "Report Generation",
        description: "Create comprehensive competitive analysis report",
        status: "not_started",
        assignedAgents: ["agent-4"],
        dependencies: ["task-3"],
        duration: 24,
        startDate: new Date(Date.now() + 950400000).toISOString(),
        endDate: new Date(Date.now() + 1209600000).toISOString(),
        progress: 0
      }
    ]
  }
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState(mockProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid" | "calendar">("list");
  
  // Filter projects based on search query
  const filteredProjects = projects.filter(project => 
    project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    project.description.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  // Handle project selection
  const handleProjectSelect = (projectId: string) => {
    setSelectedProject(projectId === selectedProject ? null : projectId);
  };
  
  // Get status badge color
  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-500/10 text-green-500 border-green-500/30";
      case "completed":
        return "bg-blue-500/10 text-blue-500 border-blue-500/30";
      case "draft":
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      case "on_hold":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    }
  };
  
  // Calculate project duration in days
  const getProjectDuration = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };
  
  // Render project details
  const renderProjectDetails = () => {
    if (!selectedProject) return null;
    
    const project = projects.find(p => p.id === selectedProject);
    if (!project) return null;
    
    return <ProjectDiagram project={project} />;
  };
  
  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-[#7ebab5]">Projects</h1>
        <div className="flex space-x-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-[#f6f5f5]/50" size={16} />
            <Input
              placeholder="Search projects..."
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
            New Project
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
            <TabsTrigger value="calendar" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
              Calendar View
            </TabsTrigger>
          </TabsList>
          
          <div className="text-sm text-[#f6f5f5]/70">
            Showing {filteredProjects.length} of {projects.length} projects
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
                      <th className="text-left p-4 text-[#f6f5f5]">Timeline</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Team Size</th>
                      <th className="text-left p-4 text-[#f6f5f5]">Progress</th>
                      <th className="text-right p-4 text-[#f6f5f5]">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProjects.map((project) => (
                      <tr 
                        key={project.id} 
                        className={`border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/30 cursor-pointer ${selectedProject === project.id ? 'bg-[#7ebab5]/5' : ''}`}
                        onClick={() => handleProjectSelect(project.id)}
                      >
                        <td className="p-4 font-medium text-[#7ebab5]">{project.name}</td>
                        <td className="p-4">
                          <Badge variant="outline" className={getStatusColor(project.status)}>
                            {project.status}
                          </Badge>
                        </td>
                        <td className="p-4 max-w-[200px] truncate">{project.description}</td>
                        <td className="p-4">
                          <div className="flex items-center text-xs">
                            <Calendar size={14} className="mr-1 text-[#f6f5f5]/70" />
                            <span>
                              {new Date(project.startDate).toLocaleDateString()} - {new Date(project.endDate).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="text-xs text-[#f6f5f5]/50 mt-1">
                            {getProjectDuration(project.startDate, project.endDate)} days
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center">
                            <Users size={14} className="mr-1 text-[#f6f5f5]/70" />
                            <span>{project.team.length}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="w-full bg-[#1f2022] rounded-full h-2 mb-1">
                            <div 
                              className="bg-[#7ebab5] h-2 rounded-full"
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                          <div className="text-xs text-[#f6f5f5]/70">
                            {project.progress}% complete
                          </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((project) => (
              <Card 
                key={project.id} 
                className={`bg-[#2d3748]/80 backdrop-blur-md border hover:border-[#7ebab5]/50 cursor-pointer transition-all ${
                  selectedProject === project.id 
                    ? 'border-[#7ebab5] shadow-[0_0_10px_rgba(126,186,181,0.3)]' 
                    : 'border-[#7ebab5]/20'
                }`}
                onClick={() => handleProjectSelect(project.id)}
              >
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-[#7ebab5]">{project.name}</CardTitle>
                    <Badge variant="outline" className={getStatusColor(project.status)}>
                      {project.status}
                    </Badge>
                  </div>
                  <CardDescription className="text-[#f6f5f5]/70">
                    {project.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between text-xs text-[#f6f5f5]/70">
                      <div className="flex items-center">
                        <Calendar size={12} className="mr-1" />
                        <span>{new Date(project.startDate).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center">
                        <Clock size={12} className="mr-1" />
                        <span>{getProjectDuration(project.startDate, project.endDate)} days</span>
                      </div>
                      <div className="flex items-center">
                        <Users size={12} className="mr-1" />
                        <span>{project.team.length}</span>
                      </div>
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#f6f5f5]/70">Progress</span>
                        <span className="text-[#f6f5f5]">{project.progress}%</span>
                      </div>
                      <div className="w-full bg-[#1f2022] rounded-full h-2">
                        <div 
                          className="bg-[#7ebab5] h-2 rounded-full"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>
                    
                    <div>
                      <div className="text-xs text-[#f6f5f5]/70 mb-1">Tasks</div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#f6f5f5]">
                          {project.tasks.filter(t => t.status === "completed").length} completed
                        </span>
                        <span className="text-[#f6f5f5]">
                          {project.tasks.filter(t => t.status === "in_progress").length} in progress
                        </span>
                        <span className="text-[#f6f5f5]">
                          {project.tasks.filter(t => t.status === "not_started" || t.status === "blocked").length} pending
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
        
        <TabsContent value="calendar" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardContent className="p-6">
              <div className="text-center text-[#f6f5f5]/70 py-20">
                Calendar view would be implemented here with a timeline of all projects
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      {renderProjectDetails()}
    </AppLayout>
  );
}
