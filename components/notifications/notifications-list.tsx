import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

// Mock notification data
const notifications = [
  {
    id: "1",
    title: "Workflow Completed",
    message: "Data Analysis Pipeline has completed successfully",
    time: "2 minutes ago",
    read: false,
    type: "workflow",
  },
  {
    id: "2",
    title: "Agent Status Change",
    message: "Research Agent is now offline",
    time: "15 minutes ago",
    read: false,
    type: "agent",
  },
  {
    id: "3",
    title: "System Alert",
    message: "High CPU usage detected on MCP Server",
    time: "30 minutes ago",
    read: false,
    type: "system",
  },
  {
    id: "4",
    title: "New User Joined",
    message: "Casey Kim has joined your organization",
    time: "1 hour ago",
    read: true,
    type: "user",
  },
  {
    id: "5",
    title: "Training Completed",
    message: "Content Writer Enhancement training job completed",
    time: "2 hours ago",
    read: true,
    type: "training",
  },
  {
    id: "6",
    title: "Workflow Failed",
    message: "Deployment Pipeline failed at deployment stage",
    time: "3 hours ago",
    read: true,
    type: "workflow",
  },
  {
    id: "7",
    title: "Integration Connected",
    message: "Successfully connected to Slack integration",
    time: "4 hours ago",
    read: true,
    type: "integration",
  },
  {
    id: "8",
    title: "Resource Warning",
    message: "Storage usage approaching 80% of allocated capacity",
    time: "5 hours ago",
    read: true,
    type: "system",
  },
]

export function NotificationsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Notifications</CardTitle>
        <CardDescription>Stay updated with system events and alerts</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList className="grid grid-cols-4">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">Unread</TabsTrigger>
            <TabsTrigger value="system">System</TabsTrigger>
            <TabsTrigger value="workflows">Workflows</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`p-4 border rounded-lg ${notification.read ? "" : "bg-muted/50 border-primary"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">{notification.title}</h3>
                      {!notification.read && <Badge variant="default">New</Badge>}
                    </div>
                    <p className="text-sm mt-1">{notification.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">{notification.time}</p>
                  </div>
                  <Badge variant="outline">{notification.type}</Badge>
                </div>
              </div>
            ))}
            <div className="flex justify-center">
              <Button variant="outline">Load More</Button>
            </div>
          </TabsContent>

          <TabsContent value="unread" className="space-y-4">
            {notifications
              .filter((notification) => !notification.read)
              .map((notification) => (
                <div key={notification.id} className="p-4 border rounded-lg bg-muted/50 border-primary">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{notification.title}</h3>
                        <Badge variant="default">New</Badge>
                      </div>
                      <p className="text-sm mt-1">{notification.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">{notification.time}</p>
                    </div>
                    <Badge variant="outline">{notification.type}</Badge>
                  </div>
                </div>
              ))}
          </TabsContent>

          <TabsContent value="system" className="space-y-4">
            {notifications
              .filter((notification) => notification.type === "system")
              .map((notification) => (
                <div
                  key={notification.id}
                  className={`p-4 border rounded-lg ${notification.read ? "" : "bg-muted/50 border-primary"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{notification.title}</h3>
                        {!notification.read && <Badge variant="default">New</Badge>}
                      </div>
                      <p className="text-sm mt-1">{notification.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">{notification.time}</p>
                    </div>
                    <Badge variant="outline">{notification.type}</Badge>
                  </div>
                </div>
              ))}
          </TabsContent>

          <TabsContent value="workflows" className="space-y-4">
            {notifications
              .filter((notification) => notification.type === "workflow")
              .map((notification) => (
                <div
                  key={notification.id}
                  className={`p-4 border rounded-lg ${notification.read ? "" : "bg-muted/50 border-primary"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{notification.title}</h3>
                        {!notification.read && <Badge variant="default">New</Badge>}
                      </div>
                      <p className="text-sm mt-1">{notification.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">{notification.time}</p>
                    </div>
                    <Badge variant="outline">{notification.type}</Badge>
                  </div>
                </div>
              ))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
