import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, AlertTriangle, AlertCircle, Clock, CheckCircle2, MessageSquare, Users } from "lucide-react"

// Mock incidents data
const activeIncidents = [
  {
    id: "inc_1",
    title: "API Gateway Latency Spike",
    description: "Increased latency in API Gateway affecting multiple agents",
    severity: "critical",
    status: "investigating",
    created: "2023-06-16T10:30:00Z",
    updated: "2023-06-16T11:45:00Z",
    assignee: {
      name: "Alex Johnson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    affectedSystems: ["API Gateway", "Agent Network"],
    progress: 25,
  },
  {
    id: "inc_2",
    title: "Knowledge Base Indexing Failure",
    description: "Scheduled knowledge base indexing job failing consistently",
    severity: "high",
    status: "identified",
    created: "2023-06-16T09:15:00Z",
    updated: "2023-06-16T11:30:00Z",
    assignee: {
      name: "Sarah Williams",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    affectedSystems: ["Knowledge Base", "Search Service"],
    progress: 50,
  },
  {
    id: "inc_3",
    title: "Model Inference Timeout",
    description: "Intermittent timeouts during model inference for specific requests",
    severity: "high",
    status: "mitigating",
    created: "2023-06-16T08:45:00Z",
    updated: "2023-06-16T11:00:00Z",
    assignee: {
      name: "Michael Brown",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    affectedSystems: ["Model Service", "Inference API"],
    progress: 75,
  },
]

const resolvedIncidents = [
  {
    id: "inc_4",
    title: "Database Connection Pool Exhaustion",
    description: "Connection pool exhaustion causing intermittent failures",
    severity: "critical",
    status: "resolved",
    created: "2023-06-15T14:30:00Z",
    updated: "2023-06-15T18:45:00Z",
    resolved: "2023-06-15T18:45:00Z",
    assignee: {
      name: "David Wilson",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    affectedSystems: ["Database", "Agent Service"],
    resolution: "Increased connection pool size and implemented connection timeout",
    progress: 100,
  },
  {
    id: "inc_5",
    title: "Authentication Service Degradation",
    description: "Increased latency in authentication service",
    severity: "high",
    status: "resolved",
    created: "2023-06-14T10:15:00Z",
    updated: "2023-06-14T13:30:00Z",
    resolved: "2023-06-14T13:30:00Z",
    assignee: {
      name: "Emily Davis",
      avatar: "/placeholder.svg?height=32&width=32",
    },
    affectedSystems: ["Auth Service", "User Management"],
    resolution: "Scaled up authentication service and optimized token validation",
    progress: 100,
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

// Get time since
const getTimeSince = (timestamp: string) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)

  if (diffMins < 60) {
    return `${diffMins}m ago`
  } else {
    return `${diffHours}h ${diffMins % 60}m ago`
  }
}

// Get severity badge
const getSeverityBadge = (severity: string) => {
  switch (severity) {
    case "critical":
      return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <AlertCircle className="h-3 w-3" /> Critical
        </Badge>
      )
    case "high":
      return (
        <Badge variant="destructive" className="bg-amber-500 hover:bg-amber-500/80 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> High
        </Badge>
      )
    case "medium":
      return (
        <Badge
          variant="outline"
          className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20 flex items-center gap-1"
        >
          <AlertTriangle className="h-3 w-3" /> Medium
        </Badge>
      )
    case "low":
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> Low
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

// Get status badge
const getStatusBadge = (status: string) => {
  switch (status) {
    case "investigating":
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20 flex items-center gap-1">
          <Clock className="h-3 w-3" /> Investigating
        </Badge>
      )
    case "identified":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> Identified
        </Badge>
      )
    case "mitigating":
      return (
        <Badge
          variant="outline"
          className="bg-purple-500/10 text-purple-500 border-purple-500/20 flex items-center gap-1"
        >
          <Users className="h-3 w-3" /> Mitigating
        </Badge>
      )
    case "resolved":
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20 flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" /> Resolved
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

export function IncidentsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Incidents</CardTitle>
        <CardDescription>View and manage system incidents</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="active">
          <TabsList className="grid grid-cols-2 mb-4">
            <TabsTrigger value="active">Active Incidents</TabsTrigger>
            <TabsTrigger value="resolved">Resolved Incidents</TabsTrigger>
          </TabsList>
          <TabsContent value="active" className="space-y-4">
            {activeIncidents.map((incident) => (
              <div key={incident.id} className="border rounded-lg p-4">
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">{incident.title}</h3>
                      {getSeverityBadge(incident.severity)}
                      {getStatusBadge(incident.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">{incident.description}</p>
                    <div className="flex flex-wrap gap-2">
                      {incident.affectedSystems.map((system) => (
                        <Badge key={system} variant="outline">
                          {system}
                        </Badge>
                      ))}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage
                            src={incident.assignee.avatar || "/placeholder.svg"}
                            alt={incident.assignee.name}
                          />
                          <AvatarFallback>{incident.assignee.name.substring(0, 2)}</AvatarFallback>
                        </Avatar>
                        <span>{incident.assignee.name}</span>
                      </div>
                      <span>•</span>
                      <span>Created: {getTimeSince(incident.created)}</span>
                      <span>•</span>
                      <span>Updated: {getTimeSince(incident.updated)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 md:text-right">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Resolution Progress</span>
                      <span className="text-sm font-medium">{incident.progress}%</span>
                    </div>
                    <Progress value={incident.progress} className="h-2 w-full md:w-40" />
                    <div className="flex gap-2 md:justify-end mt-2">
                      <Button variant="outline" size="sm">
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Update
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuItem>View Details</DropdownMenuItem>
                          <DropdownMenuItem>Reassign</DropdownMenuItem>
                          <DropdownMenuItem>Escalate</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem>Mark as Resolved</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </TabsContent>
          <TabsContent value="resolved" className="space-y-4">
            {resolvedIncidents.map((incident) => (
              <div key={incident.id} className="border rounded-lg p-4">
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">{incident.title}</h3>
                      {getSeverityBadge(incident.severity)}
                      {getStatusBadge(incident.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">{incident.description}</p>
                    <div className="flex flex-wrap gap-2">
                      {incident.affectedSystems.map((system) => (
                        <Badge key={system} variant="outline">
                          {system}
                        </Badge>
                      ))}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <span className="font-medium">Resolution:</span> {incident.resolution}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage
                            src={incident.assignee.avatar || "/placeholder.svg"}
                            alt={incident.assignee.name}
                          />
                          <AvatarFallback>{incident.assignee.name.substring(0, 2)}</AvatarFallback>
                        </Avatar>
                        <span>{incident.assignee.name}</span>
                      </div>
                      <span>•</span>
                      <span>Created: {formatTimestamp(incident.created)}</span>
                      <span>•</span>
                      <span>Resolved: {formatTimestamp(incident.resolved)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 md:text-right">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Resolution Time</span>
                      <span className="text-sm font-medium">
                        {Math.round(
                          (new Date(incident.resolved).getTime() - new Date(incident.created).getTime()) / (1000 * 60),
                        )}{" "}
                        min
                      </span>
                    </div>
                    <Progress value={incident.progress} className="h-2 w-full md:w-40" />
                    <div className="flex gap-2 md:justify-end mt-2">
                      <Button variant="outline" size="sm">
                        <MessageSquare className="mr-2 h-4 w-4" />
                        View Report
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuItem>View Details</DropdownMenuItem>
                          <DropdownMenuItem>Export Report</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem>Reopen Incident</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
