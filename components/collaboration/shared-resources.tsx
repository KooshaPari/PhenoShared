import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Bot, Workflow, Database, Users, Lock } from "lucide-react"

// Mock shared resources data
const sharedAgents = [
  {
    id: "agent_1",
    name: "Customer Support Agent",
    type: "Support",
    sharedWith: ["Sarah Williams", "Michael Brown", "Emily Davis"],
    permissions: "edit",
    lastModified: "2023-06-15T14:30:00Z",
  },
  {
    id: "agent_2",
    name: "Data Analysis Agent",
    type: "Analytics",
    sharedWith: ["Michael Brown", "David Wilson"],
    permissions: "view",
    lastModified: "2023-06-14T11:15:00Z",
  },
  {
    id: "agent_3",
    name: "Content Generation Agent",
    type: "Creative",
    sharedWith: ["Sarah Williams", "Emily Davis"],
    permissions: "edit",
    lastModified: "2023-06-13T09:45:00Z",
  },
]

const sharedWorkflows = [
  {
    id: "workflow_1",
    name: "Customer Onboarding",
    type: "Process",
    sharedWith: ["Sarah Williams", "Emily Davis"],
    permissions: "edit",
    lastModified: "2023-06-15T16:20:00Z",
  },
  {
    id: "workflow_2",
    name: "Data Processing Pipeline",
    type: "Analytics",
    sharedWith: ["Michael Brown", "David Wilson"],
    permissions: "edit",
    lastModified: "2023-06-14T10:30:00Z",
  },
  {
    id: "workflow_3",
    name: "Content Approval",
    type: "Process",
    sharedWith: ["Sarah Williams", "Emily Davis"],
    permissions: "view",
    lastModified: "2023-06-12T14:45:00Z",
  },
]

const sharedKnowledge = [
  {
    id: "knowledge_1",
    name: "Product Documentation",
    type: "Documentation",
    sharedWith: ["All Team Members"],
    permissions: "view",
    lastModified: "2023-06-15T11:30:00Z",
  },
  {
    id: "knowledge_2",
    name: "Customer Data",
    type: "Data",
    sharedWith: ["Sarah Williams", "Michael Brown"],
    permissions: "edit",
    lastModified: "2023-06-14T09:15:00Z",
  },
  {
    id: "knowledge_3",
    name: "Marketing Materials",
    type: "Content",
    sharedWith: ["Emily Davis", "David Wilson"],
    permissions: "edit",
    lastModified: "2023-06-13T15:45:00Z",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function SharedResources() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Shared Resources</CardTitle>
        <CardDescription>Resources shared with your team</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="agents">
          <TabsList className="grid grid-cols-3 mb-4">
            <TabsTrigger value="agents">Agents</TabsTrigger>
            <TabsTrigger value="workflows">Workflows</TabsTrigger>
            <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
          </TabsList>
          <TabsContent value="agents" className="space-y-4">
            {sharedAgents.map((agent) => (
              <div key={agent.id} className="border rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      <Bot className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium">{agent.name}</div>
                      <div className="text-sm text-muted-foreground">Type: {agent.type}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Users className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          Shared with {agent.sharedWith.length} members
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {agent.permissions === "edit" ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                            <Lock className="mr-1 h-3 w-3" /> Edit Access
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
                            <Lock className="mr-1 h-3 w-3" /> View Access
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          Modified: {formatTimestamp(agent.lastModified)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    Manage
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" className="w-full">
              View All Shared Agents
            </Button>
          </TabsContent>
          <TabsContent value="workflows" className="space-y-4">
            {sharedWorkflows.map((workflow) => (
              <div key={workflow.id} className="border rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      <Workflow className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium">{workflow.name}</div>
                      <div className="text-sm text-muted-foreground">Type: {workflow.type}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Users className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          Shared with {workflow.sharedWith.length} members
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {workflow.permissions === "edit" ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                            <Lock className="mr-1 h-3 w-3" /> Edit Access
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
                            <Lock className="mr-1 h-3 w-3" /> View Access
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          Modified: {formatTimestamp(workflow.lastModified)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    Manage
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" className="w-full">
              View All Shared Workflows
            </Button>
          </TabsContent>
          <TabsContent value="knowledge" className="space-y-4">
            {sharedKnowledge.map((knowledge) => (
              <div key={knowledge.id} className="border rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      <Database className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium">{knowledge.name}</div>
                      <div className="text-sm text-muted-foreground">Type: {knowledge.type}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Users className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          Shared with {knowledge.sharedWith.join(", ")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {knowledge.permissions === "edit" ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                            <Lock className="mr-1 h-3 w-3" /> Edit Access
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
                            <Lock className="mr-1 h-3 w-3" /> View Access
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          Modified: {formatTimestamp(knowledge.lastModified)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    Manage
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" className="w-full">
              View All Shared Knowledge
            </Button>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
