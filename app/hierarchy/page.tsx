import { HierarchyOverview } from "@/components/hierarchy/hierarchy-overview"
import { HierarchyDetails } from "@/components/hierarchy/hierarchy-details"

export default function HierarchyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Agent Hierarchy</h1>
        <p className="text-muted-foreground">Hierarchical and pod-based agent orchestration</p>
      </div>

      <HierarchyOverview />
      <HierarchyDetails />
    </div>
  )
}
