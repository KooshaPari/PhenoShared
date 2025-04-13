import { ActivityHeader } from "@/components/activity/activity-header"
import { ActivityFeed } from "@/components/activity/activity-feed"
import { ActivityFilters } from "@/components/activity/activity-filters"

export default function ActivityPage() {
  return (
    <div className="space-y-6">
      <ActivityHeader />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <ActivityFilters />
        </div>
        <div className="md:col-span-3">
          <ActivityFeed />
        </div>
      </div>
    </div>
  )
}
