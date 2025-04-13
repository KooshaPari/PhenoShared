"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Chart,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendItem,
} from "@/components/ui/chart"
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface AgentPerformanceProps {
  agent: any
}

// Mock data for performance charts
const taskData = [
  { date: "2023-01-01", completed: 45, failed: 5 },
  { date: "2023-01-02", completed: 52, failed: 3 },
  { date: "2023-01-03", completed: 48, failed: 4 },
  { date: "2023-01-04", completed: 61, failed: 2 },
  { date: "2023-01-05", completed: 55, failed: 3 },
  { date: "2023-01-06", completed: 67, failed: 1 },
  { date: "2023-01-07", completed: 62, failed: 2 },
  { date: "2023-01-08", completed: 70, failed: 0 },
  { date: "2023-01-09", completed: 66, failed: 1 },
  { date: "2023-01-10", completed: 72, failed: 3 },
  { date: "2023-01-11", completed: 75, failed: 2 },
  { date: "2023-01-12", completed: 81, failed: 1 },
  { date: "2023-01-13", completed: 76, failed: 4 },
  { date: "2023-01-14", completed: 85, failed: 2 },
]

const accuracyData = [
  { date: "2023-01-01", accuracy: 82 },
  { date: "2023-01-02", accuracy: 83 },
  { date: "2023-01-03", accuracy: 81 },
  { date: "2023-01-04", accuracy: 84 },
  { date: "2023-01-05", accuracy: 85 },
  { date: "2023-01-06", accuracy: 86 },
  { date: "2023-01-07", accuracy: 84 },
  { date: "2023-01-08", accuracy: 87 },
  { date: "2023-01-09", accuracy: 86 },
  { date: "2023-01-10", accuracy: 88 },
  { date: "2023-01-11", accuracy: 87 },
  { date: "2023-01-12", accuracy: 89 },
  { date: "2023-01-13", accuracy: 88 },
  { date: "2023-01-14", accuracy: 87 },
]

const resourceData = [
  { time: "00:00", cpu: 35, memory: 60 },
  { time: "02:00", cpu: 25, memory: 55 },
  { time: "04:00", cpu: 25, memory: 54 },
  { time: "06:00", cpu: 35, memory: 62 },
  { time: "08:00", cpu: 45, memory: 68 },
  { time: "10:00", cpu: 45, memory: 70 },
  { time: "12:00", cpu: 42, memory: 68 },
  { time: "14:00", cpu: 40, memory: 65 },
  { time: "16:00", cpu: 45, memory: 70 },
  { time: "18:00", cpu: 50, memory: 75 },
  { time: "20:00", cpu: 48, memory: 72 },
  { time: "22:00", cpu: 40, memory: 65 },
]

const taskTypeData = [
  { name: "Data Analysis", value: 45 },
  { name: "Report Generation", value: 30 },
  { name: "Web Scraping", value: 15 },
  { name: "Trend Analysis", value: 10 },
]

export function AgentPerformance({ agent }: AgentPerformanceProps) {
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Select defaultValue="7d">
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select timeframe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">Last 24 hours</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Task Completion</CardTitle>
            <CardDescription>Completed vs failed tasks over time</CardDescription>
          </CardHeader>
          <CardContent>
            <Chart className="h-[300px]">
              <ChartLegend className="justify-center mb-4">
                <ChartLegendItem name="Completed" color="#10b981" />
                <ChartLegendItem name="Failed" color="#f43f5e" />
              </ChartLegend>
              <ChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={taskData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis
                      dataKey="date"
                      className="text-sm text-muted-foreground"
                      tickFormatter={(value) => {
                        const date = new Date(value)
                        return `${date.getMonth() + 1}/${date.getDate()}`
                      }}
                    />
                    <YAxis className="text-sm text-muted-foreground" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area
                      type="monotone"
                      dataKey="completed"
                      stackId="1"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.6}
                    />
                    <Area
                      type="monotone"
                      dataKey="failed"
                      stackId="1"
                      stroke="#f43f5e"
                      fill="#f43f5e"
                      fillOpacity={0.6}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartContainer>
            </Chart>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accuracy Trend</CardTitle>
            <CardDescription>Agent accuracy over time</CardDescription>
          </CardHeader>
          <CardContent>
            <Chart className="h-[300px]">
              <ChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={accuracyData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis
                      dataKey="date"
                      className="text-sm text-muted-foreground"
                      tickFormatter={(value) => {
                        const date = new Date(value)
                        return `${date.getMonth() + 1}/${date.getDate()}`
                      }}
                    />
                    <YAxis
                      className="text-sm text-muted-foreground"
                      domain={[75, 95]}
                      tickFormatter={(value) => `${value}%`}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      type="monotone"
                      dataKey="accuracy"
                      stroke="#8b5cf6"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartContainer>
            </Chart>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resource Usage</CardTitle>
            <CardDescription>CPU and memory utilization</CardDescription>
          </CardHeader>
          <CardContent>
            <Chart className="h-[300px]">
              <ChartLegend className="justify-center mb-4">
                <ChartLegendItem name="CPU" color="#f43f5e" />
                <ChartLegendItem name="Memory" color="#06b6d4" />
              </ChartLegend>
              <ChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={resourceData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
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
                  </AreaChart>
                </ResponsiveContainer>
              </ChartContainer>
            </Chart>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Task Distribution</CardTitle>
            <CardDescription>Tasks by type</CardDescription>
          </CardHeader>
          <CardContent>
            <Chart className="h-[300px]">
              <ChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={taskTypeData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" className="text-sm text-muted-foreground" />
                    <YAxis className="text-sm text-muted-foreground" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartContainer>
            </Chart>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
