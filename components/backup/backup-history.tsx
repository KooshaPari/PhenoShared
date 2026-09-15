import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Download, RotateCcw, Info, Trash2 } from "lucide-react"

// Mock backup data
const backups = [
  {
    id: "backup_1",
    name: "Daily Backup",
    timestamp: "2023-06-16T00:00:00Z",
    size: "245 MB",
    type: "automatic",
    status: "completed",
    items: {
      agents: 24,
      workflows: 18,
      knowledge: 12,
      settings: true,
    },
    retention: "30 days",
  },
  {
    id: "backup_2",
    name: "Pre-Deployment Backup",
    timestamp: "2023-06-15T14:30:00Z",
    size: "240 MB",
    type: "manual",
    status: "completed",
    items: {
      agents: 24,
      workflows: 18,
      knowledge: 12,
      settings: true,
    },
    retention: "90 days",
  },
  {
    id: "backup_3",
    name: "Daily Backup",
    timestamp: "2023-06-15T00:00:00Z",
    size: "238 MB",
    type: "automatic",
    status: "completed",
    items: {
      agents: 23,
      workflows: 18,
      knowledge: 12,
      settings: true,
    },
    retention: "30 days",
  },
  {
    id: "backup_4",
    name: "Weekly Backup",
    timestamp: "2023-06-11T00:00:00Z",
    size: "235 MB",
    type: "automatic",
    status: "completed",
    items: {
      agents: 23,
      workflows: 17,
      knowledge: 12,
      settings: true,
    },
    retention: "90 days",
  },
  {
    id: "backup_5",
    name: "Pre-Update Backup",
    timestamp: "2023-06-10T09:15:00Z",
    size: "230 MB",
    type: "manual",
    status: "completed",
    items: {
      agents: 22,
      workflows: 17,
      knowledge: 11,
      settings: true,
    },
    retention: "90 days",
  },
  {
    id: "backup_6",
    name: "Monthly Backup",
    timestamp: "2023-06-01T00:00:00Z",
    size: "225 MB",
    type: "automatic",
    status: "completed",
    items: {
      agents: 22,
      workflows: 16,
      knowledge: 11,
      settings: true,
    },
    retention: "365 days",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function BackupHistory() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Backup History</CardTitle>
        <CardDescription>View and manage your system backups</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Backup</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Retention</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {backups.map((backup) => (
              <TableRow key={backup.id}>
                <TableCell>
                  <div>
                    <div className="font-medium">{backup.name}</div>
                    <div className="text-xs text-muted-foreground">ID: {backup.id}</div>
                  </div>
                </TableCell>
                <TableCell>{formatTimestamp(backup.timestamp)}</TableCell>
                <TableCell>
                  <Badge variant={backup.type === "automatic" ? "outline" : "secondary"}>{backup.type}</Badge>
                </TableCell>
                <TableCell>{backup.size}</TableCell>
                <TableCell>{backup.retention}</TableCell>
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
                        <Info className="mr-2 h-4 w-4" /> View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <RotateCcw className="mr-2 h-4 w-4" /> Restore
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Download className="mr-2 h-4 w-4" /> Download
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
      </CardContent>
    </Card>
  )
}
