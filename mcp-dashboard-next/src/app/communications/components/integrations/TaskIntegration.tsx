"use client";

import React from "react";
import { CheckSquare, CheckCircle2, Clock, AlertCircle } from "lucide-react";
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

export interface TaskData {
  id: string;
  title: string;
  description?: string;
  status: "pending" | "in_progress" | "completed" | "blocked";
  assignee?: {
    id: string;
    name: string;
    avatar?: string;
  };
  dueDate?: string;
  createdAt: string;
  priority?: "low" | "medium" | "high";
}

interface TaskIntegrationProps {
  task: TaskData;
  isOpen: boolean;
  onClose: () => void;
}

export function TaskIntegration({ task, isOpen, onClose }: TaskIntegrationProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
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
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="h-4 w-4 mr-2" />;
      case "blocked":
        return <AlertCircle className="h-4 w-4 mr-2" />;
      case "pending":
      case "in_progress":
        return <Clock className="h-4 w-4 mr-2" />;
      default:
        return null;
    }
  };

  const getPriorityLabel = (priority?: string) => {
    switch (priority) {
      case "high":
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/30">High</Badge>;
      case "medium":
        return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/30">Medium</Badge>;
      case "low":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Low</Badge>;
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

  const handleViewTask = () => {
    // In a real app, this would navigate to the task details page
    console.log(`Navigating to task: ${task.id}`);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={isOpen => !isOpen && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <CheckSquare className="h-5 w-5 mr-2" />
            Task Details
          </DialogTitle>
          <DialogDescription>
            View and interact with this task
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <h3 className="text-lg font-medium text-[#f6f5f5]">{task.title}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge className={getStatusColor(task.status)}>
                <div className="flex items-center">
                  {getStatusIcon(task.status)}
                  <span>{task.status.replace("_", " ").replace(/\\b\\w/g, l => l.toUpperCase())}</span>
                </div>
              </Badge>
              {task.priority && getPriorityLabel(task.priority)}
            </div>
          </div>

          {task.description && (
            <div className="mt-4">
              <div className="text-sm text-[#f6f5f5]/80 whitespace-pre-wrap">
                {task.description}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 py-2 text-sm">
            <div>
              <div className="text-[#f6f5f5]/60">ID</div>
              <div className="text-[#f6f5f5]">{task.id}</div>
            </div>
            {task.assignee && (
              <div>
                <div className="text-[#f6f5f5]/60">Assignee</div>
                <div className="text-[#f6f5f5]">{task.assignee.name}</div>
              </div>
            )}
            <div>
              <div className="text-[#f6f5f5]/60">Created</div>
              <div className="text-[#f6f5f5]">{formatDate(task.createdAt)}</div>
            </div>
            {task.dueDate && (
              <div>
                <div className="text-[#f6f5f5]/60">Due Date</div>
                <div className="text-[#f6f5f5]">{formatDate(task.dueDate)}</div>
              </div>
            )}
          </div>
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
            onClick={handleViewTask}
            className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]"
          >
            View in Tasks
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TaskIntegrationButton({ task, onClick }: { task: TaskData; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-auto py-1 px-2 bg-blue-500/10 text-blue-500 border-blue-500/30 hover:bg-blue-500/20"
      onClick={onClick}
    >
      <CheckSquare className="h-3 w-3 mr-1" />
      <span className="text-xs">{task.title}</span>
    </Button>
  );
}
