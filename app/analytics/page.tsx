import { AnalyticsHeader } from "@/components/analytics/analytics-header"
import { PerformanceChart } from "@/components/analytics/performance-chart"
import { AgentUsageChart } from "@/components/analytics/agent-usage-chart"
import { TaskCompletionChart } from "@/components/analytics/task-completion-chart"
import { TopAgentsTable } from "@/components/analytics/top-agents-table"
import { MetricsCards } from "@/components/analytics/metrics-cards"

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <AnalyticsHeader />
      <MetricsCards />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <PerformanceChart />
        <AgentUsageChart />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <TaskCompletionChart />
        </div>
        <div>
          <TopAgentsTable />
        </div>
      </div>
    </div>
  )
}
