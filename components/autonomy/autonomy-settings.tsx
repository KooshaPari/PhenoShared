import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Info, Save } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

export function AutonomySettings() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Autonomy Configuration</CardTitle>
            <CardDescription>Configure agent autonomy and human oversight</CardDescription>
          </div>
          <Button>
            <Save className="mr-2 h-4 w-4" />
            Save Changes
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="global">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="global">Global Settings</TabsTrigger>
            <TabsTrigger value="departments">Departments</TabsTrigger>
            <TabsTrigger value="agents">Individual Agents</TabsTrigger>
          </TabsList>

          <TabsContent value="global" className="mt-4 space-y-6">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-medium">Global Autonomy Level</h3>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Sets the default autonomy level for all agents</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <Badge>Supervised Autonomy</Badge>
                </div>
                <Slider defaultValue={[65]} max={100} step={1} className="w-full" />
                <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                  <span>HITL Required</span>
                  <span>Supervised Autonomy</span>
                  <span>Full Autonomy</span>
                </div>
              </div>

              <div className="space-y-4 pt-4">
                <h3 className="text-sm font-medium mb-2">Safety Controls</h3>

                <div className="flex items-center justify-between space-y-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="audit-trails">Audit Trails</Label>
                    <p className="text-xs text-muted-foreground">Record all agent actions and decisions</p>
                  </div>
                  <Switch id="audit-trails" defaultChecked />
                </div>

                <div className="flex items-center justify-between space-y-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="human-approval">Human Approval for Critical Actions</Label>
                    <p className="text-xs text-muted-foreground">Require human approval for high-impact decisions</p>
                  </div>
                  <Switch id="human-approval" defaultChecked />
                </div>

                <div className="flex items-center justify-between space-y-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="auto-escalation">Automatic Escalation</Label>
                    <p className="text-xs text-muted-foreground">Escalate to humans when confidence is low</p>
                  </div>
                  <Switch id="auto-escalation" defaultChecked />
                </div>

                <div className="flex items-center justify-between space-y-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="bias-monitoring">Bias & Fairness Monitoring</Label>
                    <p className="text-xs text-muted-foreground">
                      Monitor and alert on potential bias in agent decisions
                    </p>
                  </div>
                  <Switch id="bias-monitoring" defaultChecked />
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="departments" className="mt-4">
            <div className="space-y-6">
              {[
                { name: "Executive (AI CEO + C-Suite)", level: 50, badge: "HITL Required" },
                { name: "Technology Department", level: 75, badge: "Supervised Autonomy" },
                { name: "Finance Department", level: 40, badge: "HITL Required" },
                { name: "Operations Department", level: 60, badge: "Supervised Autonomy" },
                { name: "Marketing Department", level: 80, badge: "Supervised Autonomy" },
              ].map((dept, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-sm font-medium">{dept.name}</h3>
                    <Badge>{dept.badge}</Badge>
                  </div>
                  <Slider defaultValue={[dept.level]} max={100} step={1} className="w-full" />
                  <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                    <span>HITL Required</span>
                    <span>Supervised Autonomy</span>
                    <span>Full Autonomy</span>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="agents" className="mt-4">
            <div className="space-y-6">
              {[
                { name: "AI CEO", level: 50, badge: "HITL Required" },
                { name: "AI CTO", level: 60, badge: "Supervised Autonomy" },
                { name: "Lead Developer Agent", level: 85, badge: "Supervised Autonomy" },
                { name: "Research Agent", level: 90, badge: "Full Autonomy" },
                { name: "Security Agent", level: 40, badge: "HITL Required" },
              ].map((agent, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-sm font-medium">{agent.name}</h3>
                    <Badge>{agent.badge}</Badge>
                  </div>
                  <Slider defaultValue={[agent.level]} max={100} step={1} className="w-full" />
                  <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                    <span>HITL Required</span>
                    <span>Supervised Autonomy</span>
                    <span>Full Autonomy</span>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
