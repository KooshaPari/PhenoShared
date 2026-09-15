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
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"

const data = [
  { time: "00:00", api: 120, db: 80, total: 220 },
  { time: "01:00", api: 125, db: 85, total: 230 },
  { time: "02:00", api: 130, db: 90, total: 240 },
  { time: "03:00", api: 140, db: 95, total: 250 },
  { time: "04:00", api: 150, db: 100, total: 270 },
  { time: "05:00", api: 160, db: 105, total: 290 },
  { time: "06:00", api: 170, db: 110, total: 310 },
  { time: "07:00", api: 180, db: 115, total: 330 },
  { time: "08:00", api: 190, db: 120, total: 350 },
  { time: "09:00", api: 200, db: 125, total: 370 },
  { time: "10:00", api: 210, db: 130, total: 390 },
  { time: "11:00", api: 220, db: 135, total: 410 },
  { time: "12:00", api: 230, db: 140, total: 430 },
]

export function LatencyMonitor() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Response Latency</CardTitle>
        <CardDescription>API and database response times (ms)</CardDescription>
      </CardHeader>
      <CardContent>
        <Chart className="h-[300px]">
          <ChartLegend className="justify-center mb-4">
            <ChartLegendItem name="API" color="#10b981" />
            <ChartLegendItem name="Database" color="#f59e0b" />
            <ChartLegendItem name="Total" color="#6366f1" />
          </ChartLegend>
          <ChartContainer>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="time" className="text-sm text-muted-foreground" />
                <YAxis className="text-sm text-muted-foreground" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line
                  type="monotone"
                  dataKey="api"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="db"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="#6366f1"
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
  )
}
