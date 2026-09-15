import { Card, CardContent } from "@/components/ui/card"
import { ArrowDown, ArrowUp, Cpu, HardDrive, MemoryStickIcon as Memory, Network } from "lucide-react"

export function SystemMetrics() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">CPU Usage</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">42%</p>
                <span className="text-xs text-amber-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 5%
                </span>
              </div>
            </div>
            <div className="bg-amber-500/10 p-3 rounded-full">
              <Cpu className="h-6 w-6 text-amber-500" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Memory Usage</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">68%</p>
                <span className="text-xs text-amber-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 3%
                </span>
              </div>
            </div>
            <div className="bg-primary/10 p-3 rounded-full">
              <Memory className="h-6 w-6 text-primary" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Network I/O</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">2.4 GB/s</p>
                <span className="text-xs text-green-500 flex items-center">
                  <ArrowDown className="h-3 w-3" /> 0.2 GB/s
                </span>
              </div>
            </div>
            <div className="bg-green-500/10 p-3 rounded-full">
              <Network className="h-6 w-6 text-green-500" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Disk Usage</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">56%</p>
                <span className="text-xs text-green-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 1%
                </span>
              </div>
            </div>
            <div className="bg-blue-500/10 p-3 rounded-full">
              <HardDrive className="h-6 w-6 text-blue-500" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
