import { IntegrationsHeader } from "@/components/integrations/integrations-header"
import { IntegrationCategories } from "@/components/integrations/integration-categories"
import { IntegrationsList } from "@/components/integrations/integrations-list"
import { IntegrationPatterns } from "@/components/integrations/integration-patterns"

export default function IntegrationsPage() {
  return (
    <div className="space-y-6">
      <IntegrationsHeader />
      <IntegrationCategories />
      <IntegrationPatterns />
      <IntegrationsList />
    </div>
  )
}
