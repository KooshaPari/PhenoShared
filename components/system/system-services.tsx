import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"

// Mock services data
const services = [
  {
    id: "1",
    name: "Agent Orchestration Service",
    status: "operational",
    uptime: "99.98%",
    load: 42,
  },
  {
    id: "2",
    name: "Knowledge Base Service",
    status: "operational",
    uptime: "99.95%",
    load: 38,
  },
  {
    id: "3",
    name: "Model Inference API",
    status: "degraded",
    uptime: "98.75%",
    load: 78,
  },
  {
    id: "4",
    name: "Authentication Service",
    status: "operational",
    uptime: "100.00%",
    load: 25,
  },
  {
    id: "5",
    name: "Storage Service",
    status: "operational",
    uptime: "99.99%",
    load: 56,
  },
  {
    id: "6",
    name: "Analytics Pipeline",
    status: "outage",
    uptime: "95.20%",
    load: 0,
  },
]

export function SystemServices() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="space-y-1">
          <CardTitle>Services Status</CardTitle>
          <CardDescription>Current status of system services</CardDescription>
        </div>
        <Button variant="outline" size="sm">
          Restart All
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {services.map((service) => (
            <div key={service.id} className="flex flex-col space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${
                      service.status === "operational"
                        ? "bg-green-500"
                        : service.status === "degraded"
                          ? "bg-amber-500"
                          : "bg-destructive"
                    }`}
                  />
                  <span className="font-medium">{service.name}</span>
                </div>
                <Badge
                  variant={
                    service.status === "operational"
                      ? "success"
                      : service.status === "degraded"
                        ? "warning"
                        : "destructive"
                  }
                >
                  {service.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Uptime: {service.uptime}</span>
                <span>Load: {service.load}%</span>
              </div>
              <Progress
                value={service.load}
                className={`h-1.5 ${
                  service.load > 75 ? "bg-red-200" : service.load > 50 ? "bg-amber-200" : "bg-green-200"
                }`}
              />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
