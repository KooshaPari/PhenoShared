import { IncidentsHeader } from "@/components/incidents/incidents-header"
import { IncidentsList } from "@/components/incidents/incidents-list"
import { IncidentsStats } from "@/components/incidents/incidents-stats"
import { IncidentsTimeline } from "@/components/incidents/incidents-timeline"

export default function IncidentsPage() {
  return (
    <div className="space-y-6">
      <IncidentsHeader />
      <IncidentsStats />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <IncidentsList />
        </div>
        <div className="md:col-span-1">
          <IncidentsTimeline />
        </div>
      </div>
    </div>
  )
}
