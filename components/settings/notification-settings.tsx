import { CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function NotificationSettings() {
  return (
    <>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>Configure how you receive notifications</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-medium">Email Notifications</h3>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="email-system">System alerts</Label>
              <p className="text-xs text-muted-foreground">Receive emails for critical system alerts</p>
            </div>
            <Switch id="email-system" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="email-workflow">Workflow completions</Label>
              <p className="text-xs text-muted-foreground">Receive emails when workflows are completed</p>
            </div>
            <Switch id="email-workflow" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="email-agent">Agent status changes</Label>
              <p className="text-xs text-muted-foreground">Receive emails when agent status changes</p>
            </div>
            <Switch id="email-agent" />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium">In-App Notifications</h3>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="app-system">System alerts</Label>
              <p className="text-xs text-muted-foreground">Receive in-app notifications for system alerts</p>
            </div>
            <Switch id="app-system" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="app-workflow">Workflow updates</Label>
              <p className="text-xs text-muted-foreground">Receive in-app notifications for workflow updates</p>
            </div>
            <Switch id="app-workflow" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="app-agent">Agent activities</Label>
              <p className="text-xs text-muted-foreground">Receive in-app notifications for agent activities</p>
            </div>
            <Switch id="app-agent" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="app-user">User actions</Label>
              <p className="text-xs text-muted-foreground">Receive in-app notifications for user actions</p>
            </div>
            <Switch id="app-user" />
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
      </CardContent>
      <CardFooter className="justify-end space-x-2">
        <Button variant="outline">Cancel</Button>
        <Button>Save Changes</Button>
      </CardFooter>
    </>
  )
}
