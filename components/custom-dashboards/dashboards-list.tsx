import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Edit, Copy, Share2, Trash2, Eye } from "lucide-react"

// Mock dashboards data
const dashboards = [
  {
    id: "dash_1",
    name: "Executive Overview",
    description: "High-level metrics for executive team",
    created: "2023-05-10T10:30:00Z",
    lastModified: "2023-06-15T14:20:00Z",
    createdBy: "Admin User",
    widgets: 8,
    shared: true,
    favorite: true,
  },
  {
    id: "dash_2",
    name: "Agent Performance",
    description: "Detailed agent performance metrics",
    created: "2023-05-15T14:20:00Z",
    lastModified: "2023-06-14T11:30:00Z",
    createdBy: "Admin User",
    widgets: 6,
    shared: true,
    favorite: false,
  },
  {
    id: "dash_3",
    name: "Workflow Analytics",
    description: "Workflow execution and performance metrics",
    created: "2023-06-01T09:15:00Z",
    lastModified: "2023-06-10T16:45:00Z",
    createdBy: "Data Analyst",
    widgets: 5,
    shared: false,
    favorite: true,
  },
  {
    id: "dash_4",
    name: "Knowledge Base Insights",
    description: "Knowledge base usage and effectiveness",
    created: "2023-06-05T16:45:00Z",
    lastModified: "2023-06-12T10:15:00Z",
    createdBy: "Content Manager",
    widgets: 4,
    shared: false,
    favorite: false,
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function DashboardsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Dashboards</CardTitle>
        <CardDescription>View and manage your custom dashboards</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {dashboards.map((dashboard) => (
            <div key={dashboard.id} className="border rounded-lg p-4">
              <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{dashboard.name}</h3>
                    {dashboard.favorite && <Badge variant="secondary">Favorite</Badge>}
                    {dashboard.shared && <Badge variant="outline">Shared</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">{dashboard.description}</p>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Created by: {dashboard.createdBy}</span>
                    <span>•</span>
                    <span>Last modified: {formatTimestamp(dashboard.lastModified)}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 md:text-right">
                  <div className="text-sm">{dashboard.widgets} widgets</div>
                  <div className="flex gap-2 md:justify-end">
                    <Button variant="outline" size="sm">
                      <Eye className="mr-2 h-4 w-4" />
                      View
                    </Button>
                    <Button variant="outline" size="sm">
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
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
                        <DropdownMenuItem>
                          <Copy className="mr-2 h-4 w-4" /> Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Share2 className="mr-2 h-4 w-4" /> Share
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive">
                          <Trash2 className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
