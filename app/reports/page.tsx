import { ReportsHeader } from "@/components/reports/reports-header"
import { ReportsList } from "@/components/reports/reports-list"
import { ReportsTemplates } from "@/components/reports/reports-templates"

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <ReportsHeader />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <ReportsTemplates />
        </div>
        <div className="md:col-span-3">
          <ReportsList />
        </div>
      </div>
    </div>
  )
}
