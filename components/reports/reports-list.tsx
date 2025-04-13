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
import { MoreHorizontal, Eye, Download, RefreshCw, Trash2, Share2 } from "lucide-react"

// Mock report data
const reports = [
  {
    id: "REP-1001",
    name: "Monthly Agent Performance",
    type: "Performance",
    status: "completed",
    created: "2023-06-15T10:30:00Z",
    createdBy: "Admin User",
    format: "PDF",
    size: "2.4 MB",
    scheduled: true,
  },
  {
    id: "REP-1002",
    name: "Resource Utilization Q2",
    type: "Resource",
    status: "completed",
    created: "2023-06-14T15:45:00Z",
    createdBy: "System Admin",
    format: "Excel",
    size: "4.8 MB",
    scheduled: false,
  },
  {
    id: "REP-1003",
    name: "Agent Interaction Analysis",
    type: "Analytics",
    status: "processing",
    created: "2023-06-15T14:20:00Z",
    createdBy: "Data Analyst",
    format: "PDF",
    size: "Pending",
    scheduled: false,
  },
  {
    id: "REP-1004",
    name: "Workflow Efficiency Report",
    type: "Workflow",
    status: "completed",
    created: "2023-06-13T09:15:00Z",
    createdBy: "Admin User",
    format: "PDF",
    size: "1.7 MB",
    scheduled: true,
  },
  {
    id: "REP-1005",
    name: "Security Audit Log",
    type: "Security",
    status: "completed",
    created: "2023-06-12T11:30:00Z",
    createdBy: "Security Officer",
    format: "CSV",
    size: "8.2 MB",
    scheduled: true,
  },
  {
    id: "REP-1006",
    name: "Training Data Quality",
    type: "Training",
    status: "failed",
    created: "2023-06-15T08:45:00Z",
    createdBy: "ML Engineer",
    format: "N/A",
    size: "N/A",
    scheduled: false,
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function ReportsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Generated Reports</CardTitle>
        <CardDescription>View and download your generated reports</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Report Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Format</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports.map((report) => (
              <TableRow key={report.id}>
                <TableCell>
                  <div>
                    <div className="font-medium">{report.name}</div>
                    <div className="text-xs text-muted-foreground">ID: {report.id}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{report.type}</Badge>
                </TableCell>
                <TableCell>
                  <div>
                    <div>{formatTimestamp(report.created)}</div>
                    <div className="text-xs text-muted-foreground">By: {report.createdBy}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      report.status === "completed"
                        ? "success"
                        : report.status === "processing"
                          ? "default"
                          : "destructive"
                    }
                  >
                    {report.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span>{report.format}</span>
                    {report.scheduled && (
                      <Badge variant="secondary" className="text-xs">
                        Scheduled
                      </Badge>
                    )}
                  </div>
                </TableCell>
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
                      <DropdownMenuItem disabled={report.status !== "completed"}>
                        <Eye className="mr-2 h-4 w-4" /> View Report
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={report.status !== "completed"}>
                        <Download className="mr-2 h-4 w-4" /> Download
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Share2 className="mr-2 h-4 w-4" /> Share
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={report.status === "completed"}>
                        <RefreshCw className="mr-2 h-4 w-4" /> Regenerate
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" /> Delete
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
