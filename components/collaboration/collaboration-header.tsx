import { Button } from "@/components/ui/button"
import { UserPlus } from "lucide-react"

export function CollaborationHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team Collaboration</h1>
        <p className="text-muted-foreground">Collaborate with your team on agents and workflows</p>
      </div>
      <Button>
        <UserPlus className="mr-2 h-4 w-4" />
        Invite Team Member
      </Button>
    </div>
  )
}
