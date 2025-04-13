import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, Server, Plug, Workflow, Bot, Users, ArrowUpDown } from "lucide-react"

export function MCPOverview() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>MCP Architecture Overview</CardTitle>
            <CardDescription>Model Context Protocol integration layer</CardDescription>
          </div>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Connection
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center space-y-6">
          {/* Architecture Diagram */}
          <div className="w-full max-w-3xl p-6 bg-muted/50 rounded-lg border border-dashed">
            <div className="grid grid-cols-3 gap-4">
              {/* Top Layer - Tools & Data Sources */}
              <div className="col-span-3 flex justify-around">
                <div className="flex flex-col items-center">
                  <div className="h-16 w-16 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center mb-2">
                    <Server className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                  </div>
                  <span className="text-sm font-medium">Data Sources</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="h-16 w-16 rounded-lg bg-purple-100 dark:bg-purple-900 flex items-center justify-center mb-2">
                    <Plug className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                  </div>
                  <span className="text-sm font-medium">Tools</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="h-16 w-16 rounded-lg bg-green-100 dark:bg-green-900 flex items-center justify-center mb-2">
                    <Workflow className="h-8 w-8 text-green-600 dark:text-green-400" />
                  </div>
                  <span className="text-sm font-medium">Workflows</span>
                </div>
              </div>

              {/* Middle Layer - MCP */}
              <div className="col-span-3 flex justify-center my-4">
                <div className="h-20 w-full max-w-md rounded-lg bg-primary/20 border border-primary flex items-center justify-center">
                  <div className="text-center">
                    <Badge className="mb-1 bg-primary">MCP</Badge>
                    <div className="text-sm font-medium">Model Context Protocol</div>
                    <div className="text-xs text-muted-foreground">Universal Integration Layer</div>
                  </div>
                </div>
              </div>

              {/* Bottom Layer - Agents */}
              <div className="col-span-3 flex justify-around">
                <div className="flex flex-col items-center">
                  <div className="h-16 w-16 rounded-lg bg-amber-100 dark:bg-amber-900 flex items-center justify-center mb-2">
                    <Bot className="h-8 w-8 text-amber-600 dark:text-amber-400" />
                  </div>
                  <span className="text-sm font-medium">Specialized Agents</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="h-16 w-16 rounded-lg bg-red-100 dark:bg-red-900 flex items-center justify-center mb-2">
                    <ArrowUpDown className="h-8 w-8 text-red-600 dark:text-red-400" />
                  </div>
                  <span className="text-sm font-medium">Orchestration</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="h-16 w-16 rounded-lg bg-cyan-100 dark:bg-cyan-900 flex items-center justify-center mb-2">
                    <Users className="h-8 w-8 text-cyan-600 dark:text-cyan-400" />
                  </div>
                  <span className="text-sm font-medium">Human Oversight</span>
                </div>
              </div>
            </div>
          </div>

          {/* Key Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">8</div>
              <div className="text-sm text-muted-foreground">MCP Servers</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">24</div>
              <div className="text-sm text-muted-foreground">Connected Agents</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">42</div>
              <div className="text-sm text-muted-foreground">Active Tools</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
