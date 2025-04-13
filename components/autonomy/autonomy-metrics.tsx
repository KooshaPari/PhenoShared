import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

type MetricItem = {
  id: string
  name: string
  value: number
  target: number
  trend: "up" | "down" | "stable"
  status: "good" | "warning" | "critical"
}

const metrics: MetricItem[] = [
  {
    id: "1",
    name: "Human Intervention Rate",
    value: 15,
    target: 10,
    trend: "down",
    status: "warning",
  },
  {
    id: "2",
    name: "Decision Confidence",
    value: 87,
    target: 90,
    trend: "up",
    status: "good",
  },
  {
    id: "3",
    name: "Escalation Frequency",
    value: 8,
    target: 5,
    trend: "down",
    status: "warning",
  },
  {
    id: "4",
    name: "Task Completion Rate",
    value: 94,
    target: 95,
    trend: "stable",
    status: "good",
  },
  {
    id: "5",
    name: "Error Rate",
    value: 3,
    target: 2,
    trend: "down",
    status: "good",
  },
]

export function AutonomyMetrics() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Autonomy Metrics</CardTitle>
        <CardDescription>Performance metrics for agent autonomy</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {metrics.map((metric) => (
            <div key={metric.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-medium text-sm">{metric.name}</div>
                <Badge
                  variant={
                    metric.status === "good" ? "success" : metric.status === "warning" ? "warning" : "destructive"
                  }
                >
                  {metric.value}%{metric.trend === "up" ? " ↑" : metric.trend === "down" ? " ↓" : " →"}
                </Badge>
              </div>
              <Progress
                value={metric.value}
                className="h-2"
                indicatorClassName={
                  metric.status === "good"
                    ? "bg-success"
                    : metric.status === "warning"
                      ? "bg-warning"
                      : "bg-destructive"
                }
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Current: {metric.value}%</span>
                <span>Target: {metric.target}%</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
