import { AgentsList } from "@/components/agents/agents-list"
import { AgentsHeader } from "@/components/agents/agents-header"

export default function AgentsPage() {
  return (
    <div className="space-y-6">
      <AgentsHeader />
      <AgentsList />
    </div>
  )
}
