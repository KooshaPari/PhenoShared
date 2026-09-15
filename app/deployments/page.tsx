import { DeploymentsHeader } from "@/components/deployments/deployments-header"
import { DeploymentsList } from "@/components/deployments/deployments-list"
import { DeploymentEnvironments } from "@/components/deployments/deployment-environments"
import { DeploymentPipeline } from "@/components/deployments/deployment-pipeline"

export default function DeploymentsPage() {
  return (
    <div className="space-y-6">
      <DeploymentsHeader />
      <DeploymentPipeline />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <DeploymentEnvironments />
        </div>
        <div className="md:col-span-3">
          <DeploymentsList />
        </div>
      </div>
    </div>
  )
}
