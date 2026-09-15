import { Button } from "@/components/ui/button"
import { PlusCircle } from "lucide-react"

export function ApiHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">API Management</h1>
        <p className="text-muted-foreground">Manage API keys, endpoints, and monitor usage</p>
      </div>
      <Button>
        <PlusCircle className="mr-2 h-4 w-4" />
        Generate New API Key
      </Button>
    </div>
  )
}
