import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, Info } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

export function HierarchyOverview() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Hierarchical Agent Structure</CardTitle>
            <CardDescription>AI CEO and C-suite orchestration</CardDescription>
          </div>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Agent
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center space-y-6">
          {/* Hierarchy Diagram */}
          <div className="w-full max-w-4xl p-6 bg-muted/50 rounded-lg border border-dashed">
            <div className="flex flex-col items-center">
              {/* CEO Level */}
              <div className="mb-8">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="relative">
                        <div className="h-20 w-64 rounded-lg bg-primary/20 border-2 border-primary flex items-center justify-center">
                          <div className="text-center">
                            <Badge className="mb-1 bg-primary">AI CEO</Badge>
                            <div className="text-sm font-medium">Central Orchestrator</div>
                            <div className="text-xs text-muted-foreground">Coordinates all agent activities</div>
                          </div>
                        </div>
                        <div className="absolute -right-2 -top-2">
                          <Badge variant="outline" className="bg-background">
                            <Info className="h-3 w-3 mr-1" />
                            HITL
                          </Badge>
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Human-in-the-loop oversight for critical decisions</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              {/* Connecting Line */}
              <div className="h-8 w-0.5 bg-border"></div>

              {/* C-Suite Level */}
              <div className="grid grid-cols-4 gap-4 mb-8">
                {[
                  { title: "AI CTO", desc: "Technology", color: "bg-blue-100 dark:bg-blue-900 border-blue-400" },
                  { title: "AI CFO", desc: "Finance", color: "bg-green-100 dark:bg-green-900 border-green-400" },
                  { title: "AI COO", desc: "Operations", color: "bg-amber-100 dark:bg-amber-900 border-amber-400" },
                  { title: "AI CMO", desc: "Marketing", color: "bg-purple-100 dark:bg-purple-900 border-purple-400" },
                ].map((exec, i) => (
                  <div key={i} className={`h-16 w-40 rounded-lg ${exec.color} border flex items-center justify-center`}>
                    <div className="text-center">
                      <div className="text-sm font-medium">{exec.title}</div>
                      <div className="text-xs text-muted-foreground">{exec.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Connecting Lines */}
              <div className="grid grid-cols-4 gap-4 w-full max-w-4xl mb-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex justify-center">
                    <div className="h-8 w-0.5 bg-border"></div>
                  </div>
                ))}
              </div>

              {/* Department Level */}
              <div className="grid grid-cols-4 gap-4">
                {[
                  { title: "Dev Team", count: 6 },
                  { title: "Finance Team", count: 3 },
                  { title: "Ops Team", count: 5 },
                  { title: "Marketing Team", count: 4 },
                ].map((team, i) => (
                  <div
                    key={i}
                    className="h-14 w-40 rounded-lg bg-muted border border-dashed flex items-center justify-center"
                  >
                    <div className="text-center">
                      <div className="text-sm font-medium">{team.title}</div>
                      <div className="text-xs text-muted-foreground">{team.count} Agents</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Key Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 w-full">
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">1</div>
              <div className="text-sm text-muted-foreground">AI CEO</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">4</div>
              <div className="text-sm text-muted-foreground">C-Suite Agents</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">18</div>
              <div className="text-sm text-muted-foreground">Department Agents</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold">5</div>
              <div className="text-sm text-muted-foreground">Cross-Functional Pods</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
