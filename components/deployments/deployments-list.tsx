import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Rocket, RotateCcw, FileText, AlertTriangle } from "lucide-react"

// Mock deployments data
const deployments = [
  {
    id: "deploy_1",
    version: "v2.4.0",
    environment: "development",
    status: "success",
    timestamp: "2023-06-16T10:30:00Z",
    deployedBy: "CI/CD Pipeline",
    changes: 12,
    duration: "4m 32s",
  },
  {
    id: "deploy_2",
    version: "v2.4.0",
    environment: "staging",
    status: "in-progress",
    timestamp: "2023-06-16T12:15:00Z",
    deployedBy: "CI/CD Pipeline",
    changes: 12,
    duration: "2m 15s",
  },
  {
    id: "deploy_3",
    version: "v2.3.5",
    environment: "production",
    status: "success",
    timestamp: "2023-06-10T14:20:00Z",
    deployedBy: "Admin User",
    changes: 8,
    duration: "6m 10s",
  },
  {
    id: "deploy_4",
    version: "v2.3.4",
    environment: "production",
    status: "success",
    timestamp: "2023-06-05T09:45:00Z",
    deployedBy: "Admin User",
    changes: 5,
    duration: "5m 45s",
  },
  {
    id: "deploy_5",
    version: "v2.3.3",
    environment: "production",
    status: "failed",
    timestamp: "2023-06-04T16:30:00Z",
    deployedBy: "CI/CD Pipeline",
    changes: 7,
    duration: "3m 20s",
  },
  {
    id: "deploy_6",
    version: "v2.3.2",
    environment: "production",
    status: "success",
    timestamp: "2023-06-01T11:15:00Z",
    deployedBy: "Admin User",
    changes: 10,
    duration: "5m 30s",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function DeploymentsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Deployments</CardTitle>
        <CardDescription>View and manage your deployments</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Environment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Deployed</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deployments.map((deployment) => (
              <TableRow key={deployment.id}>
                <TableCell>
                  <div>
                    <div className="font-medium">{deployment.version}</div>
                    <div className="text-xs text-muted-foreground">{deployment.changes} changes</div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      deployment.environment === "production"
                        ? "default"
                        : deployment.environment === "staging"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {deployment.environment}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {deployment.status === "success" ? (
                      <Badge variant="success">Success</Badge>
                    ) : deployment.status === "in-progress" ? (
                      <Badge>In Progress</Badge>
                    ) : (
                      <Badge variant="destructive">Failed</Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div>
                    <div>{formatTimestamp(deployment.timestamp)}</div>
                    <div className="text-xs text-muted-foreground">By: {deployment.deployedBy}</div>
                  </div>
                </TableCell>
                <TableCell>{deployment.duration}</TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuItem>
                        <FileText className="mr-2 h-4 w-4" /> View Details
                      </DropdownMenuItem>
                      {deployment.status === "failed" && (
                        <DropdownMenuItem>
                          <RotateCcw className="mr-2 h-4 w-4" /> Retry Deployment
                        </DropdownMenuItem>
                      )}
                      {deployment.environment !== "production" && (
                        <DropdownMenuItem>
                          <Rocket className="mr-2 h-4 w-4" /> Promote to Production
                        </DropdownMenuItem>
                      )}
                      {deployment.status === "success" && (
                        <DropdownMenuItem>
                          <RotateCcw className="mr-2 h-4 w-4" /> Rollback
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem>
                        <AlertTriangle className="mr-2 h-4 w-4" /> Report Issue
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
