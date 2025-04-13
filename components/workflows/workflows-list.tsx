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
import { MoreHorizontal, Play, Pause, RefreshCw, Trash2, Edit, Eye } from "lucide-react"

type Workflow = {
  id: string
  name: string
  status: "running" | "paused" | "completed" | "failed"
  progress: number
  agents: number
  created: string
  lastRun: string
}

const workflows: Workflow[] = [
  {
    id: "1",
    name: "Data Analysis Pipeline",
    status: "running",
    progress: 75,
    agents: 3,
    created: "2023-04-01",
    lastRun: "2 minutes ago",
  },
  {
    id: "2",
    name: "Code Review Process",
    status: "running",
    progress: 45,
    agents: 2,
    created: "2023-03-15",
    lastRun: "15 minutes ago",
  },
  {
    id: "3",
    name: "Content Generation",
    status: "running",
    progress: 90,
    agents: 4,
    created: "2023-02-28",
    lastRun: "30 minutes ago",
  },
  {
    id: "4",
    name: "Bug Triage Workflow",
    status: "paused",
    progress: 50,
    agents: 3,
    created: "2023-03-10",
    lastRun: "2 days ago",
  },
  {
    id: "5",
    name: "Deployment Pipeline",
    status: "completed",
    progress: 100,
    agents: 5,
    created: "2023-01-15",
    lastRun: "1 day ago",
  },
  {
    id: "6",
    name: "Customer Support Routing",
    status: "failed",
    progress: 35,
    agents: 2,
    created: "2023-03-28",
    lastRun: "3 hours ago",
  },
]

export function WorkflowsList() {
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[300px]">Name</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead>Agents</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Last Run</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workflows.map((workflow) => (
            <TableRow key={workflow.id}>
              <TableCell className="font-medium">{workflow.name}</TableCell>
              <TableCell>
                <Badge
                  variant={
                    workflow.status === "running"
                      ? "default"
                      : workflow.status === "paused"
                        ? "secondary"
                        : workflow.status === "completed"
                          ? "success"
                          : "destructive"
                  }
                >
                  {workflow.status}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Progress value={workflow.progress} className="h-2 w-[100px]" />
                  <span className="text-xs text-muted-foreground">{workflow.progress}%</span>
                </div>
              </TableCell>
              <TableCell>{workflow.agents}</TableCell>
              <TableCell>{workflow.created}</TableCell>
              <TableCell>{workflow.lastRun}</TableCell>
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
                      {workflow.status === "running" ? (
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
