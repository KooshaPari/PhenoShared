import { ApiHeader } from "@/components/api-management/api-header"
import { ApiKeys } from "@/components/api-management/api-keys"
import { ApiEndpoints } from "@/components/api-management/api-endpoints"
import { ApiUsage } from "@/components/api-management/api-usage"

export default function ApiManagementPage() {
  return (
    <div className="space-y-6">
      <ApiHeader />
      <ApiUsage />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ApiKeys />
        <ApiEndpoints />
      </div>
    </div>
  )
}
