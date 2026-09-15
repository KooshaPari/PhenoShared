import { WorkflowLogsHeader } from "@/components/workflows/workflow-logs-header"
import { WorkflowLogsList } from "@/components/workflows/workflow-logs-list"
import { WorkflowLogsFilters } from "@/components/workflows/workflow-logs-filters"

export default function WorkflowLogsPage() {
  return (
    <div className="space-y-6">
      <WorkflowLogsHeader />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <WorkflowLogsFilters />
        </div>
        <div className="md:col-span-3">
          <WorkflowLogsList />
        </div>
      </div>
    </div>
  )
}
