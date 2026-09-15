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

// Mock API usage data
const apiUsageData = [
  { date: "Jun 10", calls: 12500, errors: 120 },
  { date: "Jun 11", calls: 14200, errors: 150 },
  { date: "Jun 12", calls: 15800, errors: 180 },
  { date: "Jun 13", calls: 16500, errors: 160 },
  { date: "Jun 14", calls: 18200, errors: 190 },
  { date: "Jun 15", calls: 17500, errors: 170 },
  { date: "Jun 16", calls: 19800, errors: 210 },
]

export function ApiUsage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>API Usage</CardTitle>
        <CardDescription>API calls and error rates over the last 7 days</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="text-sm font-medium text-muted-foreground">Total API Calls</div>
              <div className="text-2xl font-bold">114,500</div>
              <div className="text-xs text-muted-foreground">Last 7 days</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm font-medium text-muted-foreground">Average Daily Calls</div>
              <div className="text-2xl font-bold">16,357</div>
              <div className="text-xs text-muted-foreground">Last 7 days</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm font-medium text-muted-foreground">Error Rate</div>
              <div className="text-2xl font-bold">1.03%</div>
              <div className="text-xs text-muted-foreground">Last 7 days</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm font-medium text-muted-foreground">Active API Keys</div>
              <div className="text-2xl font-bold">8</div>
              <div className="text-xs text-muted-foreground">Of 12 total keys</div>
            </CardContent>
          </Card>
        </div>

        <Chart className="h-[300px]">
          <ChartLegend className="justify-center mb-4">
            <ChartLegendItem name="API Calls" color="#3b82f6" />
            <ChartLegendItem name="Errors" color="#ef4444" />
          </ChartLegend>
          <ChartContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={apiUsageData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" className="text-sm text-muted-foreground" />
                <YAxis className="text-sm text-muted-foreground" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="calls" name="API Calls" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="errors" name="Errors" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </Chart>
      </CardContent>
    </Card>
  )
}
