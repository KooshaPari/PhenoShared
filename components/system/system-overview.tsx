"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Chart,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendItem,
} from "@/components/ui/chart"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"

// Mock system health data
const systemMetrics = {
  cpu: 42,
  memory: 68,
  storage: 56,
  network: 35,
  uptime: "99.98%",
  activeAgents: 24,
  totalRequests: "1.2M",
  avgResponseTime: "245ms",
}

// Mock time series data
const timeSeriesData = [
  { time: "00:00", cpu: 25, memory: 60, network: 15 },
  { time: "02:00", cpu: 20, memory: 55, network: 12 },
  { time: "04:00", cpu: 18, memory: 54, network: 10 },
  { time: "06:00", cpu: 22, memory: 57, network: 14 },
  { time: "08:00", cpu: 35, memory: 62, network: 25 },
  { time: "10:00", cpu: 45, memory: 68, network: 30 },
  { time: "12:00", cpu: 42, memory: 65, network: 28 },
  { time: "14:00", cpu: 40, memory: 63, network: 26 },
  { time: "16:00", cpu: 45, memory: 70, network: 32 },
  { time: "18:00", cpu: 50, memory: 72, network: 35 },
  { time: "20:00", cpu: 48, memory: 70, network: 30 },
  { time: "22:00", cpu: 35, memory: 65, network: 22 },
]

export function SystemOverview() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">CPU Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.cpu}%</div>
            <Progress value={systemMetrics.cpu} className="h-2 mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Memory Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.memory}%</div>
            <Progress value={systemMetrics.memory} className="h-2 mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Storage Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.storage}%</div>
            <Progress value={systemMetrics.storage} className="h-2 mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Network Load</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.network}%</div>
            <Progress value={systemMetrics.network} className="h-2 mt-2" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>System Resource Usage</CardTitle>
            <CardDescription>24-hour resource utilization</CardDescription>
          </CardHeader>
          <CardContent>
            <Chart className="h-[300px]">
              <ChartLegend className="justify-center mb-4">
                <ChartLegendItem name="CPU" color="#f43f5e" />
                <ChartLegendItem name="Memory" color="#06b6d4" />
                <ChartLegendItem name="Network" color="#8b5cf6" />
              </ChartLegend>
              <ChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeSeriesData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="time" className="text-sm text-muted-foreground" />
                    <YAxis className="text-sm text-muted-foreground" tickFormatter={(value) => `${value}%`} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area
                      type="monotone"
                      dataKey="cpu"
                      stroke="#f43f5e"
                      fill="#f43f5e"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="memory"
                      stroke="#06b6d4"
                      fill="#06b6d4"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="network"
                      stroke="#8b5cf6"
                      fill="#8b5cf6"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartContainer>
            </Chart>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System Status</CardTitle>
            <CardDescription>Current system metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Uptime</p>
                <p className="text-lg font-semibold">{systemMetrics.uptime}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Active Agents</p>
                <p className="text-lg font-semibold">{systemMetrics.activeAgents}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Total Requests</p>
                <p className="text-lg font-semibold">{systemMetrics.totalRequests}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Avg Response Time</p>
                <p className="text-lg font-semibold">{systemMetrics.avgResponseTime}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Environment</CardTitle>
            <CardDescription>Infrastructure details</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Environment</p>
                  <p className="text-sm">Production</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Region</p>
                  <p className="text-sm">US-West</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Version</p>
                  <p className="text-sm">v2.4.0</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Last Updated</p>
                  <p className="text-sm">2 days ago</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
