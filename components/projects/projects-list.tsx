import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { MoreHorizontal, Play, Pause, RefreshCw, Trash2, Edit, Eye, Bot } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

type Project = {
  id: string
  name: string
  description: string
  status: "active" | "paused" | "completed" | "planning"
  progress: number
  agents: number
  lead: {
    name: string
    avatar: string
  }
  created: string
  updated: string
}

const projects: Project[] = [
  {
    id: "1",
    name: "AI-Powered Content Platform",
    description: "Automated content generation and optimization platform",
    status: "active",
    progress: 75,
    agents: 6,
    lead: {
      name: "Alex Morgan",
      avatar: "AM",
    },
    created: "2023-04-01",
    updated: "2 days ago",
  },
  {
    id: "2",
    name: "Smart Customer Support",
    description: "Intelligent customer service automation",
    status: "active",
    progress: 45,
    agents: 4,
    lead: {
      name: "Jamie Chen",
      avatar: "JC",
    },
    created: "2023-03-15",
    updated: "1 day ago",
  },
  {
    id: "3",
    name: "Autonomous Code Review",
    description: "AI-driven code quality and security analysis",
    status: "active",
    progress: 90,
    agents: 5,
    lead: {
      name: "Taylor Swift",
      avatar: "TS",
    },
    created: "2023-02-28",
    updated: "3 hours ago",
  },
  {
    id: "4",
    name: "Predictive Analytics Dashboard",
    description: "Business intelligence with predictive capabilities",
    status: "paused",
    progress: 50,
    agents: 3,
    lead: {
      name: "Morgan Freeman",
      avatar: "MF",
    },
    created: "2023-03-10",
    updated: "5 days ago",
  },
  {
    id: "5",
    name: "Automated Research Assistant",
    description: "Research automation and knowledge synthesis",
    status: "completed",
    progress: 100,
    agents: 7,
    lead: {
      name: "Riley Johnson",
      avatar: "RJ",
    },
    created: "2023-01-15",
    updated: "1 week ago",
  },
  {
    id: "6",
    name: "Sales Intelligence Suite",
    description: "AI-enhanced sales forecasting and lead generation",
    status: "planning",
    progress: 15,
    agents: 2,
    lead: {
      name: "Casey Kim",
      avatar: "CK",
    },
    created: "2023-03-28",
    updated: "12 hours ago",
  },
]

export function ProjectsList() {
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[300px]">Project</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead>Agents</TableHead>
            <TableHead>Lead</TableHead>
            <TableHead>Last Updated</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((project) => (
            <TableRow key={project.id}>
              <TableCell>
                <div>
                  <div className="font-medium">{project.name}</div>
                  <div className="text-sm text-muted-foreground">{project.description}</div>
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={
                    project.status === "active"
                      ? "default"
                      : project.status === "paused"
                        ? "secondary"
                        : project.status === "completed"
                          ? "success"
                          : "outline"
                  }
                >
                  {project.status}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Progress value={project.progress} className="h-2 w-[100px]" />
                  <span className="text-xs text-muted-foreground">{project.progress}%</span>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Bot className="h-4 w-4 text-muted-foreground" />
                  <span>{project.agents}</span>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={`/placeholder.svg?height=32&width=32`} alt={project.lead.name} />
                    <AvatarFallback>{project.lead.avatar}</AvatarFallback>
                  </Avatar>
                  <span className="text-sm">{project.lead.name}</span>
                </div>
              </TableCell>
              <TableCell>{project.updated}</TableCell>
              <TableCell>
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
                      <Eye className="mr-2 h-4 w-4" /> View
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Edit className="mr-2 h-4 w-4" /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      {project.status === "active" ? (
                        <>
                          <Pause className="mr-2 h-4 w-4" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" /> Start
                        </>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <RefreshCw className="mr-2 h-4 w-4" /> Restart
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
