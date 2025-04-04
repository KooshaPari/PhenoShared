"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { 
  Play, Pause, RotateCcw, Plus, Edit, 
  Trash2, ArrowRight, Check, AlertTriangle 
} from "lucide-react";
import { cn } from "@/lib/utils";

interface WorkflowStep {
  id: string;
  name: string;
  description: string;
  status: "pending" | "running" | "completed" | "failed";
  agentId?: string;
  agentType?: string;
  inputs?: Record<string, any>;
  outputs?: Record<string, any>;
  nextSteps: string[];
}

interface Workflow {
  id: string;
  name: string;
  description: string;
  status: "draft" | "active" | "paused" | "completed" | "failed";
  steps: WorkflowStep[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

interface WorkflowDiagramProps {
  workflow: Workflow;
  onStepClick?: (stepId: string) => void;
  onWorkflowAction?: (action: "start" | "pause" | "reset" | "edit" | "delete") => void;
  isEditable?: boolean;
}

const WorkflowDiagram: React.FC<WorkflowDiagramProps> = ({
  workflow,
  onStepClick,
  onWorkflowAction,
  isEditable = false,
}) => {
  const [selectedStep, setSelectedStep] = useState<string | null>(null);
  
  // Get status color
  const getStatusColor = (status: WorkflowStep["status"] | Workflow["status"]) => {
    switch (status) {
      case "pending":
      case "draft":
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      case "running":
      case "active":
        return "bg-blue-500/10 text-blue-500 border-blue-500/30";
      case "completed":
        return "bg-green-500/10 text-green-500 border-green-500/30";
      case "failed":
        return "bg-red-500/10 text-red-500 border-red-500/30";
      case "paused":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    }
  };
  
  // Get status icon
  const getStatusIcon = (status: WorkflowStep["status"] | Workflow["status"]) => {
    switch (status) {
      case "completed":
        return <Check size={14} />;
      case "failed":
        return <AlertTriangle size={14} />;
      case "running":
      case "active":
        return <Play size={14} />;
      case "paused":
        return <Pause size={14} />;
      default:
        return null;
    }
  };
  
  // Handle step click
  const handleStepClick = (stepId: string) => {
    setSelectedStep(stepId === selectedStep ? null : stepId);
    if (onStepClick) {
      onStepClick(stepId);
    }
  };
  
  // Handle workflow action
  const handleWorkflowAction = (action: "start" | "pause" | "reset" | "edit" | "delete") => {
    if (onWorkflowAction) {
      onWorkflowAction(action);
    }
  };
  
  // Build a map of steps for easy lookup
  const stepsMap = workflow.steps.reduce((acc, step) => {
    acc[step.id] = step;
    return acc;
  }, {} as Record<string, WorkflowStep>);
  
  // Find root steps (steps with no incoming connections)
  const rootSteps = workflow.steps.filter((step) => {
    return !workflow.steps.some((s) => s.nextSteps.includes(step.id));
  });
  
  // Render workflow diagram
  const renderWorkflowDiagram = () => {
    // Helper function to render a step and its children recursively
    const renderStep = (step: WorkflowStep, level: number = 0, index: number = 0, totalSiblings: number = 1) => {
      const isSelected = step.id === selectedStep;
      const nextSteps = step.nextSteps.map((id) => stepsMap[id]).filter(Boolean);
      
      return (
        <div key={step.id} className="flex flex-col items-center">
          <div 
            className={cn(
              "relative bg-[#2d3748]/80 backdrop-blur-md border rounded-lg p-3 w-48 cursor-pointer transition-all",
              isSelected 
                ? "border-[#7ebab5] shadow-[0_0_10px_rgba(126,186,181,0.3)]" 
                : "border-[#7ebab5]/20 hover:border-[#7ebab5]/50"
            )}
            onClick={() => handleStepClick(step.id)}
          >
            <div className="flex justify-between items-start">
              <div className="text-sm font-medium text-[#7ebab5]">{step.name}</div>
              <Badge variant="outline" className={getStatusColor(step.status)}>
                <span className="flex items-center">
                  {getStatusIcon(step.status)}
                  <span className="ml-1">{step.status}</span>
                </span>
              </Badge>
            </div>
            <div className="text-xs text-[#f6f5f5]/70 mt-1">{step.description}</div>
            {step.agentType && (
              <div className="mt-2 text-xs">
                <span className="text-[#f6f5f5]/70">Agent: </span>
                <span className="text-[#f6f5f5]">{step.agentType}</span>
              </div>
            )}
          </div>
          
          {/* Render connections to next steps */}
          {nextSteps.length > 0 && (
            <div className="flex items-center justify-center my-2">
              <ArrowRight size={16} className="text-[#7ebab5]/50" />
            </div>
          )}
          
          {/* Render next steps */}
          {nextSteps.length > 0 && (
            <div className="flex flex-wrap justify-center gap-4">
              {nextSteps.map((nextStep, i) => 
                renderStep(nextStep, level + 1, i, nextSteps.length)
              )}
            </div>
          )}
        </div>
      );
    };
    
    return (
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[800px] flex flex-col items-center">
          <div className="flex flex-wrap justify-center gap-8">
            {rootSteps.map((step, i) => renderStep(step, 0, i, rootSteps.length))}
          </div>
        </div>
      </div>
    );
  };
  
  // Render step details
  const renderStepDetails = () => {
    if (!selectedStep) return null;
    
    const step = workflow.steps.find((s) => s.id === selectedStep);
    if (!step) return null;
    
    return (
      <div className="mt-6 bg-[#1f2022]/50 backdrop-blur-sm border border-[#7ebab5]/10 rounded-lg p-4">
        <h3 className="text-lg font-medium text-[#7ebab5]">Step Details</h3>
        <div className="mt-2 space-y-3">
          <div>
            <div className="text-sm text-[#f6f5f5]/70">Name</div>
            <div className="text-[#f6f5f5]">{step.name}</div>
          </div>
          <div>
            <div className="text-sm text-[#f6f5f5]/70">Description</div>
            <div className="text-[#f6f5f5]">{step.description}</div>
          </div>
          <div>
            <div className="text-sm text-[#f6f5f5]/70">Status</div>
            <div className="flex items-center">
              <Badge variant="outline" className={getStatusColor(step.status)}>
                <span className="flex items-center">
                  {getStatusIcon(step.status)}
                  <span className="ml-1">{step.status}</span>
                </span>
              </Badge>
            </div>
          </div>
          {step.agentId && (
            <div>
              <div className="text-sm text-[#f6f5f5]/70">Agent</div>
              <div className="text-[#f6f5f5]">{step.agentType} ({step.agentId})</div>
            </div>
          )}
          {step.inputs && Object.keys(step.inputs).length > 0 && (
            <div>
              <div className="text-sm text-[#f6f5f5]/70">Inputs</div>
              <pre className="mt-1 text-xs bg-[#1f2022] p-2 rounded overflow-auto max-h-20">
                {JSON.stringify(step.inputs, null, 2)}
              </pre>
            </div>
          )}
          {step.outputs && Object.keys(step.outputs).length > 0 && (
            <div>
              <div className="text-sm text-[#f6f5f5]/70">Outputs</div>
              <pre className="mt-1 text-xs bg-[#1f2022] p-2 rounded overflow-auto max-h-20">
                {JSON.stringify(step.outputs, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    );
  };
  
  return (
    <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-[#7ebab5]">{workflow.name}</CardTitle>
            <p className="text-[#f6f5f5]/70 mt-1">{workflow.description}</p>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant="outline" className={getStatusColor(workflow.status)}>
              <span className="flex items-center">
                {getStatusIcon(workflow.status)}
                <span className="ml-1">{workflow.status}</span>
              </span>
            </Badge>
            {isEditable && (
              <div className="flex space-x-1">
                {workflow.status === "active" ? (
                  <Button 
                    variant="outline" 
                    size="icon" 
                    className="h-8 w-8 border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                    onClick={() => handleWorkflowAction("pause")}
                  >
                    <Pause size={16} />
                  </Button>
                ) : workflow.status === "paused" || workflow.status === "draft" ? (
                  <Button 
                    variant="outline" 
                    size="icon" 
                    className="h-8 w-8 border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                    onClick={() => handleWorkflowAction("start")}
                  >
                    <Play size={16} />
                  </Button>
                ) : null}
                <Button 
                  variant="outline" 
                  size="icon" 
                  className="h-8 w-8 border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleWorkflowAction("reset")}
                >
                  <RotateCcw size={16} />
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  className="h-8 w-8 border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleWorkflowAction("edit")}
                >
                  <Edit size={16} />
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  className="h-8 w-8 border-red-500/20 text-red-500 hover:bg-red-500/10"
                  onClick={() => handleWorkflowAction("delete")}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {renderWorkflowDiagram()}
        {renderStepDetails()}
      </CardContent>
    </Card>
  );
};

export default WorkflowDiagram;
