"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function IntegrationPatterns() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Integration Patterns</CardTitle>
        <CardDescription>Visualize integration patterns</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Event Flow</h3>
          <img src="/event-flow.png" alt="Event Flow Diagram" />
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Service Communication</h3>
          <img src="/service-communication.png" alt="Service Communication Diagram" />
        </div>
      </CardContent>
    </Card>
  )
}
