import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MoreHorizontal, Plus } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type EscalationPolicy = {
  id: string
  name: string
  trigger: string
  escalateTo: string
  priority: "high" | "medium" | "low"
  status: "active" | "inactive"
}

const policies: EscalationPolicy[] = [
  {
    id: "1",
    name: "Critical Decision",
    trigger: "Low confidence (<70%)",
    escalateTo: "Human Supervisor",
    priority: "high",
    status: "active",
  },
  {
    id: "2",
    name: "Financial Approval",
    trigger: "Transaction > $1000",
    escalateTo: "AI CFO → Human CFO",
    priority: "high",
    status: "active",
  },
  {
    id: "3",
    name: "Security Alert",
    trigger: "Potential security breach",
    escalateTo: "Security Team",
    priority: "high",
    status: "active",
  },
  {
    id: "4",
    name: "Content Moderation",
    trigger: "Flagged content",
    escalateTo: "Moderation Team",
    priority: "medium",
    status: "active",
  },
  {
    id: "5",
    name: "Customer Complaint",
    trigger: "Negative sentiment",
    escalateTo: "Support Lead",
    priority: "medium",
    status: "active",
  },
  {
    id: "6",
    name: "Code Review",
    trigger: "Complex changes",
    escalateTo: "Lead Developer",
    priority: "low",
    status: "inactive",
  },
]

export function EscalationPolicies() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Escalation Policies</CardTitle>
            <CardDescription>When and how to escalate to humans</CardDescription>
          </div>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Policy
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {policies.map((policy) => (
            <div key={policy.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div>
                <div className="flex items-center gap-2">
                  <div className="font-medium">{policy.name}</div>
                  <Badge
                    variant={
                      policy.priority === "high" ? "destructive" : policy.priority === "medium" ? "warning" : "default"
                    }
                  >
                    {policy.priority}
                  </Badge>
                  {policy.status === "inactive" && <Badge variant="secondary">Inactive</Badge>}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Trigger: {policy.trigger} → Escalate to: {policy.escalateTo}
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">Actions</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuItem>Edit Policy</DropdownMenuItem>
                  <DropdownMenuItem>View History</DropdownMenuItem>
                  <DropdownMenuItem>
                    {policy.status === "active" ? "Deactivate Policy" : "Activate Policy"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>Delete Policy</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
