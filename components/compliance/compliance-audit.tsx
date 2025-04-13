import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { FileCheck, AlertTriangle, Info, CheckCircle2 } from "lucide-react"

// Mock audit logs
const auditLogs = [
  {
    id: "log_1",
    timestamp: "2023-06-16T14:30:00Z",
    type: "warning",
    message: "Data retention policy violation detected in knowledge base",
    user: "System",
    details: "3 documents exceeded retention period",
  },
  {
    id: "log_2",
    timestamp: "2023-06-16T12:15:00Z",
    type: "info",
    message: "Compliance scan completed",
    user: "System",
    details: "92% compliance rate detected",
  },
  {
    id: "log_3",
    timestamp: "2023-06-16T10:45:00Z",
    type: "success",
    message: "Privacy policy updated and approved",
    user: "Admin User",
    details: "Version 2.3 published",
  },
  {
    id: "log_4",
    timestamp: "2023-06-15T16:30:00Z",
    type: "warning",
    message: "Unauthorized access attempt detected",
    user: "System",
    details: "IP: 192.168.1.105",
  },
  {
    id: "log_5",
    timestamp: "2023-06-15T14:20:00Z",
    type: "info",
    message: "New access control policy draft created",
    user: "Security Officer",
    details: "Awaiting review",
  },
  {
    id: "log_6",
    timestamp: "2023-06-15T11:10:00Z",
    type: "success",
    message: "Audit logging policy compliance verified",
    user: "System",
    details: "All systems compliant",
  },
  {
    id: "log_7",
    timestamp: "2023-06-15T09:45:00Z",
    type: "warning",
    message: "Access control policy violation detected",
    user: "System",
    details: "User permissions exceed role requirements",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function ComplianceAudit() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Logs</CardTitle>
        <CardDescription>Recent compliance and governance activities</CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex gap-4 pb-4 border-b">
                <div className="mt-0.5">
                  {log.type === "warning" ? (
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                  ) : log.type === "info" ? (
                    <Info className="h-5 w-5 text-blue-500" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{log.message}</p>
                    <Badge
                      variant={log.type === "warning" ? "destructive" : log.type === "info" ? "secondary" : "success"}
                    >
                      {log.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{log.details}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatTimestamp(log.timestamp)}</span>
                    <span>•</span>
                    <span>By: {log.user}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
        <div className="flex justify-between mt-4">
          <Button variant="outline">View All Logs</Button>
          <Button>
            <FileCheck className="mr-2 h-4 w-4" />
            Run Compliance Scan
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
