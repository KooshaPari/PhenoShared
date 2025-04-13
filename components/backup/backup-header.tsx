import { Button } from "@/components/ui/button"
import { Database } from "lucide-react"

export function BackupHeader() {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Backup & Recovery</h1>
        <p className="text-muted-foreground">Manage backups and restore agent configurations</p>
      </div>
      <Button>
        <Database className="mr-2 h-4 w-4" />
        Create Manual Backup
      </Button>
    </div>
  )
}
