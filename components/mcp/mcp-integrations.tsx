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

type Integration = {
  id: string
  name: string
  type: "tool" | "data" | "workflow"
  status: "active" | "inactive" | "pending"
  server: string
  lastUsed: string
}

const integrations: Integration[] = [
  {
    id: "1",
    name: "GitHub Repository",
    type: "data",
    status: "active",
    server: "Code-MCP",
    lastUsed: "2 minutes ago",
  },
  {
    id: "2",
    name: "JIRA Issues",
    type: "data",
    status: "active",
    server: "Code-MCP",
    lastUsed: "15 minutes ago",
  },
  {
    id: "3",
    name: "Code Generator",
    type: "tool",
    status: "active",
    server: "Code-MCP",
    lastUsed: "5 minutes ago",
  },
  {
    id: "4",
    name: "Web Search",
    type: "tool",
    status: "active",
    server: "Research-MCP",
    lastUsed: "30 minutes ago",
  },
  {
    id: "5",
    name: "Document Analysis",
    type: "workflow",
    status: "active",
    server: "Research-MCP",
    lastUsed: "1 hour ago",
  },
  {
    id: "6",
    name: "Salesforce CRM",
    type: "data",
    status: "active",
    server: "Sales-MCP",
    lastUsed: "45 minutes ago",
  },
  {
    id: "7",
    name: "Zendesk Tickets",
    type: "data",
    status: "inactive",
    server: "Support-MCP",
    lastUsed: "2 days ago",
  },
  {
    id: "8",
    name: "QuickBooks",
    type: "data",
    status: "pending",
    server: "Finance-MCP",
    lastUsed: "Never",
  },
]

export function MCPIntegrations() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>MCP Integrations</CardTitle>
            <CardDescription>Connected tools and data sources</CardDescription>
          </div>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Add Integration
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {integrations.map((integration) => (
            <div key={integration.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Badge
                  variant={
                    integration.type === "tool" ? "default" : integration.type === "data" ? "secondary" : "outline"
                  }
                  className="capitalize"
                >
                  {integration.type}
                </Badge>
                <div>
                  <div className="font-medium">{integration.name}</div>
                  <div className="text-xs text-muted-foreground">Server: {integration.server}</div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-sm text-right">
                  <div>
                    <Badge
                      variant={
                        integration.status === "active"
                          ? "success"
                          : integration.status === "inactive"
                            ? "secondary"
                            : "warning"
                      }
                      className="capitalize"
                    >
                      {integration.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">Last used: {integration.lastUsed}</div>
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
                    <DropdownMenuItem>Configure</DropdownMenuItem>
                    <DropdownMenuItem>Test Connection</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>Remove Integration</DropdownMenuItem>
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
