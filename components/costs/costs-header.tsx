import { Button } from "@/components/ui/button"
import { Download, FileText } from "lucide-react"

export function CostsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cost Management</h1>
        <p className="text-muted-foreground">Track and optimize your AI infrastructure costs</p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline">
          <FileText className="mr-2 h-4 w-4" />
          Cost Report
        </Button>
        <Button>
          <Download className="mr-2 h-4 w-4" />
          Export Data
        </Button>
      </div>
    </div>
  )
}
