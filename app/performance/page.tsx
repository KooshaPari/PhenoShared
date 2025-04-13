import { PerformanceHeader } from "@/components/performance/performance-header"
import { SystemMetrics } from "@/components/performance/system-metrics"
import { ResourceUsage } from "@/components/performance/resource-usage"
import { LatencyMonitor } from "@/components/performance/latency-monitor"
import { ErrorRates } from "@/components/performance/error-rates"

export default function PerformancePage() {
  return (
    <div className="space-y-6">
      <PerformanceHeader />
      <SystemMetrics />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ResourceUsage />
        <LatencyMonitor />
      </div>

      <ErrorRates />
    </div>
  )
}
