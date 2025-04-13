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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

const data = [
  { name: "API Gateway", errors: 12, warnings: 24 },
  { name: "Research Agent", errors: 5, warnings: 15 },
  { name: "Code Generator", errors: 8, warnings: 18 },
  { name: "QA Tester", errors: 3, warnings: 9 },
  { name: "Deployment Agent", errors: 15, warnings: 30 },
  { name: "Content Writer", errors: 2, warnings: 6 },
]

const errorDetails = [
  {
    id: 1,
    component: "Deployment Agent",
    message: "Failed to connect to deployment server",
    count: 8,
    status: "critical",
  },
  { id: 2, component: "API Gateway", message: "Rate limit exceeded", count: 6, status: "high" },
  { id: 3, component: "Code Generator", message: "Invalid syntax in generated code", count: 5, status: "medium" },
  { id: 4, component: "API Gateway", message: "Timeout on external API call", count: 4, status: "medium" },
  { id: 5, component: "Research Agent", message: "Data source unavailable", count: 3, status: "low" },
]

export function ErrorRates() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Error Rates</CardTitle>
        <CardDescription>System errors and warnings by component</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Chart className="h-[300px]">
            <ChartLegend className="justify-center mb-4">
              <ChartLegendItem name="Errors" color="#f43f5e" />
              <ChartLegendItem name="Warnings" color="#f59e0b" />
            </ChartLegend>
            <ChartContainer>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" className="text-sm text-muted-foreground" />
                  <YAxis className="text-sm text-muted-foreground" />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="errors" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="warnings" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </Chart>

          <div>
            <h3 className="text-sm font-medium mb-4">Top Error Details</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Component</TableHead>
                  <TableHead>Error</TableHead>
                  <TableHead>Count</TableHead>
                  <TableHead>Priority</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {errorDetails.map((error) => (
                  <TableRow key={error.id}>
                    <TableCell className="font-medium">{error.component}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{error.message}</TableCell>
                    <TableCell>{error.count}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          error.status === "critical"
                            ? "destructive"
                            : error.status === "high"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {error.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
