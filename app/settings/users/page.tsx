import { UsersHeader } from "@/components/settings/users/users-header"
import { UsersList } from "@/components/settings/users/users-list"

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <UsersHeader />
      <UsersList />
    </div>
  )
}
