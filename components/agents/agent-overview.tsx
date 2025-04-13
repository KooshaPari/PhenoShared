import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface AgentOverviewProps {
  agent: any
}

export function AgentOverview({ agent }: AgentOverviewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Agent Information</CardTitle>
            <CardDescription>Detailed information about this agent</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Created</h3>
                  <p>{agent.created}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Last Active</h3>
                  <p>{agent.lastActive}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Version</h3>
                  <p>{agent.version}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Owner</h3>
                  <p>{agent.owner}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Capabilities</h3>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {agent.capabilities.map((capability: string) => (
                      <Badge key={capability} variant="secondary">
                        {capability}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Integrations</h3>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {agent.integrations.map((integration: string) => (
                      <Badge key={integration} variant="outline">
                        {integration}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest actions performed by this agent</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                {
                  id: "1",
                  action: "Completed data analysis task",
                  details: "Analyzed 2,500 data points from customer feedback survey",
                  time: "2 minutes ago",
                  status: "success",
                },
                {
                  id: "2",
                  action: "Generated insights report",
                  details: "Created 15-page report on market trends",
                  time: "1 hour ago",
                  status: "success",
                },
                {
                  id: "3",
                  action: "Encountered API rate limit",
                  details: "External API rate limit reached during data collection",
                  time: "3 hours ago",
                  status: "warning",
                },
                {
                  id: "4",
                  action: "Updated knowledge base",
                  details: "Added 150 new entries to the knowledge base",
                  time: "5 hours ago",
                  status: "success",
                },
              ].map((activity) => (
                <div key={activity.id} className="flex items-start gap-4">
                  <div className="mt-0.5">
                    <Badge
                      variant={
                        activity.status === "success"
                          ? "success"
                          : activity.status === "warning"
                            ? "warning"
                            : "destructive"
                      }
                      className="w-2 h-2 p-0 rounded-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium">{activity.action}</p>
                    <p className="text-sm text-muted-foreground">{activity.details}</p>
                    <p className="text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Performance Summary</CardTitle>
            <CardDescription>Current performance metrics</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Task Completion Rate</h3>
                <span className="text-sm">94%</span>
              </div>
              <Progress value={94} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Accuracy</h3>
                <span className="text-sm">87%</span>
              </div>
              <Progress value={87} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Response Time</h3>
                <span className="text-sm">1.2s</span>
              </div>
              <Progress value={80} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Resource Usage</h3>
                <span className="text-sm">65%</span>
              </div>
              <Progress value={65} className="h-2" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Related Agents</CardTitle>
            <CardDescription>Agents that work with this one</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { id: "1", name: "Orchestrator", role: "Coordinator" },
                { id: "2", name: "Content Writer", role: "Content Creation" },
                { id: "3", name: "QA Tester", role: "Quality Assurance" },
              ].map((relatedAgent) => (
                <div key={relatedAgent.id} className="flex items-center gap-4">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={`/placeholder.svg?height=32&width=32`} alt={relatedAgent.name} />
                    <AvatarFallback>{relatedAgent.name.substring(0, 2)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{relatedAgent.name}</p>
                    <p className="text-xs text-muted-foreground">{relatedAgent.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
