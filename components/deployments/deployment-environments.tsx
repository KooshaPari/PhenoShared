import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Laptop, Server, Globe } from "lucide-react"

export function DeploymentEnvironments() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Environments</CardTitle>
        <CardDescription>Manage deployment environments</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="font-medium">Development</div>
                <div className="text-xs text-muted-foreground">dev.mcp-platform.com</div>
              </div>
            </div>
            <Badge variant="success">Online</Badge>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="font-medium">Staging</div>
                <div className="text-xs text-muted-foreground">staging.mcp-platform.com</div>
              </div>
            </div>
            <Badge variant="success">Online</Badge>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="font-medium">Production</div>
                <div className="text-xs text-muted-foreground">mcp-platform.com</div>
              </div>
            </div>
            <Badge variant="success">Online</Badge>
          </div>
        </div>

        <div className="pt-4 border-t">
          <Button variant="outline" className="w-full">
            Manage Environments
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
