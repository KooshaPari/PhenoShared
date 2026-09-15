import { Card, CardContent } from "@/components/ui/card"
import { Cpu, Zap, Clock, DollarSign } from "lucide-react"

export function ModelsStats() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <Cpu className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Active Models</div>
              <div className="text-2xl font-bold">12</div>
              <div className="text-xs text-muted-foreground">Across 24 agents</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Total Inferences</div>
              <div className="text-2xl font-bold">1.2M</div>
              <div className="text-xs text-muted-foreground">Last 30 days</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <Clock className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Avg. Response Time</div>
              <div className="text-2xl font-bold">1.8s</div>
              <div className="text-xs text-muted-foreground">Across all models</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <DollarSign className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Monthly Cost</div>
              <div className="text-2xl font-bold">$3,245</div>
              <div className="text-xs text-muted-foreground">Projected for June</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
