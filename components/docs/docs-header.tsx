import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"

export function DocsHeader() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Documentation</h1>
        <p className="text-muted-foreground">Learn how to use the MCP Agent Orchestration Dashboard</p>
      </div>

      <div className="relative max-w-md mx-auto">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input type="search" placeholder="Search documentation..." className="w-full pl-8" />
      </div>
    </div>
  )
}
