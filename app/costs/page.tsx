import { CostsHeader } from "@/components/costs/costs-header"
import { CostOverview } from "@/components/costs/cost-overview"
import { CostBreakdown } from "@/components/costs/cost-breakdown"
import { CostForecast } from "@/components/costs/cost-forecast"
import { CostOptimization } from "@/components/costs/cost-optimization"

export default function CostsPage() {
  return (
    <div className="space-y-6">
      <CostsHeader />
      <CostOverview />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <CostBreakdown />
          <CostForecast />
        </div>
        <div className="md:col-span-1">
          <CostOptimization />
        </div>
      </div>
    </div>
  )
}
