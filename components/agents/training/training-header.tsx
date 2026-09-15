import { Button } from "@/components/ui/button"
import { PlusCircle } from "lucide-react"

export function TrainingHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Agent Training</h1>
        <p className="text-muted-foreground">Train and fine-tune your AI agents</p>
      </div>
      <Button>
        <PlusCircle className="mr-2 h-4 w-4" />
        New Training Job
      </Button>
    </div>
  )
}
