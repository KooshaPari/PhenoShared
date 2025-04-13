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
import { MoreHorizontal, Copy, RefreshCw, Trash2, Eye, EyeOff } from "lucide-react"

// Mock API keys data
const apiKeys = [
  {
    id: "key_1",
    name: "Production API Key",
    key: "mcp_prod_a1b2c3d4e5f6g7h8i9j0",
    created: "2023-05-10T10:30:00Z",
    lastUsed: "2023-06-16T15:45:00Z",
    status: "active",
    permissions: ["read", "write"],
    environment: "production",
  },
  {
    id: "key_2",
    name: "Development API Key",
    key: "mcp_dev_z9y8x7w6v5u4t3s2r1q0",
    created: "2023-05-15T14:20:00Z",
    lastUsed: "2023-06-16T14:30:00Z",
    status: "active",
    permissions: ["read", "write"],
    environment: "development",
  },
  {
    id: "key_3",
    name: "Analytics Read-Only",
    key: "mcp_analytics_j1k2l3m4n5o6p7q8r9",
    created: "2023-06-01T09:15:00Z",
    lastUsed: "2023-06-15T11:20:00Z",
    status: "active",
    permissions: ["read"],
    environment: "production",
  },
  {
    id: "key_4",
    name: "Staging API Key",
    key: "mcp_staging_s1t2u3v4w5x6y7z8a9",
    created: "2023-06-05T16:45:00Z",
    lastUsed: "2023-06-14T10:10:00Z",
    status: "active",
    permissions: ["read", "write"],
    environment: "staging",
  },
  {
    id: "key_5",
    name: "Legacy API Key",
    key: "mcp_legacy_b1c2d3e4f5g6h7i8j9",
    created: "2023-01-10T08:30:00Z",
    lastUsed: "2023-05-20T09:45:00Z",
    status: "inactive",
    permissions: ["read", "write"],
    environment: "production",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function ApiKeys() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>API Keys</CardTitle>
        <CardDescription>Manage your API keys and permissions</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Environment</TableHead>
              <TableHead>Last Used</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apiKeys.map((apiKey) => (
              <TableRow key={apiKey.id}>
                <TableCell>
                  <div>
                    <div className="font-medium">{apiKey.name}</div>
                    <div className="text-xs text-muted-foreground truncate max-w-[150px]">
                      {apiKey.key.substring(0, 8)}...
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      apiKey.environment === "production"
                        ? "default"
                        : apiKey.environment === "development"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {apiKey.environment}
                  </Badge>
                </TableCell>
                <TableCell>{formatTimestamp(apiKey.lastUsed)}</TableCell>
                <TableCell>
                  <Badge variant={apiKey.status === "active" ? "success" : "secondary"}>{apiKey.status}</Badge>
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
                        <Eye className="mr-2 h-4 w-4" /> View Key
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Copy className="mr-2 h-4 w-4" /> Copy Key
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <RefreshCw className="mr-2 h-4 w-4" /> Regenerate
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        {apiKey.status === "active" ? (
                          <>
                            <EyeOff className="mr-2 h-4 w-4" /> Deactivate
                          </>
                        ) : (
                          <>
                            <Eye className="mr-2 h-4 w-4" /> Activate
                          </>
                        )}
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
