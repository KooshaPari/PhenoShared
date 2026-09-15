import { Button } from "@/components/ui/button"
import { PlusCircle } from "lucide-react"

export function CustomDashboardsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Custom Dashboards</h1>
        <p className="text-muted-foreground">Create and manage personalized dashboards</p>
      </div>
      <Button>
        <PlusCircle className="mr-2 h-4 w-4" />
        Create Dashboard
      </Button>
    </div>
  )
}
