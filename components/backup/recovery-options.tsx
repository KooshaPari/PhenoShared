import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { AlertTriangle, Upload } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export function RecoveryOptions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recovery Options</CardTitle>
        <CardDescription>Restore from backup or upload a backup file</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <Label>Recovery Mode</Label>
          <RadioGroup defaultValue="full">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="full" id="full" />
              <Label htmlFor="full">Full System Recovery</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="agents" id="agents" />
              <Label htmlFor="agents">Agents Only</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="workflows" id="workflows" />
              <Label htmlFor="workflows">Workflows Only</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="knowledge" id="knowledge" />
              <Label htmlFor="knowledge">Knowledge Base Only</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="settings" id="settings" />
              <Label htmlFor="settings">Settings Only</Label>
            </div>
          </RadioGroup>
        </div>

        <Separator />

        <div className="space-y-4">
          <Button className="w-full" variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Upload Backup File
          </Button>

          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Warning</AlertTitle>
            <AlertDescription>
              Recovery will overwrite existing data. Make sure to create a backup before proceeding.
            </AlertDescription>
          </Alert>
        </div>
      </CardContent>
    </Card>
  )
}
