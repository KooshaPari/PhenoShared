import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"

export function WorkflowLogsFilters() {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Filters</CardTitle>
        <CardDescription>Filter workflow execution logs</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input type="search" placeholder="Search logs..." className="pl-8" />
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium mb-3">Status</h3>
            <RadioGroup defaultValue="all" className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="all" id="all" />
                <Label htmlFor="all">All Statuses</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="completed" id="completed" />
                <Label htmlFor="completed">Completed</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="running" id="running" />
                <Label htmlFor="running">Running</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="failed" id="failed" />
                <Label htmlFor="failed">Failed</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="cancelled" id="cancelled" />
                <Label htmlFor="cancelled">Cancelled</Label>
              </div>
            </RadioGroup>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Workflows</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox id="all-workflows" />
                <Label htmlFor="all-workflows">All Workflows</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="data-analysis" />
                <Label htmlFor="data-analysis">Data Analysis Pipeline</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="code-review" />
                <Label htmlFor="code-review">Code Review Process</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="content-gen" />
                <Label htmlFor="content-gen">Content Generation</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="deployment" />
                <Label htmlFor="deployment">Deployment Pipeline</Label>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Duration</h3>
            <RadioGroup defaultValue="any" className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="any" id="any-duration" />
                <Label htmlFor="any-duration">Any Duration</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="under-1m" id="under-1m" />
                <Label htmlFor="under-1m">Under 1 minute</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="1m-10m" id="1m-10m" />
                <Label htmlFor="1m-10m">1-10 minutes</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="10m-1h" id="10m-1h" />
                <Label htmlFor="10m-1h">10 minutes - 1 hour</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="over-1h" id="over-1h" />
                <Label htmlFor="over-1h">Over 1 hour</Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        <Button className="w-full">Apply Filters</Button>
      </CardContent>
    </Card>
  )
}
