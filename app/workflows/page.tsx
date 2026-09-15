import { WorkflowsList } from "@/components/workflows/workflows-list"
import { WorkflowsHeader } from "@/components/workflows/workflows-header"

export default function WorkflowsPage() {
  return (
    <div className="space-y-6">
      <WorkflowsHeader />
      <WorkflowsList />
    </div>
  )
}
