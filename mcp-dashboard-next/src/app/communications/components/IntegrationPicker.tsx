"use client";

import React from "react";
import { 
  CheckSquare, 
  ListTodo, 
  GitPullRequest, 
  Workflow, 
  User, 
  ChevronsUpDown, 
  Plus,
  Calendar,
  GitBranch,
  FileText,
  Bot
} from "lucide-react";
import { 
  Popover, 
  PopoverTrigger, 
  PopoverContent 
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";

interface IntegrationPickerProps {
  onSelect: (integrationType: string) => void;
}

export function IntegrationPicker({ onSelect }: IntegrationPickerProps) {
  const integrations = [
    { 
      type: "task", 
      name: "Task", 
      icon: <CheckSquare className="h-4 w-4 mr-2" />, 
      description: "Add a task reference" 
    },
    { 
      type: "workflow", 
      name: "Workflow", 
      icon: <Workflow className="h-4 w-4 mr-2" />, 
      description: "Add a workflow reference" 
    },
    { 
      type: "pull_request", 
      name: "Pull Request", 
      icon: <GitPullRequest className="h-4 w-4 mr-2" />, 
      description: "Add a PR reference" 
    },
    { 
      type: "agent", 
      name: "Agent", 
      icon: <Bot className="h-4 w-4 mr-2" />, 
      description: "Add an agent reference" 
    },
    { 
      type: "calendar", 
      name: "Calendar Event", 
      icon: <Calendar className="h-4 w-4 mr-2" />, 
      description: "Add a calendar event" 
    },
    { 
      type: "branch", 
      name: "Branch", 
      icon: <GitBranch className="h-4 w-4 mr-2" />, 
      description: "Add a git branch reference" 
    },
    { 
      type: "document", 
      name: "Document", 
      icon: <FileText className="h-4 w-4 mr-2" />, 
      description: "Add a document reference" 
    },
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10"
        >
          <Plus size={16} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-56">
        <div className="p-2 text-xs font-medium text-[#f6f5f5]/70 border-b border-[#7ebab5]/10">
          Integrations
        </div>
        <div className="py-2">
          {integrations.map((integration) => (
            <button
              key={integration.type}
              className="w-full flex items-center px-3 py-2 text-sm text-[#f6f5f5] hover:bg-[#7ebab5]/10 transition-colors"
              onClick={() => onSelect(integration.type)}
            >
              {integration.icon}
              <span>{integration.name}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
