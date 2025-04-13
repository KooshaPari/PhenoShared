import { SystemHeader } from "@/components/system/system-header"
import { SystemOverview } from "@/components/system/system-overview"
import { SystemAlerts } from "@/components/system/system-alerts"
import { SystemServices } from "@/components/system/system-services"

export default function SystemPage() {
  return (
    <div className="space-y-6">
      <SystemHeader />
      <SystemOverview />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SystemAlerts />
        <SystemServices />
      </div>
    </div>
  )
}
