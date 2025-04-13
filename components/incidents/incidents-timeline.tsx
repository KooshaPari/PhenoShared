import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { AlertCircle, Clock, CheckCircle2, MessageSquare, Users, Search, Wrench } from "lucide-react"

// Mock timeline data
const timelineEvents = [
  {
    id: "event_1",
    incidentId: "inc_1",
    type: "created",
    timestamp: "2023-06-16T10:30:00Z",
    user: {
      name: "System Monitor",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Incident automatically created due to API latency threshold breach",
  },
  {
    id: "event_2",
    incidentId: "inc_1",
    type: "assigned",
    timestamp: "2023-06-16T10:35:00Z",
    user: {
      name: "Alex Johnson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Incident assigned to Alex Johnson",
  },
  {
    id: "event_3",
    incidentId: "inc_1",
    type: "investigating",
    timestamp: "2023-06-16T10:40:00Z",
    user: {
      name: "Alex Johnson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Started investigation on API Gateway latency spike",
  },
  {
    id: "event_4",
    incidentId: "inc_1",
    type: "update",
    timestamp: "2023-06-16T11:15:00Z",
    user: {
      name: "Alex Johnson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Identified potential cause: Increased traffic from new agent deployment",
  },
  {
    id: "event_5",
    incidentId: "inc_1",
    type: "update",
    timestamp: "2023-06-16T11:45:00Z",
    user: {
      name: "Alex Johnson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Implementing rate limiting to mitigate the issue",
  },
  {
    id: "event_6",
    incidentId: "inc_2",
    type: "created",
    timestamp: "2023-06-16T09:15:00Z",
    user: {
      name: "Emily Davis",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Manually reported issue with knowledge base indexing",
  },
  {
    id: "event_7",
    incidentId: "inc_2",
    type: "assigned",
    timestamp: "2023-06-16T09:20:00Z",
    user: {
      name: "Sarah Williams",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Incident assigned to Sarah Williams",
  },
  {
    id: "event_8",
    incidentId: "inc_2",
    type: "investigating",
    timestamp: "2023-06-16T09:30:00Z",
    user: {
      name: "Sarah Williams",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    details: "Started investigation on knowledge base indexing failure",
  },
]

// Format timestamp
const formatTime = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

// Get event icon
const getEventIcon = (type: string) => {
  switch (type) {
    case "created":
      return <AlertCircle className="h-4 w-4 text-red-500" />
    case "assigned":
      return <Users className="h-4 w-4 text-blue-500" />
    case "investigating":
      return <Search className="h-4 w-4 text-amber-500" />
    case "update":
      return <MessageSquare className="h-4 w-4 text-purple-500" />
    case "mitigating":
      return <Wrench className="h-4 w-4 text-green-500" />
    case "resolved":
      return <CheckCircle2 className="h-4 w-4 text-green-500" />
    default:
      return <Clock className="h-4 w-4 text-muted-foreground" />
  }
}

// Get event badge
const getEventBadge = (type: string) => {
  switch (type) {
    case "created":
      return (
        <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20">
          Created
        </Badge>
      )
    case "assigned":
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
          Assigned
        </Badge>
      )
    case "investigating":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20">
          Investigating
        </Badge>
      )
    case "update":
      return (
        <Badge variant="outline" className="bg-purple-500/10 text-purple-500 border-purple-500/20">
          Update
        </Badge>
      )
    case "mitigating":
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
          Mitigating
        </Badge>
      )
    case "resolved":
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
          Resolved
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

export function IncidentsTimeline() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Incident Timeline</CardTitle>
        <CardDescription>Recent incident activity</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {timelineEvents.map((event, index) => (
            <div key={event.id} className="relative">
              {index !== 0 && <div className="absolute left-3.5 top-0 -bottom-6 w-px bg-border" />}
              <div className="flex gap-3">
                <div className="mt-1 bg-background p-1 rounded-full z-10">{getEventIcon(event.type)}</div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {getEventBadge(event.type)}
                    <span className="text-xs text-muted-foreground">{formatTime(event.timestamp)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={event.user.avatar || "/placeholder.svg"} alt={event.user.name} />
                      <AvatarFallback>{event.user.name.substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium">{event.user.name}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{event.details}</p>
                  <div className="text-xs text-muted-foreground">Incident #{event.incidentId.split("_")[1]}</div>
                </div>
              </div>
              {index === timelineEvents.length - 1 && (
                <div className="absolute left-3.5 bottom-0 h-6 w-px bg-background" />
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
