import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { ShieldCheck, AlertTriangle, Clock } from "lucide-react"

export function ComplianceOverview() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">Overall Compliance</p>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-green-500" />
                <p className="text-2xl font-bold">92%</p>
              </div>
            </div>
            <div className="bg-green-500/10 p-3 rounded-full">
              <ShieldCheck className="h-6 w-6 text-green-500" />
            </div>
          </div>
          <Progress value={92} className="h-2 mt-4" />
          <div className="flex justify-between mt-2 text-xs text-muted-foreground">
            <span>Last audit: 2 days ago</span>
            <span>Next audit: 5 days</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">Policy Violations</p>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <p className="text-2xl font-bold">3</p>
              </div>
            </div>
            <div className="bg-amber-500/10 p-3 rounded-full">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span>Data Retention</span>
              <Badge variant="outline" className="text-amber-500 border-amber-500/20 bg-amber-500/10">
                1 violation
              </Badge>
            </div>
            <div className="flex justify-between text-sm">
              <span>Access Control</span>
              <Badge variant="outline" className="text-amber-500 border-amber-500/20 bg-amber-500/10">
                2 violations
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">Pending Reviews</p>
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-blue-500" />
                <p className="text-2xl font-bold">5</p>
              </div>
            </div>
            <div className="bg-blue-500/10 p-3 rounded-full">
              <Clock className="h-6 w-6 text-blue-500" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span>Policy Updates</span>
              <Badge variant="outline" className="text-blue-500 border-blue-500/20 bg-blue-500/10">
                2 pending
              </Badge>
            </div>
            <div className="flex justify-between text-sm">
              <span>Access Requests</span>
              <Badge variant="outline" className="text-blue-500 border-blue-500/20 bg-blue-500/10">
                3 pending
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
