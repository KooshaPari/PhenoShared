import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BarChart3, Calendar, Clock, FileText, PieChart, Users } from "lucide-react"

export function ReportsTemplates() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Report Templates</CardTitle>
        <CardDescription>Start with a pre-configured report template</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Button variant="outline" className="w-full justify-start">
            <BarChart3 className="mr-2 h-4 w-4" />
            Agent Performance
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <PieChart className="mr-2 h-4 w-4" />
            Resource Utilization
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <Users className="mr-2 h-4 w-4" />
            Team Activity
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <Calendar className="mr-2 h-4 w-4" />
            Monthly Summary
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <Clock className="mr-2 h-4 w-4" />
            Response Time Analysis
          </Button>
          <Button variant="outline" className="w-full justify-start">
            <FileText className="mr-2 h-4 w-4" />
            Compliance Audit
          </Button>
        </div>

        <div className="pt-4 border-t">
          <h3 className="text-sm font-medium mb-3">Custom Reports</h3>
          <Button className="w-full">Create Custom Report</Button>
        </div>
      </CardContent>
    </Card>
  )
}
