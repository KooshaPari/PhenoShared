import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MoreHorizontal, Plus } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type MCPServer = {
  id: string
  name: string
  domain: string
  status: "online" | "offline" | "degraded"
  agents: number
  tools: number
}

const servers: MCPServer[] = [
  {
    id: "1",
    name: "Code-MCP",
    domain: "Development",
    status: "online",
    agents: 6,
    tools: 12,
  },
  {
    id: "2",
    name: "Research-MCP",
    domain: "Research & Analysis",
    status: "online",
    agents: 4,
    tools: 8,
  },
  {
    id: "3",
    name: "Sales-MCP",
    domain: "Sales & CRM",
    status: "online",
    agents: 3,
    tools: 5,
  },
  {
    id: "4",
    name: "Support-MCP",
    domain: "Customer Support",
    status: "degraded",
    agents: 5,
    tools: 7,
  },
  {
    id: "5",
    name: "Finance-MCP",
    domain: "Finance & Procurement",
    status: "online",
    agents: 2,
    tools: 4,
  },
  {
    id: "6",
    name: "Legal-MCP",
    domain: "Legal & Compliance",
    status: "offline",
    agents: 1,
    tools: 3,
  },
  {
    id: "7",
    name: "HR-MCP",
    domain: "Human Resources",
    status: "online",
    agents: 2,
    tools: 2,
  },
  {
    id: "8",
    name: "Security-MCP",
    domain: "IT & Security",
    status: "online",
    agents: 1,
    tools: 1,
  },
]

export function MCPServers() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>MCP Servers</CardTitle>
            <CardDescription>Specialized domain servers</CardDescription>
          </div>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Server
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {servers.map((server) => (
            <div key={server.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Badge
                  variant={
                    server.status === "online" ? "default" : server.status === "degraded" ? "warning" : "destructive"
                  }
                  className="w-2 h-2 p-0 rounded-full"
                />
                <div>
                  <div className="font-medium">{server.name}</div>
                  <div className="text-xs text-muted-foreground">{server.domain}</div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-sm text-right">
                  <div>{server.agents} Agents</div>
                  <div>{server.tools} Tools</div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                      <span className="sr-only">Actions</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuItem>View Details</DropdownMenuItem>
                    <DropdownMenuItem>Manage Tools</DropdownMenuItem>
                    <DropdownMenuItem>Configure Agents</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>Restart Server</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
