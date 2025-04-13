import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { MoreHorizontal, Pause, Play, RefreshCw, Trash2, Eye, Download } from "lucide-react"

// Mock training job data
const trainingJobs = [
  {
    id: "TJ-1001",
    name: "Research Agent Fine-tuning",
    agent: "Research Agent",
    model: "GPT-4o",
    status: "running",
    progress: 65,
    startTime: "2023-06-15T10:30:00Z",
    estimatedCompletion: "2023-06-15T16:30:00Z",
    datasetSize: "250 GB",
  },
  {
    id: "TJ-1002",
    name: "Code Generator Specialization",
    agent: "Code Generator",
    model: "Claude 3 Opus",
    status: "running",
    progress: 42,
    startTime: "2023-06-15T12:15:00Z",
    estimatedCompletion: "2023-06-16T00:15:00Z",
    datasetSize: "180 GB",
  },
  {
    id: "TJ-1003",
    name: "Content Writer Enhancement",
    agent: "Content Writer",
    model: "GPT-4o",
    status: "running",
    progress: 78,
    startTime: "2023-06-15T08:45:00Z",
    estimatedCompletion: "2023-06-15T14:45:00Z",
    datasetSize: "120 GB",
  },
  {
    id: "TJ-1004",
    name: "QA Tester Improvement",
    agent: "QA Tester",
    model: "Claude 3 Sonnet",
    status: "queued",
    progress: 0,
    startTime: null,
    estimatedCompletion: null,
    datasetSize: "90 GB",
  },
  {
    id: "TJ-1005",
    name: "Deployment Agent Training",
    agent: "Deployment Agent",
    model: "GPT-4o",
    status: "completed",
    progress: 100,
    startTime: "2023-06-14T14:00:00Z",
    estimatedCompletion: "2023-06-14T20:00:00Z",
    datasetSize: "150 GB",
  },
  {
    id: "TJ-1006",
    name: "Support Agent Training",
    agent: "Support Agent",
    model: "Claude 3 Haiku",
    status: "failed",
    progress: 35,
    startTime: "2023-06-14T09:30:00Z",
    estimatedCompletion: null,
    datasetSize: "75 GB",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string | null) => {
  if (!timestamp) return "—"
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function TrainingJobs() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Training Jobs</CardTitle>
        <CardDescription>Manage agent training and fine-tuning jobs</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Agent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Start Time</TableHead>
              <TableHead>Est. Completion</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trainingJobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell>
                  <div>
                    <div className="font-medium">{job.name}</div>
                    <div className="text-xs text-muted-foreground">ID: {job.id}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <div>
                    <div>{job.agent}</div>
                    <div className="text-xs text-muted-foreground">Model: {job.model}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      job.status === "completed"
                        ? "success"
                        : job.status === "running"
                          ? "default"
                          : job.status === "failed"
                            ? "destructive"
                            : "secondary"
                    }
                  >
                    {job.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <Progress value={job.progress} className="h-2" />
                    <div className="text-xs text-muted-foreground">{job.progress}%</div>
                  </div>
                </TableCell>
                <TableCell>{formatTimestamp(job.startTime)}</TableCell>
                <TableCell>{formatTimestamp(job.estimatedCompletion)}</TableCell>
                <TableCell className="text-right">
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
                        <Eye className="mr-2 h-4 w-4" /> View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        {job.status === "running" ? (
                          <>
                            <Pause className="mr-2 h-4 w-4" /> Pause
                          </>
                        ) : job.status === "queued" ? (
                          <>
                            <Play className="mr-2 h-4 w-4" /> Start
                          </>
                        ) : (
                          <>
                            <RefreshCw className="mr-2 h-4 w-4" /> Restart
                          </>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Download className="mr-2 h-4 w-4" /> Download Results
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" /> Cancel
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
