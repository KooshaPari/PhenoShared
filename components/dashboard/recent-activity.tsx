import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"

type ActivityItem = {
  id: string
  agent: string
  action: string
  time: string
  status: "success" | "warning" | "error" | "info"
  avatar: string
}

const recentActivities: ActivityItem[] = [
  {
    id: "1",
    agent: "Research Agent",
    action: "Completed data analysis task",
    time: "2 minutes ago",
    status: "success",
    avatar: "RA",
  },
  {
    id: "2",
    agent: "Code Generator",
    action: "Created new API endpoint",
    time: "15 minutes ago",
    status: "success",
    avatar: "CG",
  },
  {
    id: "3",
    agent: "Orchestrator",
    action: "Assigned new task to Research Agent",
    time: "32 minutes ago",
    status: "info",
    avatar: "OR",
  },
  {
    id: "4",
    agent: "QA Tester",
    action: "Found critical bug in workflow",
    time: "1 hour ago",
    status: "error",
    avatar: "QA",
  },
  {
    id: "5",
    agent: "Deployment Agent",
    action: "Deployed new version to staging",
    time: "2 hours ago",
    status: "warning",
    avatar: "DA",
  },
]

export function RecentActivity() {
  return (
    <Card className="col-span-1">
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>Latest actions from your agent ecosystem</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {recentActivities.map((activity) => (
            <div key={activity.id} className="flex items-start gap-4">
              <Avatar className="h-9 w-9">
                <AvatarImage src={`/placeholder.svg?height=36&width=36`} alt={activity.agent} />
                <AvatarFallback>{activity.avatar}</AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium leading-none">{activity.agent}</p>
                  <Badge
                    variant={
                      activity.status === "success"
                        ? "default"
                        : activity.status === "warning"
                          ? "warning"
                          : activity.status === "error"
                            ? "destructive"
                            : "secondary"
                    }
                    className="ml-auto"
                  >
                    {activity.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{activity.action}</p>
                <p className="text-xs text-muted-foreground">{activity.time}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
