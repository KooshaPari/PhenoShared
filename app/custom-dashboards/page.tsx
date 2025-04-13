import { CustomDashboardsHeader } from "@/components/custom-dashboards/custom-dashboards-header"
import { DashboardsList } from "@/components/custom-dashboards/dashboards-list"
import { DashboardTemplates } from "@/components/custom-dashboards/dashboard-templates"

export default function CustomDashboardsPage() {
  return (
    <div className="space-y-6">
      <CustomDashboardsHeader />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <DashboardsList />
        </div>
        <div className="md:col-span-1">
          <DashboardTemplates />
        </div>
      </div>
    </div>
  )
}
