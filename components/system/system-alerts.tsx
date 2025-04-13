import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react"

// Mock alerts data
const alerts = [
  {
    id: "1",
    type: "error",
    message: "Database connection failure",
    details: "Primary database connection lost at 14:32. Failover activated.",
    time: "15 minutes ago",
    resolved: false,
  },
  {
    id: "2",
    type: "warning",
    message: "High memory usage detected",
    details: "Memory usage exceeded 80% threshold for over 10 minutes.",
    time: "45 minutes ago",
    resolved: false,
  },
  {
    id: "3",
    type: "info",
    message: "System update scheduled",
    details: "Scheduled maintenance on June 20, 2023 at 02:00 UTC.",
    time: "2 hours ago",
    resolved: false,
  },
  {
    id: "4",
    type: "success",
    message: "Backup completed successfully",
    details: "Daily backup completed. 2.4GB of data backed up.",
    time: "3 hours ago",
    resolved: true,
  },
  {
    id: "5",
    type: "error",
    message: "API rate limit exceeded",
    details: "External API rate limit reached. Some requests may fail.",
    time: "4 hours ago",
    resolved: true,
  },
]

export function SystemAlerts() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="space-y-1">
          <CardTitle>System Alerts</CardTitle>
          <CardDescription>Recent alerts and notifications</CardDescription>
        </div>
        <Button variant="outline" size="sm">
          View All
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`flex items-start space-x-4 rounded-md border p-4 ${alert.resolved ? "opacity-60" : ""}`}
            >
              <div className="mt-0.5">
                {alert.type === "error" ? (
                  <XCircle className="h-5 w-5 text-destructive" />
                ) : alert.type === "warning" ? (
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                ) : alert.type === "info" ? (
                  <Info className="h-5 w-5 text-blue-500" />
                ) : (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                )}
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{alert.message}</p>
                  <Badge
                    variant={alert.resolved ? "outline" : alert.type === "error" ? "destructive" : "default"}
                    className="ml-2"
                  >
                    {alert.resolved ? "Resolved" : "Active"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{alert.details}</p>
                <p className="text-xs text-muted-foreground">{alert.time}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
