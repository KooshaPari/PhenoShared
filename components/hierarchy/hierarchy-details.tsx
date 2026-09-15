import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MoreHorizontal, Plus } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type AgentPod = {
  id: string
  name: string
  type: "cross-functional" | "departmental" | "specialized"
  members: number
  status: "active" | "inactive" | "forming"
  lead: string
}

const pods: AgentPod[] = [
  {
    id: "1",
    name: "Growth Pod",
    type: "cross-functional",
    members: 5,
    status: "active",
    lead: "AI CMO",
  },
  {
    id: "2",
    name: "Innovation Pod",
    type: "cross-functional",
    members: 4,
    status: "active",
    lead: "AI CTO",
  },
  {
    id: "3",
    name: "Security Pod",
    type: "cross-functional",
    members: 3,
    status: "active",
    lead: "Security Agent",
  },
  {
    id: "4",
    name: "Operations Pod",
    type: "cross-functional",
    members: 4,
    status: "active",
    lead: "AI COO",
  },
  {
    id: "5",
    name: "Customer Success Pod",
    type: "cross-functional",
    members: 3,
    status: "forming",
    lead: "Support Lead Agent",
  },
]

type AgentRole = {
  id: string
  name: string
  department: string
  supervisor: string
  subordinates: number
  status: "active" | "inactive" | "training"
}

const roles: AgentRole[] = [
  {
    id: "1",
    name: "AI CEO",
    department: "Executive",
    supervisor: "Human Oversight",
    subordinates: 4,
    status: "active",
  },
  {
    id: "2",
    name: "AI CTO",
    department: "Technology",
    supervisor: "AI CEO",
    subordinates: 6,
    status: "active",
  },
  {
    id: "3",
    name: "AI CFO",
    department: "Finance",
    supervisor: "AI CEO",
    subordinates: 3,
    status: "active",
  },
  {
    id: "4",
    name: "AI COO",
    department: "Operations",
    supervisor: "AI CEO",
    subordinates: 5,
    status: "active",
  },
  {
    id: "5",
    name: "AI CMO",
    department: "Marketing",
    supervisor: "AI CEO",
    subordinates: 4,
    status: "active",
  },
  {
    id: "6",
    name: "Lead Developer Agent",
    department: "Technology",
    supervisor: "AI CTO",
    subordinates: 3,
    status: "active",
  },
  {
    id: "7",
    name: "Security Agent",
    department: "Technology",
    supervisor: "AI CTO",
    subordinates: 2,
    status: "active",
  },
  {
    id: "8",
    name: "Support Lead Agent",
    department: "Operations",
    supervisor: "AI COO",
    subordinates: 2,
    status: "training",
  },
]

export function HierarchyDetails() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Agent Organization</CardTitle>
            <CardDescription>Roles, pods, and teams</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="pods">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="pods">Agent Pods</TabsTrigger>
            <TabsTrigger value="roles">Agent Roles</TabsTrigger>
          </TabsList>

          <TabsContent value="pods" className="mt-4">
            <div className="flex justify-end mb-4">
              <Button size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Create Pod
              </Button>
            </div>
            <div className="space-y-4">
              {pods.map((pod) => (
                <div key={pod.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={
                        pod.type === "cross-functional"
                          ? "default"
                          : pod.type === "departmental"
                            ? "secondary"
                            : "outline"
                      }
                      className="capitalize"
                    >
                      {pod.type}
                    </Badge>
                    <div>
                      <div className="font-medium">{pod.name}</div>
                      <div className="text-xs text-muted-foreground">Lead: {pod.lead}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-sm text-right">
                      <div>
                        <Badge
                          variant={
                            pod.status === "active" ? "success" : pod.status === "inactive" ? "secondary" : "warning"
                          }
                          className="capitalize"
                        >
                          {pod.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{pod.members} Members</div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                        <DropdownMenuItem>Manage Members</DropdownMenuItem>
                        <DropdownMenuItem>Change Lead</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Disband Pod</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="roles" className="mt-4">
            <div className="flex justify-end mb-4">
              <Button size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Create Role
              </Button>
            </div>
            <div className="space-y-4">
              {roles.map((role) => (
                <div key={role.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="font-medium">{role.name}</div>
                      <div className="text-xs text-muted-foreground">Department: {role.department}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-sm text-right">
                      <div>
                        <Badge
                          variant={
                            role.status === "active" ? "success" : role.status === "inactive" ? "secondary" : "warning"
                          }
                          className="capitalize"
                        >
                          {role.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">Reports to: {role.supervisor}</div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                        <DropdownMenuItem>Edit Role</DropdownMenuItem>
                        <DropdownMenuItem>View Subordinates ({role.subordinates})</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Reassign Role</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
