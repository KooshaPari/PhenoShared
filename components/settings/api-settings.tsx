"use client"

import { CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Copy, Eye, EyeOff, RefreshCw } from "lucide-react"
import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

export function ApiSettings() {
  const [showApiKey, setShowApiKey] = useState(false)

  return (
    <>
      <CardHeader>
        <CardTitle>API Settings</CardTitle>
        <CardDescription>Manage your API keys and access</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-medium">API Access</h3>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="api-access">Enable API access</Label>
              <p className="text-xs text-muted-foreground">Allow external applications to access the API</p>
            </div>
            <Switch id="api-access" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="api-logging">API request logging</Label>
              <p className="text-xs text-muted-foreground">Log all API requests for security and debugging</p>
            </div>
            <Switch id="api-logging" defaultChecked />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="api-key">API Key</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                id="api-key"
                type={showApiKey ? "text" : "password"}
                value="REDACTED"
                readOnly
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3 py-2"
                onClick={() => setShowApiKey(!showApiKey)}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                <span className="sr-only">{showApiKey ? "Hide API key" : "Show API key"}</span>
              </Button>
            </div>
            <Button variant="outline" size="icon">
              <Copy className="h-4 w-4" />
              <span className="sr-only">Copy API key</span>
            </Button>
            <Button variant="outline" size="icon">
              <RefreshCw className="h-4 w-4" />
              <span className="sr-only">Regenerate API key</span>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Your API key grants full access to your account. Keep it secure and never share it publicly.
          </p>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium">API Keys</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Last Used</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Production Key</TableCell>
                <TableCell>2023-06-15</TableCell>
                <TableCell>2 minutes ago</TableCell>
                <TableCell>
                  <Badge>Active</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm">
                    Revoke
                  </Button>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Development Key</TableCell>
                <TableCell>2023-07-22</TableCell>
                <TableCell>3 days ago</TableCell>
                <TableCell>
                  <Badge>Active</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm">
                    Revoke
                  </Button>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Testing Key</TableCell>
                <TableCell>2023-05-10</TableCell>
                <TableCell>1 month ago</TableCell>
                <TableCell>
                  <Badge variant="secondary">Inactive</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm">
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          <Button>Generate New API Key</Button>
        </div>

        <div className="space-y-2">
          <Label htmlFor="webhook-url">Webhook URL</Label>
          <Input id="webhook-url" placeholder="https://your-domain.com/webhook" />
          <p className="text-xs text-muted-foreground">
            Receive real-time notifications via webhook when events occur in your account.
          </p>
        </div>
      </CardContent>
      <CardFooter className="justify-end space-x-2">
        <Button variant="outline">Cancel</Button>
        <Button>Save Changes</Button>
      </CardFooter>
    </>
  )
}
