import { Network3DVisualization } from "@/components/network/network-3d-visualization"
import { Network3DControls } from "@/components/network/network-3d-controls"

export default function Network3DPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">3D Agent Network</h1>
          <p className="text-muted-foreground">Immersive 3D visualization of your agent ecosystem</p>
        </div>
        <Network3DControls />
      </div>

      <div className="bg-card rounded-lg border shadow-sm overflow-hidden h-[700px]">
        <Network3DVisualization />
      </div>
    </div>
  )
}
