"use client";

import React from "react";
import { Workflow, Play, Pause, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface WorkflowData {
  id: string;
  name: string;
  description?: string;
  status: "active" | "paused" | "completed";
  steps?: {
    id: string;
    name: string;
    status: "pending" | "in_progress" | "completed" | "failed";
  }[];
  createdAt: string;
  updatedAt?: string;
  owner?: {
    id: string;
    name: string;
  };
}

interface WorkflowIntegrationProps {
  workflow: WorkflowData;
  isOpen: boolean;
  onClose: () => void;
}

export function WorkflowIntegration({ workflow, isOpen, onClose }: WorkflowIntegrationProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-purple-500/10 text-purple-500 border-purple-500/30";
      case "paused":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
      case "completed":
        return "bg-green-500/10 text-green-500 border-green-500/30";
      case "pending":
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      case "in_progress":
        return "bg-blue-500/10 text-blue-500 border-blue-500/30";
      case "failed":
        return "bg-red-500/10 text-red-500 border-red-500/30";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
        return <Play className="h-4 w-4 mr-1" />;
      case "paused":
        return <Pause className="h-4 w-4 mr-1" />;
      case "completed":
        return <CheckCircle2 className="h-4 w-4 mr-1" />;
      default:
        return null;
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return null;
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const handleViewWorkflow = () => {
    // In a real app, this would navigate to the workflow details page
    console.log(`Navigating to workflow: ${workflow.id}`);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={isOpen => !isOpen && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Workflow className="h-5 w-5 mr-2" />
            Workflow Details
          </DialogTitle>
          <DialogDescription>
            View and interact with this workflow
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <h3 className="text-lg font-medium text-[#f6f5f5]">{workflow.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge className={getStatusColor(workflow.status)}>
                <div className="flex items-center">
                  {getStatusIcon(workflow.status)}
                  <span>{workflow.status.replace("_", " ").replace(/\\b\\w/g, l => l.toUpperCase())}</span>
                </div>
              </Badge>
            </div>
          </div>

          {workflow.description && (
            <div className="mt-4">
              <div className="text-sm text-[#f6f5f5]/80 whitespace-pre-wrap">
                {workflow.description}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 py-2 text-sm">
            <div>
              <div className="text-[#f6f5f5]/60">ID</div>
              <div className="text-[#f6f5f5]">{workflow.id}</div>
            </div>
            {workflow.owner && (
              <div>
                <div className="text-[#f6f5f5]/60">Owner</div>
                <div className="text-[#f6f5f5]">{workflow.owner.name}</div>
              </div>
            )}
            <div>
              <div className="text-[#f6f5f5]/60">Created</div>
              <div className="text-[#f6f5f5]">{formatDate(workflow.createdAt)}</div>
            </div>
            {workflow.updatedAt && (
              <div>
                <div className="text-[#f6f5f5]/60">Last Updated</div>
                <div className="text-[#f6f5f5]">{formatDate(workflow.updatedAt)}</div>
              </div>
            )}
          </div>

          {workflow.steps && workflow.steps.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-medium text-[#f6f5f5] mb-2">Steps</h4>
              <div className="space-y-2">
                {workflow.steps.map((step) => (
                  <div key={step.id} className="flex items-center justify-between p-2 rounded-md bg-[#1f2022]/30">
                    <span className="text-sm text-[#f6f5f5]">{step.name}</span>
                    <Badge className={getStatusColor(step.status)}>
                      {step.status.replace("_", " ").replace(/\\b\\w/g, l => l.toUpperCase())}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between">
          <Button 
            variant="outline" 
            onClick={onClose}
            className="border-[#7ebab5]/30 text-[#f6f5f5] hover:bg-[#7ebab5]/10 hover:text-[#7ebab5]"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleViewWorkflow}
            className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]"
          >
            View Workflow
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function WorkflowIntegrationButton({ workflow, onClick }: { workflow: WorkflowData; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-auto py-1 px-2 bg-purple-500/10 text-purple-500 border-purple-500/30 hover:bg-purple-500/20"
      onClick={onClick}
    >
      <Workflow className="h-3 w-3 mr-1" />
      <span className="text-xs">{workflow.name}</span>
    </Button>
  );
}
