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
  { name: "Jan", efficiency: 65, accuracy: 78 },
  { name: "Feb", efficiency: 68, accuracy: 80 },
  { name: "Mar", efficiency: 70, accuracy: 82 },
  { name: "Apr", efficiency: 73, accuracy: 85 },
  { name: "May", efficiency: 75, accuracy: 87 },
  { name: "Jun", efficiency: 80, accuracy: 90 },
  { name: "Jul", efficiency: 82, accuracy: 91 },
  { name: "Aug", efficiency: 85, accuracy: 92 },
  { name: "Sep", efficiency: 87, accuracy: 93 },
  { name: "Oct", efficiency: 90, accuracy: 94 },
  { name: "Nov", efficiency: 92, accuracy: 95 },
  { name: "Dec", efficiency: 95, accuracy: 96 },
]

export function PerformanceChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent Performance</CardTitle>
        <CardDescription>Efficiency and accuracy metrics over time</CardDescription>
      </CardHeader>
      <CardContent>
        <Chart className="h-[300px]">
          <ChartLegend className="justify-center mb-4">
            <ChartLegendItem name="Efficiency" color="#06b6d4" />
            <ChartLegendItem name="Accuracy" color="#8b5cf6" />
          </ChartLegend>
          <ChartContainer>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="name" className="text-sm text-muted-foreground" />
                <YAxis className="text-sm text-muted-foreground" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="efficiency" stroke="#06b6d4" strokeWidth={2} activeDot={{ r: 8 }} />
                <Line type="monotone" dataKey="accuracy" stroke="#8b5cf6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        </Chart>
      </CardContent>
    </Card>
  )
}
