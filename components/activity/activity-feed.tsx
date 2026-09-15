import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

type ActivityItem = {
  id: string
  agent: string
  action: string
  details: string
  time: string
  status: "success" | "warning" | "error" | "info"
  avatar: string
}

const activities: ActivityItem[] = [
  {
    id: "1",
    agent: "Research Agent",
    action: "Completed data analysis task",
    details: "Analyzed 2,500 data points from customer feedback survey",
    time: "2 minutes ago",
    status: "success",
    avatar: "RA",
  },
  {
    id: "2",
    agent: "Code Generator",
    action: "Created new API endpoint",
    details: "Generated REST API for user authentication with OAuth2",
    time: "15 minutes ago",
    status: "success",
    avatar: "CG",
  },
  {
    id: "3",
    agent: "System",
    action: "Resource allocation updated",
    details: "Increased memory allocation for Research Agent by 2GB",
    time: "25 minutes ago",
    status: "info",
    avatar: "SY",
  },
  {
    id: "4",
    agent: "Orchestrator",
    action: "Assigned new task to Research Agent",
    details: "Task #4582: Analyze competitor product features",
    time: "32 minutes ago",
    status: "info",
    avatar: "OR",
  },
  {
    id: "5",
    agent: "QA Tester",
    action: "Found critical bug in workflow",
    details: "Error in data validation causing incorrect results in financial calculations",
    time: "1 hour ago",
    status: "error",
    avatar: "QA",
  },
  {
    id: "6",
    agent: "Content Writer",
    action: "Generated blog post draft",
    details: "Created 1,500 word article on 'AI in Healthcare'",
    time: "1.5 hours ago",
    status: "success",
    avatar: "CW",
  },
  {
    id: "7",
    agent: "Deployment Agent",
    action: "Deployed new version to staging",
    details: "Version 2.4.0 deployed to staging environment",
    time: "2 hours ago",
    status: "warning",
    avatar: "DA",
  },
  {
    id: "8",
    agent: "User",
    action: "Modified agent configuration",
    details: "Updated permissions for Code Generator agent",
    time: "3 hours ago",
    status: "info",
    avatar: "US",
  },
  {
    id: "9",
    agent: "Security Agent",
    action: "Detected unusual access pattern",
    details: "Multiple failed login attempts from IP 192.168.1.105",
    time: "4 hours ago",
    status: "warning",
    avatar: "SA",
  },
  {
    id: "10",
    agent: "Research Agent",
    action: "Completed market analysis",
    details: "Generated report on market trends for Q2 2023",
    time: "5 hours ago",
    status: "success",
    avatar: "RA",
  },
]

export function ActivityFeed() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Feed</CardTitle>
        <CardDescription>Recent activities from your agent ecosystem</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {activities.map((activity) => (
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
                        ? "success"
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
                <p className="text-sm font-medium">{activity.action}</p>
                <p className="text-sm text-muted-foreground">{activity.details}</p>
                <p className="text-xs text-muted-foreground">{activity.time}</p>
              </div>
            </div>
          ))}
          <div className="flex justify-center">
            <Button variant="outline">Load More</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
