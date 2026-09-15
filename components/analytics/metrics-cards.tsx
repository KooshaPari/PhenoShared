import { Card, CardContent } from "@/components/ui/card"
import { ArrowDown, ArrowUp, Bot, Clock, Target, Zap } from "lucide-react"

export function MetricsCards() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Task Completion Rate</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">94.2%</p>
                <span className="text-xs text-green-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 2.1%
                </span>
              </div>
            </div>
            <div className="bg-green-500/10 p-3 rounded-full">
              <Target className="h-6 w-6 text-green-500" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Average Response Time</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">1.4s</p>
                <span className="text-xs text-green-500 flex items-center">
                  <ArrowDown className="h-3 w-3" /> 0.3s
                </span>
              </div>
            </div>
            <div className="bg-blue-500/10 p-3 rounded-full">
              <Clock className="h-6 w-6 text-blue-500" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Active Agents</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">24</p>
                <span className="text-xs text-green-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 3
                </span>
              </div>
            </div>
            <div className="bg-primary/10 p-3 rounded-full">
              <Bot className="h-6 w-6 text-primary" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Resource Utilization</p>
              <div className="flex items-center gap-1">
                <p className="text-2xl font-bold">68%</p>
                <span className="text-xs text-amber-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 5%
                </span>
              </div>
            </div>
            <div className="bg-amber-500/10 p-3 rounded-full">
              <Zap className="h-6 w-6 text-amber-500" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
