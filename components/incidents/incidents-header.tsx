import { Button } from "@/components/ui/button"
import { PlusCircle, FileText } from "lucide-react"

export function IncidentsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Incident Management</h1>
        <p className="text-muted-foreground">Track and resolve system incidents</p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline">
          <FileText className="mr-2 h-4 w-4" />
          Incident Report
        </Button>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          New Incident
        </Button>
      </div>
    </div>
  )
}
