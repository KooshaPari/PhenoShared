import { Button } from "@/components/ui/button"
import { PlusCircle } from "lucide-react"

export function ReportsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports & Exports</h1>
        <p className="text-muted-foreground">Generate and manage reports on agent performance and activities</p>
      </div>
      <Button>
        <PlusCircle className="mr-2 h-4 w-4" />
        New Report
      </Button>
    </div>
  )
}
