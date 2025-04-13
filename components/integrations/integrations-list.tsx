"use client"

import { CardFooter } from "@/components/ui/card"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Star } from "lucide-react"

// Mock integration data
const integrations = [
  {
    id: "1",
    name: "GitHub",
    description: "Connect to GitHub repositories for code access and management",
    category: "Development",
    popular: true,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "2",
    name: "Slack",
    description: "Send notifications and messages to Slack channels",
    category: "Communication",
    popular: true,
    connected: true,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "3",
    name: "MongoDB",
    description: "Connect to MongoDB databases for data storage and retrieval",
    category: "Databases",
    popular: false,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "4",
    name: "Google Drive",
    description: "Access and manage files in Google Drive",
    category: "Documents",
    popular: true,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "5",
    name: "Salesforce",
    description: "Integrate with Salesforce CRM for customer data",
    category: "CRM",
    popular: false,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "6",
    name: "Stripe",
    description: "Process payments and manage subscriptions",
    category: "E-commerce",
    popular: true,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "7",
    name: "Jira",
    description: "Track issues and manage projects with Jira",
    category: "Development",
    popular: false,
    connected: true,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "8",
    name: "Zendesk",
    description: "Manage customer support tickets and interactions",
    category: "Communication",
    popular: false,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "9",
    name: "AWS S3",
    description: "Store and retrieve data from Amazon S3",
    category: "Storage",
    popular: true,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "10",
    name: "Segment",
    description: "Collect, clean, and control customer data",
    category: "Analytics",
    popular: false,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "11",
    name: "Twilio",
    description: "Add messaging, voice, and video to your applications",
    category: "Communication",
    popular: false,
    connected: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "12",
    name: "HubSpot",
    description: "Manage marketing, sales, and customer service",
    category: "CRM",
    popular: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
]

export function IntegrationsList() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Available Integrations</h2>
        <div className="text-sm text-muted-foreground">Showing 12 of 48 integrations</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {integrations.map((integration) => (
          <Card key={integration.id} className="flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={integration.icon || "/placeholder.svg?height=40&width=40"}
                    alt={integration.name}
                    className="h-10 w-10 rounded-md border p-1"
                  />
                  <div>
                    <CardTitle className="text-lg">{integration.name}</CardTitle>
                    <CardDescription>{integration.category}</CardDescription>
                  </div>
                </div>
                {integration.popular && <Badge>Popular</Badge>}
              </div>
            </CardHeader>
            <CardContent className="flex-grow">
              <p className="text-sm">{integration.description}</p>
              <div className="flex items-center mt-4 text-sm">
                <div className="flex items-center">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < Math.floor(4.5) ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground"
                      }`}
                    />
                  ))}
                </div>
                <span className="ml-2">4.5 (124)</span>
              </div>
            </CardContent>
            <CardFooter>
              <Button variant={integration.connected ? "outline" : "default"} className="w-full">
                {integration.connected ? "Configure" : "Connect"}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="flex justify-center mt-6">
        <Button variant="outline">Load More</Button>
      </div>
    </div>
  )
}
