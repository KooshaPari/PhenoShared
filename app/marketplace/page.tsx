import { MarketplaceHeader } from "@/components/marketplace/marketplace-header"
import { MarketplaceCategories } from "@/components/marketplace/marketplace-categories"
import { MarketplaceAgents } from "@/components/marketplace/marketplace-agents"
import { MarketplaceFeatured } from "@/components/marketplace/marketplace-featured"

export default function MarketplacePage() {
  return (
    <div className="space-y-6">
      <MarketplaceHeader />
      <MarketplaceFeatured />
      <MarketplaceCategories />
      <MarketplaceAgents />
    </div>
  )
}
