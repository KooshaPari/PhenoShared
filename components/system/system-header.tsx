import { Button } from "@/components/ui/button"
import { RefreshCw } from "lucide-react"

export function SystemHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Health</h1>
        <p className="text-muted-foreground">Monitor the health and status of your agent infrastructure</p>
      </div>
      <Button>
        <RefreshCw className="mr-2 h-4 w-4" />
        Refresh Status
      </Button>
    </div>
  )
}
