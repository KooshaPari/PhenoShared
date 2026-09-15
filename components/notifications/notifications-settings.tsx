import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"

export function NotificationsSettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notification Settings</CardTitle>
        <CardDescription>Configure how you receive notifications</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-medium">Notification Types</h3>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="system-alerts">System Alerts</Label>
              <p className="text-xs text-muted-foreground">Critical system notifications</p>
            </div>
            <Switch id="system-alerts" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="workflow-updates">Workflow Updates</Label>
              <p className="text-xs text-muted-foreground">Status changes in workflows</p>
            </div>
            <Switch id="workflow-updates" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="agent-status">Agent Status Changes</Label>
              <p className="text-xs text-muted-foreground">When agents go online/offline</p>
            </div>
            <Switch id="agent-status" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="user-actions">User Actions</Label>
              <p className="text-xs text-muted-foreground">Actions performed by other users</p>
            </div>
            <Switch id="user-actions" />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="training-updates">Training Updates</Label>
              <p className="text-xs text-muted-foreground">Agent training job status</p>
            </div>
            <Switch id="training-updates" defaultChecked />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="notification-frequency">Notification Frequency</Label>
          <Select defaultValue="realtime">
            <SelectTrigger id="notification-frequency">
              <SelectValue placeholder="Select frequency" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="realtime">Real-time</SelectItem>
              <SelectItem value="hourly">Hourly digest</SelectItem>
              <SelectItem value="daily">Daily digest</SelectItem>
              <SelectItem value="weekly">Weekly digest</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="notification-channel">Primary Notification Channel</Label>
          <Select defaultValue="in-app">
            <SelectTrigger id="notification-channel">
              <SelectValue placeholder="Select channel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="in-app">In-app only</SelectItem>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="slack">Slack</SelectItem>
              <SelectItem value="all">All channels</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button className="w-full">Save Preferences</Button>
      </CardContent>
    </Card>
  )
}
