import { CollaborationHeader } from "@/components/collaboration/collaboration-header"
import { TeamMembers } from "@/components/collaboration/team-members"
import { SharedResources } from "@/components/collaboration/shared-resources"
import { CollaborationActivity } from "@/components/collaboration/collaboration-activity"

export default function CollaborationPage() {
  return (
    <div className="space-y-6">
      <CollaborationHeader />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <TeamMembers />
        </div>
        <div className="md:col-span-2 space-y-6">
          <SharedResources />
          <CollaborationActivity />
        </div>
      </div>
    </div>
  )
}
