"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, AlertCircle, CheckCircle2, Clock, Workflow, Briefcase, Bot, Hash } from "lucide-react";

export type IntegrationType = 
  | "linear" 
  | "task" 
  | "workflow" 
  | "project" 
  | "agent";

export interface IntegrationData {
  type: IntegrationType;
  id: string;
  title: string;
  description?: string;
  status?: string;
  assignee?: string;
  dueDate?: string;
  priority?: string;
  url?: string;
  labels?: string[];
  metadata?: Record<string, any>;
}

interface MessageIntegrationProps {
  integration: IntegrationData;
  onClick?: () => void;
}

export function MessageIntegration({ integration, onClick }: MessageIntegrationProps) {
  const getIntegrationColor = (type: IntegrationType, status?: string) => {
    if (type === "linear") {
      switch (status?.toLowerCase()) {
        case "done":
        case "completed":
          return "bg-green-500/10 text-green-500 border-green-500/30";
        case "in progress":
        case "in_progress":
          return "bg-blue-500/10 text-blue-500 border-blue-500/30";
        case "blocked":
          return "bg-red-500/10 text-red-500 border-red-500/30";
        case "todo":
        case "pending":
          return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
        default:
          return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    } else if (type === "task") {
      switch (status?.toLowerCase()) {
        case "completed":
          return "bg-green-500/10 text-green-500 border-green-500/30";
        case "in_progress":
          return "bg-blue-500/10 text-blue-500 border-blue-500/30";
        case "blocked":
          return "bg-red-500/10 text-red-500 border-red-500/30";
        case "pending":
          return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
        default:
          return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    } else if (type === "workflow") {
      switch (status?.toLowerCase()) {
        case "active":
          return "bg-purple-500/10 text-purple-500 border-purple-500/30";
        case "paused":
          return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
        case "completed":
          return "bg-green-500/10 text-green-500 border-green-500/30";
        default:
          return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    } else if (type === "project") {
      switch (status?.toLowerCase()) {
        case "active":
          return "bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30";
        case "completed":
          return "bg-green-500/10 text-green-500 border-green-500/30";
        case "on_hold":
          return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
        default:
          return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    } else if (type === "agent") {
      return "bg-blue-500/10 text-blue-500 border-blue-500/30";
    }
    return "bg-gray-500/10 text-gray-500 border-gray-500/30";
  };

  const getIntegrationIcon = (type: IntegrationType, status?: string) => {
    switch (type) {
      case "linear":
        if (status?.toLowerCase() === "completed" || status?.toLowerCase() === "done")
          return <CheckCircle2 className="h-4 w-4 mr-2" />;
        if (status?.toLowerCase() === "blocked")
          return <AlertCircle className="h-4 w-4 mr-2" />;
        if (status?.toLowerCase() === "pending" || status?.toLowerCase() === "todo")
          return <Clock className="h-4 w-4 mr-2" />;
        return <Hash className="h-4 w-4 mr-2" />;
      case "task":
        if (status?.toLowerCase() === "completed")
          return <CheckCircle2 className="h-4 w-4 mr-2" />;
        if (status?.toLowerCase() === "blocked")
          return <AlertCircle className="h-4 w-4 mr-2" />;
        if (status?.toLowerCase() === "pending")
          return <Clock className="h-4 w-4 mr-2" />;
        return <CheckCircle2 className="h-4 w-4 mr-2" />;
      case "workflow":
        return <Workflow className="h-4 w-4 mr-2" />;
      case "project":
        return <Briefcase className="h-4 w-4 mr-2" />;
      case "agent":
        return <Bot className="h-4 w-4 mr-2" />;
      default:
        return null;
    }
  };

  const getIntegrationTitle = (type: IntegrationType) => {
    switch (type) {
      case "linear":
        return "Linear Ticket";
      case "task":
        return "Task";
      case "workflow":
        return "Workflow";
      case "project":
        return "Project";
      case "agent":
        return "Agent";
      default:
        return "Integration";
    }
  };

  return (
    <Card 
      className={`w-full max-w-md my-2 border ${getIntegrationColor(integration.type, integration.status)} bg-[#2d3748]/80 backdrop-blur-sm hover:bg-[#2d3748] transition-colors cursor-pointer`}
      onClick={onClick}
    >
      <CardHeader className="p-4 pb-2">
        <div className="flex justify-between items-start">
          <div className="flex items-center">
            {getIntegrationIcon(integration.type, integration.status)}
            <CardTitle className="text-sm font-medium">
              {getIntegrationTitle(integration.type)}: {integration.title}
            </CardTitle>
          </div>
          <Badge variant="outline" className={getIntegrationColor(integration.type, integration.status)}>
            {integration.status || "No Status"}
          </Badge>
        </div>
        <CardDescription className="text-xs text-[#f6f5f5]/70">
          ID: {integration.id}
        </CardDescription>
      </CardHeader>
      {integration.description && (
        <CardContent className="p-4 pt-0 pb-2">
          <p className="text-sm text-[#f6f5f5]/90 line-clamp-2">{integration.description}</p>
        </CardContent>
      )}
      <CardFooter className="p-4 pt-2 flex justify-between items-center">
        <div className="flex flex-wrap gap-2">
          {integration.assignee && (
            <Badge variant="outline" className="bg-[#1f2022]/50 text-[#f6f5f5]/80 border-[#7ebab5]/10">
              {integration.assignee}
            </Badge>
          )}
          {integration.priority && (
            <Badge variant="outline" className="bg-[#1f2022]/50 text-[#f6f5f5]/80 border-[#7ebab5]/10">
              {integration.priority}
            </Badge>
          )}
          {integration.labels && integration.labels.map((label, index) => (
            <Badge key={index} variant="outline" className="bg-[#1f2022]/50 text-[#f6f5f5]/80 border-[#7ebab5]/10">
              {label}
            </Badge>
          ))}
        </div>
        {integration.url && (
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6 text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10"
            onClick={(e) => {
              e.stopPropagation();
              window.open(integration.url, "_blank");
            }}
          >
            <ExternalLink className="h-3 w-3" />
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
