import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
// import { Separator } from '@/components/ui/separator'; // Removed import
import { Badge } from '@/components/ui/badge';

// Placeholder data - replace with actual data fetching
const agentData = {
  id: 'agent-claude-opus-1',
  name: 'Cline',
  role: 'Lead SWE',
  modelType: 'claude',
  modelVersion: '3 Opus',
  status: 'available',
  capabilities: ['typescript', 'react', 'data_analysis', 'code_review', 'use_github_tool'],
  performance: {
    uptime: '99.9%',
    tasksCompleted: 125,
    errorRate: '0.5%',
  },
  lastHeartbeat: new Date().toISOString(),
};

interface AgentProfilePageProps {
  params: {
    agentId: string;
  };
}

export default function AgentProfilePage({ params }: AgentProfilePageProps) {
  const { agentId } = params;
  // TODO: Fetch agent data based on agentId
  const agent = agentData; // Using placeholder data for now

  if (!agent) {
    return <div>Agent not found.</div>;
  }

  return (
    <div className="container mx-auto p-4 space-y-6">
      <h1 className="text-3xl font-bold">Agent Profile: {agent.name} ({agentId})</h1>

      <Card>
        <CardHeader>
          <CardTitle>Agent Details</CardTitle>
          <CardDescription>Core information about the agent.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div><strong>ID:</strong> {agent.id}</div>
          <div><strong>Name:</strong> {agent.name}</div>
          <div><strong>Role:</strong> {agent.role}</div>
          <div><strong>Model:</strong> {agent.modelType} ({agent.modelVersion})</div>
          <div>
            <strong>Status:</strong> <Badge variant={agent.status === 'available' ? 'secondary' : 'destructive'}>{agent.status}</Badge> {/* Changed 'success' to 'secondary' */}
          </div>
          <div><strong>Last Heartbeat:</strong> {new Date(agent.lastHeartbeat).toLocaleString()}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Capabilities</CardTitle>
          <CardDescription>Skills and tools the agent possesses.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {agent.capabilities.map((cap) => (
              <Badge key={cap} variant="secondary">{cap}</Badge> // Use lowercase 'secondary'
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Performance Metrics</CardTitle>
          <CardDescription>Historical performance data.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div><strong>Uptime:</strong> {agent.performance.uptime}</div>
          <div><strong>Tasks Completed:</strong> {agent.performance.tasksCompleted}</div>
          <div><strong>Error Rate:</strong> {agent.performance.errorRate}</div>
          {/* TODO: Add more performance charts/visualizations */}
        </CardContent>
      </Card>

      {/* Configuration Card - commented out for now
      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>Agent settings and system prompt.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* TODO: Implement configuration interface */}
          {/* <p>Configuration editor placeholder.</p> */}
        {/* </CardContent> */}
      {/* </Card> */}

      {/* Monitoring Card - commented out for now
      <Card>
        <CardHeader>
          <CardTitle>Monitoring</CardTitle>
          <CardDescription>Real-time status and logs.</CardDescription>
          <CardDescription>Real-time status and logs.</CardDescription>
        </CardHeader>
        <CardContent>
           {/* TODO: Implement monitoring tools */}
           <p>Log viewer and status monitoring placeholder.</p>
        </CardContent>
      </Card>
      */}
    </div>
  );
}
```
</write_to_file>
