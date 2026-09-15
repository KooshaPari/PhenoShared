import { AuditLogsHeader } from "@/components/audit-logs/audit-logs-header"
import { AuditLogsFilters } from "@/components/audit-logs/audit-logs-filters"
import { AuditLogsList } from "@/components/audit-logs/audit-logs-list"
import { AuditLogsSummary } from "@/components/audit-logs/audit-logs-summary"

export default function AuditLogsPage() {
  return (
    <div className="space-y-6">
      <AuditLogsHeader />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1 space-y-6">
          <AuditLogsFilters />
          <AuditLogsSummary />
        </div>
        <div className="md:col-span-3">
          <AuditLogsList />
        </div>
      </div>
    </div>
  )
}
