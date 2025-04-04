"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/card';

interface Agent {
  id: string;
  name: string;
  type: string;
  status: string;
  current_task?: string;
  progress_metric?: number;
  last_heartbeat?: string;
  error_info?: string;
  capabilities?: string[];
  description?: string;
  created_at?: string;
  version?: string;
  stats?: {
    tasks_completed: number;
    avg_response_time: number;
    uptime_percentage: number;
  };
}

interface AgentProfileProps {
  agent: Agent;
  onSendCommand?: (agentId: string, command: string) => void;
}

const AgentProfile: React.FC<AgentProfileProps> = ({ agent, onSendCommand }) => {
  const [command, setCommand] = useState('');
  
  // Format timestamp to readable date
  const formatDate = (timestamp?: string) => {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleString();
  };
  
  // Calculate time since last heartbeat
  const getTimeSinceLastHeartbeat = (timestamp?: string) => {
    if (!timestamp) return 'Never';
    
    const lastHeartbeat = new Date(timestamp).getTime();
    const now = Date.now();
    const diffMs = now - lastHeartbeat;
    
    // Convert to seconds
    const diffSec = Math.floor(diffMs / 1000);
    
    if (diffSec < 60) {
      return `${diffSec} seconds ago`;
    } else if (diffSec < 3600) {
      return `${Math.floor(diffSec / 60)} minutes ago`;
    } else if (diffSec < 86400) {
      return `${Math.floor(diffSec / 3600)} hours ago`;
    } else {
      return `${Math.floor(diffSec / 86400)} days ago`;
    }
  };
  
  // Handle command submission
  const handleSendCommand = () => {
    if (!command.trim() || !onSendCommand) return;
    
    onSendCommand(agent.id, command);
    setCommand('');
  };
  
  // Get agent type icon
  const getAgentTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'claude':
        return '🔷'; // Blue diamond for Claude
      case 'gpt':
        return '🟢'; // Green circle for GPT
      case 'gemini':
        return '🟣'; // Purple circle for Gemini
      default:
        return '🤖'; // Robot for unknown types
    }
  };
  
  return (
    <Card className="bg-card border-[#7ebab5]/30 overflow-hidden">
      <div className={`h-2 ${agent.status === 'online' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
      
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center">
              <span className="mr-2">{getAgentTypeIcon(agent.type)}</span>
              {agent.name || agent.id}
            </CardTitle>
            <CardDescription>
              {agent.type} Agent • {agent.status}
            </CardDescription>
          </div>
          
          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
            agent.status === 'online' ? 'bg-green-100 text-green-800' : 
            agent.status === 'busy' ? 'bg-yellow-100 text-yellow-800' : 
            'bg-gray-100 text-gray-800'
          }`}>
            {agent.status}
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-4">
          {/* Current task and progress */}
          {agent.current_task && (
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Current Task</h4>
              <p className="text-foreground">{agent.current_task}</p>
              
              {agent.progress_metric !== undefined && (
                <div className="mt-2">
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-[#7ebab5] rounded-full" 
                      style={{ width: `${agent.progress_metric * 100}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {Math.round(agent.progress_metric * 100)}% complete
                  </p>
                </div>
              )}
            </div>
          )}
          
          {/* Agent details */}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <h4 className="font-medium text-muted-foreground">ID</h4>
              <p className="font-mono">{agent.id}</p>
            </div>
            
            <div>
              <h4 className="font-medium text-muted-foreground">Last Heartbeat</h4>
              <p title={formatDate(agent.last_heartbeat)}>
                {getTimeSinceLastHeartbeat(agent.last_heartbeat)}
              </p>
            </div>
            
            {agent.version && (
              <div>
                <h4 className="font-medium text-muted-foreground">Version</h4>
                <p>{agent.version}</p>
              </div>
            )}
            
            {agent.created_at && (
              <div>
                <h4 className="font-medium text-muted-foreground">Created</h4>
                <p>{formatDate(agent.created_at)}</p>
              </div>
            )}
          </div>
          
          {/* Capabilities */}
          {agent.capabilities && agent.capabilities.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Capabilities</h4>
              <div className="flex flex-wrap gap-1">
                {agent.capabilities.map((capability, index) => (
                  <span 
                    key={index}
                    className="px-2 py-1 bg-[#7ebab5]/10 text-[#7ebab5] rounded text-xs"
                  >
                    {capability}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {/* Stats */}
          {agent.stats && (
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Performance</h4>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div className="bg-muted/30 p-2 rounded">
                  <p className="text-xs text-muted-foreground">Tasks Completed</p>
                  <p className="text-lg font-semibold">{agent.stats.tasks_completed}</p>
                </div>
                
                <div className="bg-muted/30 p-2 rounded">
                  <p className="text-xs text-muted-foreground">Avg Response</p>
                  <p className="text-lg font-semibold">{agent.stats.avg_response_time}ms</p>
                </div>
                
                <div className="bg-muted/30 p-2 rounded">
                  <p className="text-xs text-muted-foreground">Uptime</p>
                  <p className="text-lg font-semibold">{agent.stats.uptime_percentage}%</p>
                </div>
              </div>
            </div>
          )}
          
          {/* Error information */}
          {agent.error_info && (
            <div className="bg-red-50 border-l-4 border-red-500 p-2 rounded">
              <h4 className="text-sm font-medium text-red-700">Error</h4>
              <p className="text-sm text-red-600">{agent.error_info}</p>
            </div>
          )}
        </div>
      </CardContent>
      
      {onSendCommand && (
        <CardFooter className="border-t pt-4">
          <div className="w-full flex">
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Send command to agent..."
              className="flex-1 px-3 py-2 bg-muted rounded-l-md border border-input focus:outline-none focus:ring-2 focus:ring-[#7ebab5]"
            />
            <button
              onClick={handleSendCommand}
              className="bg-[#7ebab5] text-white px-4 py-2 rounded-r-md hover:bg-[#7ebab5]/80 focus:outline-none focus:ring-2 focus:ring-[#7ebab5]"
            >
              Send
            </button>
          </div>
        </CardFooter>
      )}
    </Card>
  );
};

export default AgentProfile;
