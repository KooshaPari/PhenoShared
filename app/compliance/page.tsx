import { ComplianceHeader } from "@/components/compliance/compliance-header"
import { ComplianceOverview } from "@/components/compliance/compliance-overview"
import { CompliancePolicies } from "@/components/compliance/compliance-policies"
import { ComplianceAudit } from "@/components/compliance/compliance-audit"

export default function CompliancePage() {
  return (
    <div className="space-y-6">
      <ComplianceHeader />
      <ComplianceOverview />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CompliancePolicies />
        <ComplianceAudit />
      </div>
    </div>
  )
}
