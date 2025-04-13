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
  { date: "2023-01-01", completed: 45, scheduled: 50 },
  { date: "2023-01-02", completed: 52, scheduled: 55 },
  { date: "2023-01-03", completed: 48, scheduled: 52 },
  { date: "2023-01-04", completed: 61, scheduled: 65 },
  { date: "2023-01-05", completed: 55, scheduled: 58 },
  { date: "2023-01-06", completed: 67, scheduled: 70 },
  { date: "2023-01-07", completed: 62, scheduled: 65 },
  { date: "2023-01-08", completed: 70, scheduled: 72 },
  { date: "2023-01-09", completed: 66, scheduled: 68 },
  { date: "2023-01-10", completed: 72, scheduled: 75 },
  { date: "2023-01-11", completed: 75, scheduled: 78 },
  { date: "2023-01-12", completed: 81, scheduled: 85 },
  { date: "2023-01-13", completed: 76, scheduled: 80 },
  { date: "2023-01-14", completed: 85, scheduled: 88 },
]

export function TaskCompletionChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Task Completion Trends</CardTitle>
        <CardDescription>Daily task completion vs scheduled tasks</CardDescription>
      </CardHeader>
      <CardContent>
        <Chart className="h-[300px]">
          <ChartLegend className="justify-center mb-4">
            <ChartLegendItem name="Completed Tasks" color="#10b981" />
            <ChartLegendItem name="Scheduled Tasks" color="#6366f1" />
          </ChartLegend>
          <ChartContainer>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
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
                  dataKey="scheduled"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.1}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  stroke="#10b981"
                  fill="#10b981"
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
