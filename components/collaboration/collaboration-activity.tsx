import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Bot, Workflow, Database, FileText, MessageSquare, UserPlus, Edit, Share2, Download } from "lucide-react"

// Mock activity data
const activities = [
  {
    id: "activity_1",
    user: {
      name: "Sarah Williams",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    action: "edited",
    resource: {
      type: "agent",
      name: "Customer Support Agent",
    },
    timestamp: "2023-06-16T11:30:00Z",
  },
  {
    id: "activity_2",
    user: {
      name: "Michael Brown",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    action: "shared",
    resource: {
      type: "workflow",
      name: "Data Processing Pipeline",
    },
    timestamp: "2023-06-16T10:15:00Z",
    sharedWith: "David Wilson",
  },
  {
    id: "activity_3",
    user: {
      name: "Emily Davis",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    action: "commented",
    resource: {
      type: "agent",
      name: "Content Generation Agent",
    },
    timestamp: "2023-06-16T09:45:00Z",
    comment: "We should improve the prompt template for better results.",
  },
  {
    id: "activity_4",
    user: {
      name: "Alex Johnson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    action: "added",
    resource: {
      type: "team",
      name: "Team Member",
    },
    timestamp: "2023-06-16T09:00:00Z",
    newMember: "David Wilson",
  },
  {
    id: "activity_5",
    user: {
      name: "David Wilson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    action: "exported",
    resource: {
      type: "knowledge",
      name: "Customer Data",
    },
    timestamp: "2023-06-16T08:30:00Z",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 60) {
    return `${diffMins} min${diffMins !== 1 ? "s" : ""} ago`
  } else if (diffHours < 24) {
    return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`
  } else {
    return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`
  }
}

// Get icon based on resource type
const getResourceIcon = (type: string) => {
  switch (type) {
    case "agent":
      return <Bot className="h-4 w-4" />
    case "workflow":
      return <Workflow className="h-4 w-4" />
    case "knowledge":
      return <Database className="h-4 w-4" />
    case "document":
      return <FileText className="h-4 w-4" />
    case "team":
      return <UserPlus className="h-4 w-4" />
    default:
      return <FileText className="h-4 w-4" />
  }
}

// Get icon based on action
const getActionIcon = (action: string) => {
  switch (action) {
    case "edited":
      return <Edit className="h-4 w-4" />
    case "shared":
      return <Share2 className="h-4 w-4" />
    case "commented":
      return <MessageSquare className="h-4 w-4" />
    case "added":
      return <UserPlus className="h-4 w-4" />
    case "exported":
      return <Download className="h-4 w-4" />
    default:
      return <Edit className="h-4 w-4" />
  }
}

export function CollaborationActivity() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>Recent team collaboration activity</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {activities.map((activity) => (
            <div key={activity.id} className="flex gap-4">
              <Avatar>
                <AvatarImage src={activity.user.avatar || "/placeholder.svg"} alt={activity.user.name} />
                <AvatarFallback>{activity.user.name.substring(0, 2)}</AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{activity.user.name}</span>
                  <Badge variant="outline" className="flex items-center gap-1">
                    {getActionIcon(activity.action)}
                    {activity.action}
                  </Badge>
                  <Badge variant="outline" className="flex items-center gap-1">
                    {getResourceIcon(activity.resource.type)}
                    {activity.resource.type}
                  </Badge>
                </div>
                <p className="text-sm">
                  {activity.action === "shared" ? (
                    <>
                      Shared <span className="font-medium">{activity.resource.name}</span> with{" "}
                      <span className="font-medium">{activity.sharedWith}</span>
                    </>
                  ) : activity.action === "commented" ? (
                    <>
                      Commented on <span className="font-medium">{activity.resource.name}</span>:{" "}
                      <span className="italic">"{activity.comment}"</span>
                    </>
                  ) : activity.action === "added" ? (
                    <>
                      Added <span className="font-medium">{activity.newMember}</span> to the team
                    </>
                  ) : (
                    <>
                      {activity.action} <span className="font-medium">{activity.resource.name}</span>
                    </>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">{formatTimestamp(activity.timestamp)}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
