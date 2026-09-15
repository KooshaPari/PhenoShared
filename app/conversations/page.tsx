import { ConversationsHeader } from "@/components/conversations/conversations-header"
import { ConversationsList } from "@/components/conversations/conversations-list"
import { ConversationsFilters } from "@/components/conversations/conversations-filters"

export default function ConversationsPage() {
  return (
    <div className="space-y-6">
      <ConversationsHeader />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <ConversationsFilters />
        </div>
        <div className="md:col-span-3">
          <ConversationsList />
        </div>
      </div>
    </div>
  )
}
