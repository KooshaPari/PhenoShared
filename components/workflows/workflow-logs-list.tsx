import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Eye, Download } from "lucide-react"

// Mock workflow execution log data
const workflowLogs = [
  {
    id: "WF-1001",
    workflow: "Data Analysis Pipeline",
    startTime: "2023-06-15T14:30:00Z",
    endTime: "2023-06-15T14:45:18Z",
    duration: "15m 18s",
    status: "completed",
    agents: ["Research Agent", "Data Processor"],
    initiator: "Scheduled",
  },
  {
    id: "WF-1002",
    workflow: "Code Review Process",
    startTime: "2023-06-15T15:00:00Z",
    endTime: "2023-06-15T15:22:45Z",
    duration: "22m 45s",
    status: "completed",
    agents: ["Code Generator", "QA Tester"],
    initiator: "Manual",
  },
  {
    id: "WF-1003",
    workflow: "Content Generation",
    startTime: "2023-06-15T16:15:00Z",
    endTime: null,
    duration: "Running",
    status: "running",
    agents: ["Research Agent", "Content Writer"],
    initiator: "API",
  },
  {
    id: "WF-1004",
    workflow: "Deployment Pipeline",
    startTime: "2023-06-15T12:10:00Z",
    endTime: "2023-06-15T12:15:30Z",
    duration: "5m 30s",
    status: "failed",
    agents: ["Code Generator", "Deployment Agent"],
    initiator: "Manual",
  },
  {
    id: "WF-1005",
    workflow: "Data Analysis Pipeline",
    startTime: "2023-06-14T09:30:00Z",
    endTime: "2023-06-14T09:48:22Z",
    duration: "18m 22s",
    status: "completed",
    agents: ["Research Agent", "Data Processor"],
    initiator: "Scheduled",
  },
  {
    id: "WF-1006",
    workflow: "Bug Triage Workflow",
    startTime: "2023-06-14T11:45:00Z",
    endTime: "2023-06-14T12:30:15Z",
    duration: "45m 15s",
    status: "completed",
    agents: ["QA Tester", "Code Generator"],
    initiator: "Manual",
  },
  {
    id: "WF-1007",
    workflow: "Customer Support Routing",
    startTime: "2023-06-14T14:20:00Z",
    endTime: "2023-06-14T14:22:10Z",
    duration: "2m 10s",
    status: "cancelled",
    agents: ["Support Agent"],
    initiator: "API",
  },
  {
    id: "WF-1008",
    workflow: "Content Generation",
    startTime: "2023-06-13T10:00:00Z",
    endTime: "2023-06-13T10:35:45Z",
    duration: "35m 45s",
    status: "completed",
    agents: ["Research Agent", "Content Writer"],
    initiator: "Scheduled",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string | null) => {
  if (!timestamp) return "—"
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function WorkflowLogsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Workflow Execution Logs</CardTitle>
        <CardDescription>Recent workflow executions and their status</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Workflow</TableHead>
              <TableHead>Start Time</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Initiator</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workflowLogs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="font-medium">{log.id}</TableCell>
                <TableCell>{log.workflow}</TableCell>
                <TableCell>{formatTimestamp(log.startTime)}</TableCell>
                <TableCell>{log.duration}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      log.status === "completed"
                        ? "success"
                        : log.status === "running"
                          ? "default"
                          : log.status === "failed"
                            ? "destructive"
                            : "secondary"
                    }
                  >
                    {log.status}
                  </Badge>
                </TableCell>
                <TableCell>{log.initiator}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon">
                      <Eye className="h-4 w-4" />
                      <span className="sr-only">View details</span>
                    </Button>
                    <Button variant="ghost" size="icon">
                      <Download className="h-4 w-4" />
                      <span className="sr-only">Download logs</span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-muted-foreground">Showing 8 of 24 executions</div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled>
              Previous
            </Button>
            <Button variant="outline" size="sm">
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
