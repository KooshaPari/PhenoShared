"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AgentOverview } from "@/components/agents/agent-overview"
import { AgentPerformance } from "@/components/agents/agent-performance"
import { AgentConfiguration } from "@/components/agents/agent-configuration"
import { AgentLogs } from "@/components/agents/agent-logs"
import { AgentIntegrations } from "@/components/agents/agent-integrations"

interface AgentTabsProps {
  agent: any
}

export function AgentTabs({ agent }: AgentTabsProps) {
  return (
    <Tabs defaultValue="overview" className="space-y-4">
      <TabsList className="grid w-full grid-cols-5">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="performance">Performance</TabsTrigger>
        <TabsTrigger value="configuration">Configuration</TabsTrigger>
        <TabsTrigger value="logs">Logs</TabsTrigger>
        <TabsTrigger value="integrations">Integrations</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <AgentOverview agent={agent} />
      </TabsContent>
      <TabsContent value="performance">
        <AgentPerformance agent={agent} />
      </TabsContent>
      <TabsContent value="configuration">
        <AgentConfiguration agent={agent} />
      </TabsContent>
      <TabsContent value="logs">
        <AgentLogs agent={agent} />
      </TabsContent>
      <TabsContent value="integrations">
        <AgentIntegrations agent={agent} />
      </TabsContent>
    </Tabs>
  )
}
