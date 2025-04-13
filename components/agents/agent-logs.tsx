"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Download, RefreshCw, Search } from "lucide-react"

interface AgentLogsProps {
  agent: any
}

// Mock log data
const logEntries = [
  {
    id: "1",
    timestamp: "2023-06-15T14:32:45Z",
    level: "info",
    message: "Agent started successfully",
    details: "Initialization complete with model GPT-4o",
  },
  {
    id: "2",
    timestamp: "2023-06-15T14:35:12Z",
    level: "info",
    message: "Task received",
    details: "Task ID: TASK-4582 - Analyze competitor product features",
  },
  {
    id: "3",
    timestamp: "2023-06-15T14:36:30Z",
    level: "info",
    message: "API request sent",
    details: "GET request to /api/data/competitors with params: {limit: 100}",
  },
  {
    id: "4",
    timestamp: "2023-06-15T14:36:32Z",
    level: "warning",
    message: "API rate limit approaching",
    details: "Current usage: 85% of allowed rate",
  },
  {
    id: "5",
    timestamp: "2023-06-15T14:38:45Z",
    level: "info",
    message: "Data processing started",
    details: "Processing 2,500 data points from competitor analysis",
  },
  {
    id: "6",
    timestamp: "2023-06-15T14:42:10Z",
    level: "error",
    message: "External API error",
    details: "Failed to fetch additional data: 429 Too Many Requests",
  },
  {
    id: "7",
    timestamp: "2023-06-15T14:43:22Z",
    level: "info",
    message: "Fallback strategy activated",
    details: "Using cached data for missing competitor information",
  },
  {
    id: "8",
    timestamp: "2023-06-15T14:50:15Z",
    level: "info",
    message: "Analysis completed",
    details: "Generated insights report with 15 key findings",
  },
  {
    id: "9",
    timestamp: "2023-06-15T14:51:30Z",
    level: "info",
    message: "Task completed",
    details: "Task ID: TASK-4582 completed successfully in 16m18s",
  },
  {
    id: "10",
    timestamp: "2023-06-15T15:00:05Z",
    level: "debug",
    message: "Memory usage stats",
    details: "Current: 1.2GB, Peak: 1.8GB, Available: 6.4GB",
  },
]

export function AgentLogs({ agent }: AgentLogsProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [logLevel, setLogLevel] = useState("all")

  // Filter logs based on search query and log level
  const filteredLogs = logEntries.filter((log) => {
    const matchesSearch =
      searchQuery === "" ||
      log.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesLevel = logLevel === "all" || log.level === logLevel

    return matchesSearch && matchesLevel
  })

  // Format timestamp
  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleString()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search logs..."
            className="pl-8"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select value={logLevel} onValueChange={setLogLevel}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select log level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="debug">Debug</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="error">Error</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Button variant="outline" size="icon">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Agent Logs</CardTitle>
          <CardDescription>Activity logs for {agent.name}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {filteredLogs.length > 0 ? (
              filteredLogs.map((log) => (
                <div key={log.id} className="border-b pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          log.level === "error"
                            ? "destructive"
                            : log.level === "warning"
                              ? "warning"
                              : log.level === "info"
                                ? "default"
                                : "secondary"
                        }
                      >
                        {log.level}
                      </Badge>
                      <span className="text-sm text-muted-foreground">{formatTimestamp(log.timestamp)}</span>
                    </div>
                    <Button variant="ghost" size="sm">
                      Details
                    </Button>
                  </div>
                  <p className="font-medium">{log.message}</p>
                  <p className="text-sm text-muted-foreground">{log.details}</p>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No logs found matching your criteria</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
