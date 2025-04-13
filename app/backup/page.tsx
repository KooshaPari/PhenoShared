import { BackupHeader } from "@/components/backup/backup-header"
import { BackupHistory } from "@/components/backup/backup-history"
import { BackupSettings } from "@/components/backup/backup-settings"
import { RecoveryOptions } from "@/components/backup/recovery-options"

export default function BackupPage() {
  return (
    <div className="space-y-6">
      <BackupHeader />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <BackupHistory />
        </div>
        <div className="md:col-span-1 space-y-6">
          <BackupSettings />
          <RecoveryOptions />
        </div>
      </div>
    </div>
  )
}
