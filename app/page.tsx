import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { DashboardCards } from "@/components/dashboard/dashboard-cards"
import { RecentActivity } from "@/components/dashboard/recent-activity"
import { ActiveWorkflows } from "@/components/dashboard/active-workflows"
import { ResourceUtilization } from "@/components/dashboard/resource-utilization"

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <DashboardHeader />
      <DashboardCards />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <RecentActivity />
        <div className="space-y-6">
          <ActiveWorkflows />
          <ResourceUtilization />
        </div>
      </div>
    </div>
  )
}
