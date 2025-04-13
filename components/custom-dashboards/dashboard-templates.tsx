import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BarChart3, PieChart, LineChart, LayoutDashboard, Activity, Users, Database } from "lucide-react"

export function DashboardTemplates() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Dashboard Templates</CardTitle>
        <CardDescription>Start with a pre-configured dashboard</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Button variant="outline" className="w-full justify-start">
            <BarChart3 className="mr-2 h-4 w-4" />
            Agent Performance
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <LineChart className="mr-2 h-4 w-4" />
            System Metrics
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <PieChart className="mr-2 h-4 w-4" />
            Resource Allocation
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <Activity className="mr-2 h-4 w-4" />
            Workflow Analytics
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <Users className="mr-2 h-4 w-4" />
            Team Activity
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <Database className="mr-2 h-4 w-4" />
            Knowledge Base Usage
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Executive Summary
          </Button>
        </div>

        <div className="pt-4 border-t">
          <h3 className="text-sm font-medium mb-3">Available Widgets</h3>
          <div className="text-sm text-muted-foreground space-y-2">
            <p>• 12 Chart Widgets</p>
            <p>• 8 Metric Widgets</p>
            <p>• 5 Table Widgets</p>
            <p>• 4 Status Widgets</p>
            <p>• 3 Custom Widgets</p>
          </div>
          <Button className="w-full mt-4">Browse Widget Gallery</Button>
        </div>
      </CardContent>
    </Card>
  )
}
