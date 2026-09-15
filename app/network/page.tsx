import { NetworkVisualization } from "@/components/network/network-visualization"
import { NetworkControls } from "@/components/network/network-controls"
import { NetworkDetails } from "@/components/network/network-details"

export default function NetworkPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Agent Network</h1>
          <p className="text-muted-foreground">Visualize and monitor your agent ecosystem</p>
        </div>
        <NetworkControls />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 bg-card rounded-lg border shadow-sm overflow-hidden h-[600px]">
          <NetworkVisualization />
        </div>
        <div className="lg:col-span-1">
          <NetworkDetails />
        </div>
      </div>
    </div>
  )
}
