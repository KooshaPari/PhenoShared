import { Button } from "@/components/ui/button"
import { Bell, Check } from "lucide-react"

export function NotificationsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        <p className="text-muted-foreground">View and manage your notifications</p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline">
          <Check className="mr-2 h-4 w-4" />
          Mark All as Read
        </Button>
        <Button>
          <Bell className="mr-2 h-4 w-4" />
          Notification Settings
        </Button>
      </div>
    </div>
  )
}
