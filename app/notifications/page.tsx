import { NotificationsHeader } from "@/components/notifications/notifications-header"
import { NotificationsList } from "@/components/notifications/notifications-list"
import { NotificationsSettings } from "@/components/notifications/notifications-settings"

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <NotificationsHeader />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <NotificationsList />
        </div>
        <div>
          <NotificationsSettings />
        </div>
      </div>
    </div>
  )
}
