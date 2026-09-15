import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

type Resource = {
  id: string
  name: string
  usage: number
  limit: string
}

const resources: Resource[] = [
  {
    id: "1",
    name: "CPU",
    usage: 68,
    limit: "8 cores",
  },
  {
    id: "2",
    name: "Memory",
    usage: 42,
    limit: "16 GB",
  },
  {
    id: "3",
    name: "API Rate",
    usage: 85,
    limit: "1000 req/min",
  },
]

export function ResourceUtilization() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resource Utilization</CardTitle>
        <CardDescription>System resource usage</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {resources.map((resource) => (
            <div key={resource.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-medium text-sm">{resource.name}</div>
                <div className="text-sm text-muted-foreground">
                  {resource.usage}% of {resource.limit}
                </div>
              </div>
              <Progress
                value={resource.usage}
                className="h-2"
                indicatorClassName={
                  resource.usage > 80 ? "bg-destructive" : resource.usage > 60 ? "bg-warning" : "bg-primary"
                }
              />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
