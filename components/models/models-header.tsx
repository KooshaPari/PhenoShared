import { Button } from "@/components/ui/button"
import { PlusCircle } from "lucide-react"

export function ModelsHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Model Management</h1>
        <p className="text-muted-foreground">Manage AI models used by your agents</p>
      </div>
      <Button>
        <PlusCircle className="mr-2 h-4 w-4" />
        Add New Model
      </Button>
    </div>
  )
}
