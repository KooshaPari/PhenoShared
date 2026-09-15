import { AutonomySettings } from "@/components/autonomy/autonomy-settings"
import { AutonomyMetrics } from "@/components/autonomy/autonomy-metrics"
import { EscalationPolicies } from "@/components/autonomy/escalation-policies"

export default function AutonomyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hybrid Autonomy</h1>
        <p className="text-muted-foreground">Configure agent autonomy levels and human oversight</p>
      </div>

      <AutonomySettings />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <AutonomyMetrics />
        <EscalationPolicies />
      </div>
    </div>
  )
}
