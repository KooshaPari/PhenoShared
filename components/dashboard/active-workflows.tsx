import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

type Workflow = {
  id: string
  name: string
  progress: number
  status: "running" | "paused" | "completed" | "failed"
}

const workflows: Workflow[] = [
  {
    id: "1",
    name: "Data Analysis Pipeline",
    progress: 75,
    status: "running",
  },
  {
    id: "2",
    name: "Code Review Process",
    progress: 45,
    status: "running",
  },
  {
    id: "3",
    name: "Content Generation",
    progress: 90,
    status: "running",
  },
]

export function ActiveWorkflows() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Workflows</CardTitle>
        <CardDescription>Currently running agent workflows</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {workflows.map((workflow) => (
            <div key={workflow.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-medium text-sm">{workflow.name}</div>
                <div className="text-sm text-muted-foreground">{workflow.progress}%</div>
              </div>
              <Progress value={workflow.progress} className="h-2" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
