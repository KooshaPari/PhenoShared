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
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"

const data = [
  { time: "00:00", cpu: 35, memory: 60, disk: 45 },
  { time: "01:00", cpu: 30, memory: 58, disk: 46 },
  { time: "02:00", cpu: 25, memory: 55, disk: 47 },
  { time: "03:00", cpu: 20, memory: 52, disk: 48 },
  { time: "04:00", cpu: 25, memory: 54, disk: 48 },
  { time: "05:00", cpu: 30, memory: 58, disk: 49 },
  { time: "06:00", cpu: 35, memory: 62, disk: 50 },
  { time: "07:00", cpu: 40, memory: 65, disk: 51 },
  { time: "08:00", cpu: 45, memory: 68, disk: 52 },
  { time: "09:00", cpu: 50, memory: 72, disk: 53 },
  { time: "10:00", cpu: 45, memory: 70, disk: 54 },
  { time: "11:00", cpu: 40, memory: 68, disk: 54 },
  { time: "12:00", cpu: 42, memory: 68, disk: 55 },
]

export function ResourceUsage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resource Usage</CardTitle>
        <CardDescription>System resource utilization over time</CardDescription>
      </CardHeader>
      <CardContent>
        <Chart className="h-[300px]">
          <ChartLegend className="justify-center mb-4">
            <ChartLegendItem name="CPU" color="#f43f5e" />
            <ChartLegendItem name="Memory" color="#06b6d4" />
            <ChartLegendItem name="Disk" color="#8b5cf6" />
          </ChartLegend>
          <ChartContainer>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="time" className="text-sm text-muted-foreground" />
                <YAxis className="text-sm text-muted-foreground" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area type="monotone" dataKey="cpu" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.2} strokeWidth={2} />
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
                  dataKey="disk"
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
  )
}
