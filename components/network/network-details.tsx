import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function NetworkDetails() {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Network Details</CardTitle>
        <CardDescription>Select a node to view details</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="connections">Connections</TabsTrigger>
            <TabsTrigger value="logs">Logs</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="space-y-4 mt-4">
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Network Summary</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Total Nodes</span>
                  <span className="font-medium">9</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Total Links</span>
                  <span className="font-medium">10</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Active Agents</span>
                  <span className="font-medium">5</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Services</span>
                  <span className="font-medium">3</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium">Status</h3>
              <div className="flex flex-wrap gap-2">
                <Badge variant="default">5 Online</Badge>
                <Badge variant="secondary">1 Offline</Badge>
                <Badge variant="destructive">1 Error</Badge>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium">Most Active</h3>
              <div className="space-y-2">
                <div className="text-sm">Orchestrator (15 connections)</div>
                <div className="text-sm">Code Generator (8 connections)</div>
                <div className="text-sm">Research Agent (6 connections)</div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="connections" className="mt-4">
            <p className="text-sm text-muted-foreground">Select a node in the visualization to see its connections.</p>
          </TabsContent>

          <TabsContent value="logs" className="mt-4">
            <p className="text-sm text-muted-foreground">Select a node in the visualization to see its logs.</p>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
