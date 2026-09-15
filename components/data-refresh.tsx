"use client"

import * as React from "react"
import { RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

interface DataRefreshProps {
  onRefresh?: () => void
  autoRefresh?: boolean
  interval?: number
  lastUpdated?: Date
}

export function DataRefresh({
  onRefresh,
  autoRefresh = true,
  interval = 60000, // 1 minute
  lastUpdated = new Date(),
}: DataRefreshProps) {
  const [isRefreshing, setIsRefreshing] = React.useState(false)
  const [lastRefreshed, setLastRefreshed] = React.useState(lastUpdated)
  const [timeAgo, setTimeAgo] = React.useState("")

  const handleRefresh = React.useCallback(() => {
    setIsRefreshing(true)

    // Simulate a refresh delay
    setTimeout(() => {
      if (onRefresh) {
        onRefresh()
      }
      setLastRefreshed(new Date())
      setIsRefreshing(false)
    }, 1000)
  }, [onRefresh])

  // Auto refresh
  React.useEffect(() => {
    if (!autoRefresh) return

    const timer = setInterval(() => {
      handleRefresh()
    }, interval)

    return () => clearInterval(timer)
  }, [autoRefresh, handleRefresh, interval])

  // Update time ago
  React.useEffect(() => {
    const updateTimeAgo = () => {
      const now = new Date()
      const diffMs = now.getTime() - lastRefreshed.getTime()
      const diffSecs = Math.floor(diffMs / 1000)
      const diffMins = Math.floor(diffSecs / 60)

      if (diffSecs < 60) {
        setTimeAgo(`${diffSecs} second${diffSecs !== 1 ? "s" : ""} ago`)
      } else {
        setTimeAgo(`${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`)
      }
    }

    updateTimeAgo()
    const timer = setInterval(updateTimeAgo, 10000) // Update every 10 seconds

    return () => clearInterval(timer)
  }, [lastRefreshed])

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span className="text-xs text-muted-foreground">{isRefreshing ? "Refreshing..." : timeAgo}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="text-xs">
            Last updated: {lastRefreshed.toLocaleTimeString()}
            <br />
            {autoRefresh
              ? `Auto-refreshes every ${interval / 1000 / 60} minute${interval / 1000 / 60 !== 1 ? "s" : ""}`
              : "Auto-refresh is disabled"}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
