import { MCPOverview } from "@/components/mcp/mcp-overview"
import { MCPServers } from "@/components/mcp/mcp-servers"
import { MCPIntegrations } from "@/components/mcp/mcp-integrations"

export default function MCPPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Model Context Protocol</h1>
        <p className="text-muted-foreground">Universal integration layer for agents, tools, and data sources</p>
      </div>

      <MCPOverview />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <MCPServers />
        <MCPIntegrations />
      </div>
    </div>
  )
}
