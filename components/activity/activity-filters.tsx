import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"

export function ActivityFilters() {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Filters</CardTitle>
        <CardDescription>Filter activity by type and agent</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium mb-3">Activity Type</h3>
            <RadioGroup defaultValue="all" className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="all" id="all" />
                <Label htmlFor="all">All Activities</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="task" id="task" />
                <Label htmlFor="task">Task Completion</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="error" id="error" />
                <Label htmlFor="error">Errors & Warnings</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="system" id="system" />
                <Label htmlFor="system">System Events</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="user" id="user" />
                <Label htmlFor="user">User Interactions</Label>
              </div>
            </RadioGroup>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Agents</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox id="all-agents" />
                <Label htmlFor="all-agents">All Agents</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="research" />
                <Label htmlFor="research">Research Agent</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="code" />
                <Label htmlFor="code">Code Generator</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="qa" />
                <Label htmlFor="qa">QA Tester</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="deployment" />
                <Label htmlFor="deployment">Deployment Agent</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="content" />
                <Label htmlFor="content">Content Writer</Label>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Status</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox id="success" />
                <Label htmlFor="success">Success</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="warning" />
                <Label htmlFor="warning">Warning</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="error-status" />
                <Label htmlFor="error-status">Error</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="info" />
                <Label htmlFor="info">Info</Label>
              </div>
            </div>
          </div>
        </div>

        <Button className="w-full">Apply Filters</Button>
      </CardContent>
    </Card>
  )
}
