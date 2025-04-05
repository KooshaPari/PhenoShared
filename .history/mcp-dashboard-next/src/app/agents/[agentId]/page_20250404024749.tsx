import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
