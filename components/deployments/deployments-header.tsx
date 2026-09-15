import { Button } from "@/components/ui/button"
import { Rocket } from "lucide-react"

export function DeploymentsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Deployment Management</h1>
        <p className="text-muted-foreground">Manage agent deployments across environments</p>
      </div>
      <Button>
        <Rocket className="mr-2 h-4 w-4" />
        New Deployment
      </Button>
    </div>
  )
}
