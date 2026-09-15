import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Eye, Download, BarChart2 } from "lucide-react"

// Mock conversation data
const conversations = [
  {
    id: "CONV-1001",
    agent: "Support Agent",
    user: "John Smith",
    topic: "Product Installation Issue",
    date: "2023-06-15T14:30:00Z",
    messages: 12,
    duration: "15m",
    sentiment: "positive",
    status: "completed",
    summary:
      "User needed help installing the software. Agent provided step-by-step instructions and resolved the issue.",
  },
  {
    id: "CONV-1002",
    agent: "Sales Agent",
    user: "Emily Johnson",
    topic: "Enterprise Plan Inquiry",
    date: "2023-06-15T12:15:00Z",
    messages: 8,
    duration: "10m",
    sentiment: "positive",
    status: "completed",
    summary: "User inquired about enterprise pricing. Agent provided details and scheduled a follow-up demo.",
  },
  {
    id: "CONV-1003",
    agent: "Research Agent",
    user: "Michael Brown",
    topic: "Market Analysis Request",
    date: "2023-06-15T10:45:00Z",
    messages: 15,
    duration: "22m",
    sentiment: "neutral",
    status: "completed",
    summary: "User requested market analysis for tech sector. Agent provided comprehensive report with key insights.",
  },
  {
    id: "CONV-1004",
    agent: "Support Agent",
    user: "Sarah Wilson",
    topic: "Account Access Problem",
    date: "2023-06-15T09:30:00Z",
    messages: 18,
    duration: "25m",
    sentiment: "negative",
    status: "escalated",
    summary: "User unable to access account. Agent troubleshooted but couldn't resolve. Escalated to security team.",
  },
  {
    id: "CONV-1005",
    agent: "Development Agent",
    user: "David Lee",
    topic: "API Integration Question",
    date: "2023-06-14T16:20:00Z",
    messages: 22,
    duration: "30m",
    sentiment: "neutral",
    status: "completed",
    summary: "User needed help with API integration. Agent provided code examples and documentation links.",
  },
  {
    id: "CONV-1006",
    agent: "Sales Agent",
    user: "Jennifer Martinez",
    topic: "Product Comparison",
    date: "2023-06-14T14:10:00Z",
    messages: 10,
    duration: "12m",
    sentiment: "positive",
    status: "completed",
    summary:
      "User comparing our product with competitors. Agent highlighted key differentiators and provided case studies.",
  },
  {
    id: "CONV-1007",
    agent: "Support Agent",
    user: "Robert Taylor",
    topic: "Billing Dispute",
    date: "2023-06-14T11:45:00Z",
    messages: 25,
    duration: "35m",
    sentiment: "negative",
    status: "escalated",
    summary: "User disputing recent charges. Agent reviewed account but needed to escalate to billing department.",
  },
  {
    id: "CONV-1008",
    agent: "Research Agent",
    user: "Lisa Anderson",
    topic: "Competitive Analysis",
    date: "2023-06-14T09:15:00Z",
    messages: 14,
    duration: "20m",
    sentiment: "neutral",
    status: "in-progress",
    summary: "User requesting detailed competitive analysis. Agent gathering information and preparing report.",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function ConversationsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Conversations</CardTitle>
        <CardDescription>Review and analyze agent-user interactions</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {conversations.map((conversation) => (
            <div key={conversation.id} className="border rounded-lg p-4">
              <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{conversation.topic}</h3>
                    <Badge
                      variant={
                        conversation.sentiment === "positive"
                          ? "success"
                          : conversation.sentiment === "negative"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {conversation.sentiment}
                    </Badge>
                    <Badge
                      variant={
                        conversation.status === "completed"
                          ? "outline"
                          : conversation.status === "escalated"
                            ? "destructive"
                            : "default"
                      }
                    >
                      {conversation.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={`/placeholder.svg?height=24&width=24`} alt={conversation.agent} />
                        <AvatarFallback>{conversation.agent.substring(0, 2)}</AvatarFallback>
                      </Avatar>
                      <span className="text-sm">{conversation.agent}</span>
                    </div>
                    <span className="text-sm text-muted-foreground">with</span>
                    <span className="text-sm">{conversation.user}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{conversation.summary}</p>
                </div>
                <div className="flex flex-col gap-2 md:text-right">
                  <div className="text-sm text-muted-foreground">{formatTimestamp(conversation.date)}</div>
                  <div className="text-sm">
                    {conversation.messages} messages · {conversation.duration}
                  </div>
                  <div className="flex gap-2 md:justify-end">
                    <Button variant="outline" size="sm">
                      <Eye className="mr-2 h-4 w-4" />
                      View
                    </Button>
                    <Button variant="outline" size="sm">
                      <BarChart2 className="mr-2 h-4 w-4" />
                      Analyze
                    </Button>
                    <Button variant="outline" size="sm">
                      <Download className="mr-2 h-4 w-4" />
                      Export
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-muted-foreground">Showing 8 of 24 conversations</div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled>
              Previous
            </Button>
            <Button variant="outline" size="sm">
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
