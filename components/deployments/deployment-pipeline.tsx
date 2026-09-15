import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowRight, CheckCircle2, Clock, AlertCircle } from "lucide-react"

export function DeploymentPipeline() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Deployment Pipeline</CardTitle>
        <CardDescription>Current deployment status across environments</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col items-center text-center">
            <div className="bg-blue-500/10 p-3 rounded-full mb-2">
              <CheckCircle2 className="h-6 w-6 text-blue-500" />
            </div>
            <h3 className="font-medium">Development</h3>
            <Badge variant="success" className="mt-1">
              Deployed
            </Badge>
            <p className="text-xs text-muted-foreground mt-1">v2.4.0</p>
            <p className="text-xs text-muted-foreground">2 hours ago</p>
          </div>

          <ArrowRight className="hidden md:block h-6 w-6 text-muted-foreground" />
          <div className="hidden md:block h-px w-full bg-border md:hidden"></div>

          <div className="flex flex-col items-center text-center">
            <div className="bg-amber-500/10 p-3 rounded-full mb-2">
              <Clock className="h-6 w-6 text-amber-500" />
            </div>
            <h3 className="font-medium">Staging</h3>
            <Badge variant="outline" className="mt-1">
              In Progress
            </Badge>
            <p className="text-xs text-muted-foreground mt-1">v2.4.0</p>
            <p className="text-xs text-muted-foreground">Deploying...</p>
          </div>

          <ArrowRight className="hidden md:block h-6 w-6 text-muted-foreground" />
          <div className="hidden md:block h-px w-full bg-border md:hidden"></div>

          <div className="flex flex-col items-center text-center">
            <div className="bg-red-500/10 p-3 rounded-full mb-2">
              <AlertCircle className="h-6 w-6 text-red-500" />
            </div>
            <h3 className="font-medium">Production</h3>
            <Badge variant="destructive" className="mt-1">
              Blocked
            </Badge>
            <p className="text-xs text-muted-foreground mt-1">v2.3.5</p>
            <p className="text-xs text-muted-foreground">Awaiting approval</p>
          </div>

          <div className="flex flex-col gap-2 w-full md:w-auto">
            <Button>Deploy to Production</Button>
            <Button variant="outline">View Pipeline</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
