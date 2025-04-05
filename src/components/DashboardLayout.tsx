import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AgentNetworkGraph from './AgentNetworkGraph.js';

// Define types for our dashboard data
interface Agent {
  id: string;
  name: string;
  type: string;
  status: string;
  current_task?: string;
  progress_metric?: number;
  last_heartbeat?: string;
  error_info?: string;
}

interface Thread {
  id: string;
  title: string;
  status: string;
  participants: string[];
  created_at: string;
  updated_at: string;
  message_count: number;
}

interface Project {
  id: string;
  name: string;
  description: string;
  status: string;
  created_at: string;
  updated_at: string;
  team_members: string[];
}

interface Workflow {
  id: string;
  name: string;
  status: string;
  steps: {
    id: string;
    name: string;
    status: string;
    agent_id?: string;
  }[];
}

interface Connection {
  source: string;
  target: string;
  strength: number;
  lastActive: number;
}

interface DashboardData {
  agents: Agent[];
  threads: Thread[];
  projects: Project[];
  workflows: Workflow[];
  connections: Connection[];
}

interface DashboardLayoutProps {
  data: DashboardData;
  isLoading: boolean;
  error: Error | null;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({ data, isLoading, error }) => {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-primary">Loading dashboard data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-destructive">Error loading dashboard: {error.message}</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-6 text-foreground">MCP Agent Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Agents</CardTitle>
            <CardDescription>Active agent count</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-primary">
              {data.agents.filter(a => a.status === 'online').length}
              <span className="text-sm text-muted-foreground ml-2">/ {data.agents.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Threads</CardTitle>
            <CardDescription>Active communication threads</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-primary">
              {data.threads.filter(t => t.status === 'active').length}
              <span className="text-sm text-muted-foreground ml-2">/ {data.threads.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Projects</CardTitle>
            <CardDescription>Active projects</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-primary">
              {data.projects.filter(p => p.status === 'active').length}
              <span className="text-sm text-muted-foreground ml-2">/ {data.projects.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>
      
      <div className="mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Agent Network Visualization</CardTitle>
            <CardDescription>3D visualization of agent interactions</CardDescription>
          </CardHeader>
          <CardContent>
            <AgentNetworkGraph 
              agents={data.agents} 
              connections={data.connections} 
            />
          </CardContent>
        </Card>
      </div>
      
      <Tabs defaultValue="agents">
        <TabsList className="mb-4">
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="threads">Threads</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="workflows">Workflows</TabsTrigger>
        </TabsList>
        
        <TabsContent value="agents">
          <Card>
            <CardHeader>
              <CardTitle>Agent List</CardTitle>
              <CardDescription>All registered agents in the system</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Name</th>
                      <th className="text-left p-2">Type</th>
                      <th className="text-left p-2">Status</th>
                      <th className="text-left p-2">Current Task</th>
                      <th className="text-left p-2">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.agents.map(agent => (
                      <tr key={agent.id} className="border-b hover:bg-muted/50">
                        <td className="p-2">{agent.name || agent.id}</td>
                        <td className="p-2">{agent.type}</td>
                        <td className="p-2">
                          <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                            agent.status === 'online' ? 'bg-green-500' : 'bg-gray-400'
                          }`}></span>
                          {agent.status}
                        </td>
                        <td className="p-2">{agent.current_task || 'Idle'}</td>
                        <td className="p-2">{agent.last_heartbeat ? new Date(agent.last_heartbeat).toLocaleString() : 'Never'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="threads">
          <Card>
            <CardHeader>
              <CardTitle>Active Threads</CardTitle>
              <CardDescription>Communication threads between agents</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Title</th>
                      <th className="text-left p-2">Status</th>
                      <th className="text-left p-2">Participants</th>
                      <th className="text-left p-2">Messages</th>
                      <th className="text-left p-2">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.threads.map(thread => (
                      <tr key={thread.id} className="border-b hover:bg-muted/50">
                        <td className="p-2">{thread.title}</td>
                        <td className="p-2">{thread.status}</td>
                        <td className="p-2">{thread.participants.length}</td>
                        <td className="p-2">{thread.message_count}</td>
                        <td className="p-2">{new Date(thread.updated_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="projects">
          <Card>
            <CardHeader>
              <CardTitle>Projects</CardTitle>
              <CardDescription>Active and completed projects</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Name</th>
                      <th className="text-left p-2">Status</th>
                      <th className="text-left p-2">Team Size</th>
                      <th className="text-left p-2">Created</th>
                      <th className="text-left p-2">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.projects.map(project => (
                      <tr key={project.id} className="border-b hover:bg-muted/50">
                        <td className="p-2">{project.name}</td>
                        <td className="p-2">{project.status}</td>
                        <td className="p-2">{project.team_members.length}</td>
                        <td className="p-2">{new Date(project.created_at).toLocaleString()}</td>
                        <td className="p-2">{new Date(project.updated_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="workflows">
          <Card>
            <CardHeader>
              <CardTitle>Workflows</CardTitle>
              <CardDescription>Active and completed workflows</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Name</th>
                      <th className="text-left p-2">Status</th>
                      <th className="text-left p-2">Steps</th>
                      <th className="text-left p-2">Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.workflows.map(workflow => {
                      const completedSteps = workflow.steps.filter(s => s.status === 'completed').length;
                      const progress = Math.round((completedSteps / workflow.steps.length) * 100);
                      
                      return (
                        <tr key={workflow.id} className="border-b hover:bg-muted/50">
                          <td className="p-2">{workflow.name}</td>
                          <td className="p-2">{workflow.status}</td>
                          <td className="p-2">{workflow.steps.length}</td>
                          <td className="p-2">
                            <div className="w-full bg-muted rounded-full h-2.5">
                              <div 
                                className="bg-primary h-2.5 rounded-full" 
                                style={{ width: `${progress}%` }}
                              ></div>
                            </div>
                            <span className="text-xs text-muted-foreground">{progress}%</span>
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
      </Tabs>
    </div>
  );
};

export default DashboardLayout;
