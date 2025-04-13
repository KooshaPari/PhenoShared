import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Mail, MessageSquare, Shield, UserCog, UserMinus } from "lucide-react"

// Mock team members data
const teamMembers = [
  {
    id: "user_1",
    name: "Alex Johnson",
    email: "alex.johnson@example.com",
    role: "Admin",
    avatar: "/placeholder.svg?height=40&width=40",
    status: "active",
    lastActive: "2023-06-16T10:30:00Z",
  },
  {
    id: "user_2",
    name: "Sarah Williams",
    email: "sarah.williams@example.com",
    role: "Developer",
    avatar: "/placeholder.svg?height=40&width=40",
    status: "active",
    lastActive: "2023-06-16T11:45:00Z",
  },
  {
    id: "user_3",
    name: "Michael Brown",
    email: "michael.brown@example.com",
    role: "Data Scientist",
    avatar: "/placeholder.svg?height=40&width=40",
    status: "active",
    lastActive: "2023-06-16T09:15:00Z",
  },
  {
    id: "user_4",
    name: "Emily Davis",
    email: "emily.davis@example.com",
    role: "Product Manager",
    avatar: "/placeholder.svg?height=40&width=40",
    status: "inactive",
    lastActive: "2023-06-15T16:20:00Z",
  },
  {
    id: "user_5",
    name: "David Wilson",
    email: "david.wilson@example.com",
    role: "Developer",
    avatar: "/placeholder.svg?height=40&width=40",
    status: "active",
    lastActive: "2023-06-16T08:30:00Z",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 60) {
    return `${diffMins} min${diffMins !== 1 ? "s" : ""} ago`
  } else if (diffHours < 24) {
    return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`
  } else {
    return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`
  }
}

export function TeamMembers() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team Members</CardTitle>
        <CardDescription>Manage your team and permissions</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {teamMembers.map((member) => (
          <div key={member.id} className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                <AvatarFallback>{member.name.substring(0, 2)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="font-medium">{member.name}</div>
                <div className="text-xs text-muted-foreground">{member.email}</div>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={member.role === "Admin" ? "default" : "outline"}>{member.role}</Badge>
                  <Badge variant={member.status === "active" ? "success" : "secondary"} className="text-xs px-1 py-0">
                    {member.status === "active" ? "Online" : "Offline"}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-xs text-muted-foreground">{formatTimestamp(member.lastActive)}</div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuItem>
                    <Mail className="mr-2 h-4 w-4" /> Send Email
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <MessageSquare className="mr-2 h-4 w-4" /> Message
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <UserCog className="mr-2 h-4 w-4" /> Edit Role
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Shield className="mr-2 h-4 w-4" /> Permissions
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive">
                    <UserMinus className="mr-2 h-4 w-4" /> Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ))}
        <Button variant="outline" className="w-full mt-4">
          View All Team Members
        </Button>
      </CardContent>
    </Card>
  )
}
