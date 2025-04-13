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
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"

const data = [
  { name: "Research", tasks: 120, resources: 80 },
  { name: "Code", tasks: 150, resources: 90 },
  { name: "QA", tasks: 80, resources: 50 },
  { name: "Deploy", tasks: 40, resources: 30 },
  { name: "Content", tasks: 110, resources: 70 },
  { name: "Support", tasks: 90, resources: 60 },
]

export function AgentUsageChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent Usage by Type</CardTitle>
        <CardDescription>Tasks completed and resources consumed</CardDescription>
      </CardHeader>
      <CardContent>
        <Chart className="h-[300px]">
          <ChartLegend className="justify-center mb-4">
            <ChartLegendItem name="Tasks Completed" color="#06b6d4" />
            <ChartLegendItem name="Resources Used" color="#f43f5e" />
          </ChartLegend>
          <ChartContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="name" className="text-sm text-muted-foreground" />
                <YAxis className="text-sm text-muted-foreground" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="tasks" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resources" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </Chart>
      </CardContent>
    </Card>
  )
}
