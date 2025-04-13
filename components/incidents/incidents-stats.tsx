import { Card, CardContent } from "@/components/ui/card"
import { AlertTriangle, Clock, CheckCircle2, Users } from "lucide-react"

export function IncidentsStats() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-red-500/10 p-3 rounded-full">
              <AlertTriangle className="h-6 w-6 text-red-500" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Active Incidents</div>
              <div className="text-2xl font-bold">3</div>
              <div className="text-xs text-muted-foreground">1 critical, 2 high</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-amber-500/10 p-3 rounded-full">
              <Clock className="h-6 w-6 text-amber-500" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Avg. Resolution Time</div>
              <div className="text-2xl font-bold">3h 24m</div>
              <div className="text-xs text-muted-foreground">Last 30 days</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-green-500/10 p-3 rounded-full">
              <CheckCircle2 className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Resolved Incidents</div>
              <div className="text-2xl font-bold">28</div>
              <div className="text-xs text-muted-foreground">Last 30 days</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="bg-blue-500/10 p-3 rounded-full">
              <Users className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">On-Call Team</div>
              <div className="text-2xl font-bold">Team A</div>
              <div className="text-xs text-muted-foreground">Alex Johnson (Lead)</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
