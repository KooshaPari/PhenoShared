import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface AgentIntegrationsProps {
  agent: any
}

// Mock integration data
const connectedIntegrations = [
  {
    id: "1",
    name: "Database",
    type: "data",
    status: "active",
    description: "Access to the main database for data retrieval and storage",
    permissions: ["read", "write"],
  },
  {
    id: "2",
    name: "Web Browser",
    type: "tool",
    status: "active",
    description: "Web browsing capabilities for research and data collection",
    permissions: ["read"],
  },
  {
    id: "3",
    name: "Document Parser",
    type: "tool",
    status: "active",
    description: "Parse and extract information from various document formats",
    permissions: ["read"],
  },
]

const availableIntegrations = [
  {
    id: "4",
    name: "Email Service",
    type: "communication",
    description: "Send and receive emails for automated communication",
  },
  {
    id: "5",
    name: "Slack",
    type: "communication",
    description: "Post messages and notifications to Slack channels",
  },
  {
    id: "6",
    name: "GitHub",
    type: "development",
    description: "Access repositories, issues, and pull requests",
  },
  {
    id: "7",
    name: "Google Drive",
    type: "storage",
    description: "Access and manage files in Google Drive",
  },
  {
    id: "8",
    name: "Salesforce",
    type: "crm",
    description: "Access customer data and manage relationships",
  },
]

export function AgentIntegrations({ agent }: AgentIntegrationsProps) {
  return (
    <Tabs defaultValue="connected" className="space-y-4">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="connected">Connected</TabsTrigger>
        <TabsTrigger value="available">Available</TabsTrigger>
      </TabsList>

      <TabsContent value="connected">
        <div className="space-y-4">
          {connectedIntegrations.map((integration) => (
            <Card key={integration.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{integration.name}</CardTitle>
                    <CardDescription>{integration.description}</CardDescription>
                  </div>
                  <Badge variant={integration.status === "active" ? "success" : "secondary"}>
                    {integration.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="text-sm font-medium mb-1">Type</div>
                    <Badge variant="outline" className="capitalize">
                      {integration.type}
                    </Badge>
                  </div>

                  <div>
                    <div className="text-sm font-medium mb-1">Permissions</div>
                    <div className="flex gap-2">
                      {integration.permissions.map((permission) => (
                        <Badge key={permission} variant="secondary" className="capitalize">
                          {permission}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between space-y-0">
                    <div className="space-y-0.5">
                      <Label htmlFor={`active-${integration.id}`}>Active Status</Label>
                      <p className="text-xs text-muted-foreground">Enable or disable this integration</p>
                    </div>
                    <Switch id={`active-${integration.id}`} defaultChecked={integration.status === "active"} />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline">Configure</Button>
                    <Button variant="destructive">Disconnect</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="available">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableIntegrations.map((integration) => (
              <Card key={integration.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">{integration.name}</CardTitle>
                  <CardDescription>{integration.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <div className="text-sm font-medium mb-1">Type</div>
                      <Badge variant="outline" className="capitalize">
                        {integration.type}
                      </Badge>
                    </div>
                    <Button className="w-full">Connect</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}
