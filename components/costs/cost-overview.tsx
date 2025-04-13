import { Card, CardContent } from "@/components/ui/card"
import { DollarSign, TrendingUp, TrendingDown, Calendar, Zap, Bot } from "lucide-react"

export function CostOverview() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <DollarSign className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Current Month</div>
              <div className="text-2xl font-bold">$12,845</div>
              <div className="flex items-center text-xs text-muted-foreground">
                <TrendingUp className="mr-1 h-3 w-3 text-green-500" />
                <span className="text-green-500 font-medium">+12%</span> vs last month
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <Calendar className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Last Month</div>
              <div className="text-2xl font-bold">$11,480</div>
              <div className="flex items-center text-xs text-muted-foreground">
                <TrendingUp className="mr-1 h-3 w-3 text-green-500" />
                <span className="text-green-500 font-medium">+8%</span> vs previous
              </div>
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
              <div className="text-sm font-medium text-muted-foreground">Cost per Inference</div>
              <div className="text-2xl font-bold">$0.0085</div>
              <div className="flex items-center text-xs text-muted-foreground">
                <TrendingDown className="mr-1 h-3 w-3 text-green-500" />
                <span className="text-green-500 font-medium">-5%</span> efficiency gain
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-primary/10 p-3 rounded-full">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Cost per Agent</div>
              <div className="text-2xl font-bold">$535</div>
              <div className="flex items-center text-xs text-muted-foreground">
                <TrendingUp className="mr-1 h-3 w-3 text-red-500" />
                <span className="text-red-500 font-medium">+3%</span> vs last month
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
