"use client"
import { CheckCircle, AlertTriangle, AlertCircle } from "lucide-react"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"

type SystemStatus = "operational" | "degraded" | "outage"

interface SystemStatusProps {
  status?: SystemStatus
}

export function SystemStatus({ status = "operational" }: SystemStatusProps) {
  const getStatusDetails = (status: SystemStatus) => {
    switch (status) {
      case "operational":
        return {
          label: "All Systems Operational",
          icon: <CheckCircle className="h-4 w-4" />,
          color: "bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20",
        }
      case "degraded":
        return {
          label: "Degraded Performance",
          icon: <AlertTriangle className="h-4 w-4" />,
          color: "bg-amber-500/10 text-amber-500 border-amber-500/20 hover:bg-amber-500/20",
        }
      case "outage":
        return {
          label: "System Outage",
          icon: <AlertCircle className="h-4 w-4" />,
          color: "bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/20",
        }
      default:
        return {
          label: "All Systems Operational",
          icon: <CheckCircle className="h-4 w-4" />,
          color: "bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20",
        }
    }
  }

  const statusDetails = getStatusDetails(status)

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={`flex items-center gap-1 ${statusDetails.color}`}>
            {statusDetails.icon}
            <span className="hidden md:inline">{statusDetails.label}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-sm">
            <p className="font-medium">{statusDetails.label}</p>
            <p className="text-xs text-muted-foreground">Last updated: 2 minutes ago</p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
