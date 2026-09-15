import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ExternalLink, Info } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Mock API endpoints data
const apiEndpoints = [
  {
    id: "endpoint_1",
    name: "Agent Management",
    path: "/api/v1/agents",
    methods: ["GET", "POST", "PUT", "DELETE"],
    description: "Create, read, update, and delete agents",
    version: "v1",
    status: "stable",
  },
  {
    id: "endpoint_2",
    name: "Workflow Management",
    path: "/api/v1/workflows",
    methods: ["GET", "POST", "PUT", "DELETE"],
    description: "Manage agent workflows",
    version: "v1",
    status: "stable",
  },
  {
    id: "endpoint_3",
    name: "Knowledge Base",
    path: "/api/v1/knowledge",
    methods: ["GET", "POST", "PUT", "DELETE"],
    description: "Manage knowledge sources for agents",
    version: "v1",
    status: "stable",
  },
  {
    id: "endpoint_4",
    name: "Analytics",
    path: "/api/v1/analytics",
    methods: ["GET"],
    description: "Retrieve analytics data",
    version: "v1",
    status: "stable",
  },
  {
    id: "endpoint_5",
    name: "Agent Conversations",
    path: "/api/v2/conversations",
    methods: ["GET", "POST"],
    description: "Manage and analyze agent conversations",
    version: "v2",
    status: "beta",
  },
  {
    id: "endpoint_6",
    name: "System Health",
    path: "/api/v1/system",
    methods: ["GET"],
    description: "Monitor system health and status",
    version: "v1",
    status: "stable",
  },
  {
    id: "endpoint_7",
    name: "Agent Training",
    path: "/api/v2/training",
    methods: ["GET", "POST", "PUT"],
    description: "Manage agent training jobs",
    version: "v2",
    status: "beta",
  },
]

export function ApiEndpoints() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>API Endpoints</CardTitle>
        <CardDescription>Available API endpoints and their status</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Endpoint</TableHead>
              <TableHead>Methods</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Docs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apiEndpoints.map((endpoint) => (
              <TableRow key={endpoint.id}>
                <TableCell>
                  <div className="space-y-1">
                    <div className="font-medium flex items-center gap-1">
                      {endpoint.name}
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <Info className="h-4 w-4 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>{endpoint.description}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <div className="text-xs font-mono text-muted-foreground">{endpoint.path}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {endpoint.methods.map((method) => (
                      <Badge
                        key={method}
                        variant="outline"
                        className={
                          method === "GET"
                            ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                            : method === "POST"
                              ? "bg-green-500/10 text-green-500 border-green-500/20"
                              : method === "PUT"
                                ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                : "bg-red-500/10 text-red-500 border-red-500/20"
                        }
                      >
                        {method}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{endpoint.version}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={endpoint.status === "stable" ? "success" : "secondary"}>{endpoint.status}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <ExternalLink className="h-4 w-4" />
                    <span className="sr-only">View documentation</span>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
