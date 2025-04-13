import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Search, MoreHorizontal, FileText, Globe, Database, RefreshCw, Trash2, Edit, Eye } from "lucide-react"

// Mock knowledge source data
const knowledgeSources = [
  {
    id: "KS-1001",
    name: "Company Documentation",
    type: "Document Repository",
    status: "active",
    lastUpdated: "2023-06-15T10:30:00Z",
    documentCount: 45,
    size: "120 MB",
    agents: ["Research Agent", "Support Agent"],
  },
  {
    id: "KS-1002",
    name: "Product Knowledge Base",
    type: "Document Repository",
    status: "active",
    lastUpdated: "2023-06-14T15:45:00Z",
    documentCount: 78,
    size: "240 MB",
    agents: ["Sales Agent", "Support Agent"],
  },
  {
    id: "KS-1003",
    name: "Customer Support FAQ",
    type: "Web Crawler",
    status: "active",
    lastUpdated: "2023-06-15T08:20:00Z",
    documentCount: 32,
    size: "85 MB",
    agents: ["Support Agent"],
  },
  {
    id: "KS-1004",
    name: "Technical Documentation",
    type: "Document Repository",
    status: "updating",
    lastUpdated: "2023-06-15T14:10:00Z",
    documentCount: 124,
    size: "350 MB",
    agents: ["Development Agent", "QA Agent"],
  },
  {
    id: "KS-1005",
    name: "Market Research Data",
    type: "Database Connection",
    status: "active",
    lastUpdated: "2023-06-13T11:30:00Z",
    documentCount: 56,
    size: "180 MB",
    agents: ["Research Agent", "Sales Agent"],
  },
  {
    id: "KS-1006",
    name: "Competitor Analysis",
    type: "Web Crawler",
    status: "error",
    lastUpdated: "2023-06-14T09:15:00Z",
    documentCount: 18,
    size: "45 MB",
    agents: ["Research Agent"],
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function KnowledgeSources() {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle>Knowledge Sources</CardTitle>
            <CardDescription>Manage your agent knowledge sources</CardDescription>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input type="search" placeholder="Search sources..." className="pl-8 w-[250px]" />
            </div>
            <Button variant="outline" size="icon">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList>
            <TabsTrigger value="all">All Sources</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="web">Web Sources</TabsTrigger>
            <TabsTrigger value="database">Databases</TabsTrigger>
          </TabsList>
          <TabsContent value="all" className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Agents</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {knowledgeSources.map((source) => (
                  <TableRow key={source.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {source.type === "Document Repository" ? (
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        ) : source.type === "Web Crawler" ? (
                          <Globe className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Database className="h-4 w-4 text-muted-foreground" />
                        )}
                        <div>
                          <div className="font-medium">{source.name}</div>
                          <div className="text-xs text-muted-foreground">ID: {source.id}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{source.type}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          source.status === "active"
                            ? "success"
                            : source.status === "updating"
                              ? "default"
                              : "destructive"
                        }
                      >
                        {source.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatTimestamp(source.lastUpdated)}</TableCell>
                    <TableCell>
                      <div>
                        <div>{source.size}</div>
                        <div className="text-xs text-muted-foreground">{source.documentCount} documents</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {source.agents.map((agent) => (
                          <Badge key={agent} variant="secondary" className="text-xs">
                            {agent}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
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
                            <Edit className="mr-2 h-4 w-4" /> Edit Source
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <RefreshCw className="mr-2 h-4 w-4" /> Update Now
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
          </TabsContent>
          <TabsContent value="documents">
            {/* Document-specific content */}
            <div className="text-center py-8 text-muted-foreground">
              <p>Document sources view will be displayed here</p>
            </div>
          </TabsContent>
          <TabsContent value="web">
            {/* Web sources-specific content */}
            <div className="text-center py-8 text-muted-foreground">
              <p>Web sources view will be displayed here</p>
            </div>
          </TabsContent>
          <TabsContent value="database">
            {/* Database-specific content */}
            <div className="text-center py-8 text-muted-foreground">
              <p>Database sources view will be displayed here</p>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
