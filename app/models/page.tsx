import { ModelsHeader } from "@/components/models/models-header"
import { ModelsList } from "@/components/models/models-list"
import { ModelsStats } from "@/components/models/models-stats"
import { ModelVersions } from "@/components/models/model-versions"

export default function ModelsPage() {
  return (
    <div className="space-y-6">
      <ModelsHeader />
      <ModelsStats />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <ModelsList />
        </div>
        <div className="md:col-span-1">
          <ModelVersions />
        </div>
      </div>
    </div>
  )
}
