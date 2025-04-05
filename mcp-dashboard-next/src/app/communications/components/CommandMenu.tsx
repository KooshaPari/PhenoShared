"use client";

import React from "react";
import { Command, AlertCircle, Bot, FileCode, Users, GitPullRequest, CheckSquare, Calendar, ChevronRight } from "lucide-react";

// Define available command groups
const commandGroups = [
  {
    name: "Tools",
    icon: <Command className="h-4 w-4 mr-2" />,
    commands: [
      { name: "tools", description: "List available MCP tools", icon: <Command className="h-4 w-4" /> },
      { name: "create", description: "Create a new tool", icon: <FileCode className="h-4 w-4" /> },
      { name: "execute", description: "Execute a tool", icon: <Command className="h-4 w-4" /> }
    ]
  },
  {
    name: "Agents",
    icon: <Bot className="h-4 w-4 mr-2" />,
    commands: [
      { name: "agent", description: "Invoke an agent", icon: <Bot className="h-4 w-4" /> },
      { name: "list-agents", description: "List all available agents", icon: <Users className="h-4 w-4" /> }
    ]
  },
  {
    name: "Workflows",
    icon: <GitPullRequest className="h-4 w-4 mr-2" />,
    commands: [
      { name: "workflow", description: "Create/manage a workflow", icon: <GitPullRequest className="h-4 w-4" /> }
    ]
  },
  {
    name: "Tasks",
    icon: <CheckSquare className="h-4 w-4 mr-2" />,
    commands: [
      { name: "task", description: "Create a task", icon: <CheckSquare className="h-4 w-4" /> },
      { name: "list-tasks", description: "List all tasks", icon: <CheckSquare className="h-4 w-4" /> }
    ]
  },
  {
    name: "Linear",
    icon: <AlertCircle className="h-4 w-4 mr-2" />,
    commands: [
      { name: "linear", description: "Create a Linear issue", icon: <AlertCircle className="h-4 w-4" /> }
    ]
  },
  {
    name: "Calendar",
    icon: <Calendar className="h-4 w-4 mr-2" />,
    commands: [
      { name: "meeting", description: "Schedule a meeting", icon: <Calendar className="h-4 w-4" /> }
    ]
  }
];

interface CommandMenuProps {
  searchText: string;
  onSelectCommand: (command: string) => void;
  onClose: () => void;
}

export function CommandMenu({ searchText, onSelectCommand, onClose }: CommandMenuProps) {
  // Filter commands based on search text
  const filteredGroups = commandGroups.map(group => ({
    ...group,
    commands: group.commands.filter(cmd => 
      cmd.name.includes(searchText.toLowerCase()) || 
      cmd.description.toLowerCase().includes(searchText.toLowerCase())
    )
  })).filter(group => group.commands.length > 0);

  return (
    <div className="absolute bottom-16 left-0 w-full max-h-64 overflow-y-auto bg-[#2d3748] border border-[#7ebab5]/20 rounded-md shadow-lg z-50">
      {filteredGroups.length === 0 ? (
        <div className="p-4 text-[#f6f5f5]/70 text-center">
          No commands found. Try a different search.
        </div>
      ) : (
        <div className="p-2">
          {filteredGroups.map((group, groupIndex) => (
            <div key={groupIndex} className="mb-2">
              <div className="flex items-center px-2 py-1 text-sm font-medium text-[#f6f5f5]/70">
                {group.icon}
                {group.name}
              </div>
              {group.commands.map((command, cmdIndex) => (
                <div
                  key={cmdIndex}
                  className="flex items-center px-4 py-2 hover:bg-[#7ebab5]/10 rounded cursor-pointer"
                  onClick={() => onSelectCommand(command.name)}
                >
                  <div className="mr-2 text-[#7ebab5]">{command.icon}</div>
                  <div className="flex-1">
                    <div className="font-medium text-[#f6f5f5]">/{command.name}</div>
                    <div className="text-xs text-[#f6f5f5]/70">{command.description}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#f6f5f5]/50" />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
