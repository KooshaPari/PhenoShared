import { KnowledgeHeader } from "@/components/knowledge/knowledge-header"
import { KnowledgeSources } from "@/components/knowledge/knowledge-sources"
import { KnowledgeStats } from "@/components/knowledge/knowledge-stats"

export default function KnowledgePage() {
  return (
    <div className="space-y-6">
      <KnowledgeHeader />
      <KnowledgeStats />
      <KnowledgeSources />
    </div>
  )
}
