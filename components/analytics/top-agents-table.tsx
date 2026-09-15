import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"

type AgentPerformance = {
  id: string
  name: string
  type: string
  tasks: number
  efficiency: number
  status: "excellent" | "good" | "average"
}

const topAgents: AgentPerformance[] = [
  {
    id: "1",
    name: "Research Agent",
    type: "Data Analysis",
    tasks: 245,
    efficiency: 96,
    status: "excellent",
  },
  {
    id: "2",
    name: "Code Generator",
    type: "Development",
    tasks: 189,
    efficiency: 92,
    status: "excellent",
  },
  {
    id: "3",
    name: "Content Writer",
    type: "Content Creation",
    tasks: 176,
    efficiency: 88,
    status: "good",
  },
  {
    id: "4",
    name: "QA Tester",
    type: "Quality Assurance",
    tasks: 154,
    efficiency: 85,
    status: "good",
  },
  {
    id: "5",
    name: "Deployment Agent",
    type: "DevOps",
    tasks: 132,
    efficiency: 79,
    status: "average",
  },
]

export function TopAgentsTable() {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Top Performing Agents</CardTitle>
        <CardDescription>Agents with highest task completion</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {topAgents.map((agent) => (
            <div key={agent.id} className="flex items-center gap-4">
              <Avatar className="h-9 w-9">
                <AvatarImage src={`/placeholder.svg?height=36&width=36`} alt={agent.name} />
                <AvatarFallback>{agent.name.substring(0, 2)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium leading-none">{agent.name}</p>
                  <Badge
                    variant={
                      agent.status === "excellent" ? "success" : agent.status === "good" ? "default" : "secondary"
                    }
                  >
                    {agent.efficiency}%
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{agent.type}</p>
                  <p className="text-xs text-muted-foreground">{agent.tasks} tasks</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
