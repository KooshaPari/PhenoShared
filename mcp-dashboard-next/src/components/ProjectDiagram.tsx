"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Calendar, Clock, Users, GitBranch, Plus, Filter } from "lucide-react";
import { cn } from "@/lib/utils";

interface Task {
  id: string;
  name: string;
  description: string;
  status: "not_started" | "in_progress" | "completed" | "blocked";
  assignedAgents: string[];
  dependencies: string[];
  duration: number; // in hours
  startDate?: string;
  endDate?: string;
  progress: number; // 0-100
}

interface Project {
  id: string;
  name: string;
  description: string;
  tasks: Task[];
  startDate: string;
  endDate: string;
  team: string[];
}

interface ProjectDiagramProps {
  project: Project;
}

const ProjectDiagram: React.FC<ProjectDiagramProps> = ({ project }) => {
  const [viewMode, setViewMode] = useState<"gantt" | "pert" | "network">("gantt");
  
  // Calculate project timeline
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const projectDuration = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
  
  // Get status color
  const getStatusColor = (status: Task["status"]) => {
    switch (status) {
      case "not_started":
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      case "in_progress":
        return "bg-blue-500/10 text-blue-500 border-blue-500/30";
      case "completed":
        return "bg-green-500/10 text-green-500 border-green-500/30";
      case "blocked":
        return "bg-red-500/10 text-red-500 border-red-500/30";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    }
  };
  
  // Render Gantt Chart
  const renderGanttChart = () => {
    // Sort tasks by start date
    const sortedTasks = [...project.tasks].sort((a, b) => {
      if (!a.startDate) return 1;
      if (!b.startDate) return -1;
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
    
    return (
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[800px]">
          {/* Timeline header */}
          <div className="flex border-b border-[#7ebab5]/20 pb-2">
            <div className="w-1/4 font-medium text-[#7ebab5]">Task</div>
            <div className="w-3/4 flex">
              {Array.from({ length: projectDuration }).map((_, i) => {
                const date = new Date(projectStart);
                date.setDate(date.getDate() + i);
                const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                
                return (
                  <div 
                    key={i} 
                    className={cn(
                      "flex-1 text-center text-xs border-r border-[#7ebab5]/10 py-1",
                      isWeekend ? "bg-[#1f2022]/40" : ""
                    )}
                  >
                    {date.getDate()}
                  </div>
                );
              })}
            </div>
          </div>
          
          {/* Tasks */}
          {sortedTasks.map((task) => {
            if (!task.startDate) return null;
            
            const taskStart = new Date(task.startDate);
            const taskEnd = task.endDate ? new Date(task.endDate) : new Date(taskStart);
            taskEnd.setHours(taskEnd.getHours() + task.duration);
            
            const startOffset = Math.floor((taskStart.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
            const duration = Math.ceil((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24));
            
            return (
              <div key={task.id} className="flex border-b border-[#7ebab5]/10 hover:bg-[#1f2022]/20">
                <div className="w-1/4 p-2 flex items-center">
                  <div>
                    <div className="font-medium text-[#f6f5f5]">{task.name}</div>
                    <div className="text-xs text-[#f6f5f5]/70 mt-1">{task.description}</div>
                  </div>
                </div>
                <div className="w-3/4 flex relative">
                  {/* Task bar */}
                  <div 
                    className="absolute h-6 rounded-md top-1/2 -translate-y-1/2 flex items-center justify-between px-2"
                    style={{ 
                      left: `${(startOffset / projectDuration) * 100}%`, 
                      width: `${(duration / projectDuration) * 100}%`,
                      backgroundColor: task.status === 'completed' ? '#10b981' : 
                                      task.status === 'in_progress' ? '#3b82f6' : 
                                      task.status === 'blocked' ? '#ef4444' : '#6b7280',
                      opacity: 0.2
                    }}
                  >
                    <div 
                      className="absolute top-0 left-0 h-full rounded-md bg-current"
                      style={{ width: `${task.progress}%`, opacity: 0.5 }}
                    />
                  </div>
                  
                  {/* Task label */}
                  <div 
                    className="absolute text-xs font-medium text-[#f6f5f5] top-1/2 -translate-y-1/2 left-0 ml-2"
                    style={{ left: `${(startOffset / projectDuration) * 100}%` }}
                  >
                    {task.progress}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  
  // Render PERT Chart
  const renderPertChart = () => {
    return (
      <div className="mt-4 flex justify-center">
        <div className="bg-[#1f2022]/50 backdrop-blur-sm border border-[#7ebab5]/10 rounded-lg p-6 w-full overflow-auto">
          <div className="text-center text-[#7ebab5] mb-4">
            PERT Chart - Network Diagram
          </div>
          <div className="flex flex-wrap justify-center gap-4 min-w-[800px]">
            {project.tasks.map((task) => (
              <div 
                key={task.id}
                className="relative bg-[#2d3748]/80 backdrop-blur-md border border-[#7ebab5]/20 rounded-lg p-3 w-48"
              >
                <div className="text-sm font-medium text-[#7ebab5]">{task.name}</div>
                <div className="text-xs text-[#f6f5f5]/70 mt-1">{task.description}</div>
                <div className="mt-2 flex justify-between text-xs">
                  <div className="flex items-center">
                    <Clock size={12} className="mr-1 text-[#f6f5f5]/70" />
                    <span>{task.duration}h</span>
                  </div>
                  <Badge variant="outline" className={getStatusColor(task.status)}>
                    {task.status.replace('_', ' ')}
                  </Badge>
                </div>
                
                {/* Dependencies arrows will be drawn with SVG in a production implementation */}
                {task.dependencies.length > 0 && (
                  <div className="mt-2 text-xs text-[#f6f5f5]/70">
                    Depends on: {task.dependencies.join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="text-center text-xs text-[#f6f5f5]/50 mt-4">
            Note: In a production implementation, arrows would connect dependent tasks
          </div>
        </div>
      </div>
    );
  };
  
  // Render Network Diagram
  const renderNetworkDiagram = () => {
    return (
      <div className="mt-4">
        <div className="bg-[#1f2022]/50 backdrop-blur-sm border border-[#7ebab5]/10 rounded-lg p-6">
          <div className="text-center text-[#7ebab5] mb-4">
            Agent Collaboration Network
          </div>
          <div className="h-[400px] flex items-center justify-center">
            <div className="text-[#f6f5f5]/70">
              Interactive agent network visualization would be implemented here
            </div>
          </div>
        </div>
      </div>
    );
  };
  
  return (
    <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-[#7ebab5]">{project.name}</CardTitle>
            <p className="text-[#f6f5f5]/70 mt-1">{project.description}</p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <div className="flex items-center text-xs text-[#f6f5f5]/70">
                <Calendar size={14} className="mr-1" />
                <span>
                  {new Date(project.startDate).toLocaleDateString()} - {new Date(project.endDate).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center text-xs text-[#f6f5f5]/70 mt-1">
                <Users size={14} className="mr-1" />
                <span>{project.team.length} team members</span>
              </div>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="gantt" onValueChange={(value) => setViewMode(value as any)}>
          <div className="flex justify-between items-center mb-4">
            <TabsList className="bg-[#1f2022]/50">
              <TabsTrigger value="gantt" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
                Gantt Chart
              </TabsTrigger>
              <TabsTrigger value="pert" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
                PERT Diagram
              </TabsTrigger>
              <TabsTrigger value="network" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
                Agent Network
              </TabsTrigger>
            </TabsList>
            
            <div className="flex space-x-2">
              <Button variant="outline" size="sm" className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10">
                <Filter size={16} className="mr-1" />
                Filter
              </Button>
              <Button size="sm" className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]">
                <Plus size={16} className="mr-1" />
                Add Task
              </Button>
            </div>
          </div>
          
          <TabsContent value="gantt" className="mt-0">
            {renderGanttChart()}
          </TabsContent>
          
          <TabsContent value="pert" className="mt-0">
            {renderPertChart()}
          </TabsContent>
          
          <TabsContent value="network" className="mt-0">
            {renderNetworkDiagram()}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default ProjectDiagram;
