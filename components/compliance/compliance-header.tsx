import { Button } from "@/components/ui/button"
import { FileText } from "lucide-react"

export function ComplianceHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Compliance & Governance</h1>
        <p className="text-muted-foreground">Manage compliance policies and governance requirements</p>
      </div>
      <Button>
        <FileText className="mr-2 h-4 w-4" />
        Generate Compliance Report
      </Button>
    </div>
  )
}
