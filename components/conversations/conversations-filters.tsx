import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { Slider } from "@/components/ui/slider"

export function ConversationsFilters() {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Filters</CardTitle>
        <CardDescription>Filter conversation history</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input type="search" placeholder="Search conversations..." className="pl-8" />
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium mb-3">Agents</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox id="all-agents" />
                <Label htmlFor="all-agents">All Agents</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="research-agent" />
                <Label htmlFor="research-agent">Research Agent</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="support-agent" />
                <Label htmlFor="support-agent">Support Agent</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="sales-agent" />
                <Label htmlFor="sales-agent">Sales Agent</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="dev-agent" />
                <Label htmlFor="dev-agent">Development Agent</Label>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Sentiment</h3>
            <RadioGroup defaultValue="all" className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="all" id="all-sentiment" />
                <Label htmlFor="all-sentiment">All</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="positive" id="positive" />
                <Label htmlFor="positive">Positive</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="neutral" id="neutral" />
                <Label htmlFor="neutral">Neutral</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="negative" id="negative" />
                <Label htmlFor="negative">Negative</Label>
              </div>
            </RadioGroup>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Duration</h3>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Conversation Length</Label>
                  <span className="text-sm">5-30 messages</span>
                </div>
                <Slider defaultValue={[5, 30]} min={1} max={50} step={1} className="w-full" />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3">Status</h3>
            <RadioGroup defaultValue="all" className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="all" id="all-status" />
                <Label htmlFor="all-status">All Status</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="completed" id="completed-status" />
                <Label htmlFor="completed-status">Completed</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="in-progress" id="in-progress" />
                <Label htmlFor="in-progress">In Progress</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="escalated" id="escalated" />
                <Label htmlFor="escalated">Escalated</Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        <Button className="w-full">Apply Filters</Button>
      </CardContent>
    </Card>
  )
}
