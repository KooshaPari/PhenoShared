import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PlusCircle, Search, SlidersHorizontal, Pencil } from "lucide-react"
import Link from "next/link"

export function WorkflowsHeader() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workflows</h1>
          <p className="text-muted-foreground">Design and monitor agent workflows</p>
        </div>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/workflows/designer">
              <Pencil className="mr-2 h-4 w-4" />
              Workflow Designer
            </Link>
          </Button>
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            New Workflow
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input type="search" placeholder="Search workflows..." className="w-full pl-8" />
        </div>
        <Button variant="outline" className="sm:w-auto">
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          Filters
        </Button>
      </div>
    </div>
  )
}
