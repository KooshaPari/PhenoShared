"use client"

import { CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useTheme } from "next-themes"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function AppearanceSettings() {
  const { setTheme, theme } = useTheme()

  return (
    <>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Customize the look and feel of the application</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-medium">Theme</h3>
          <RadioGroup
            defaultValue={theme}
            onValueChange={(value) => setTheme(value)}
            className="grid grid-cols-3 gap-4"
          >
            <div>
              <RadioGroupItem value="light" id="light" className="sr-only peer" />
              <Label
                htmlFor="light"
                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
              >
                <div className="mb-2 rounded-md bg-white p-2 shadow-sm">
                  <div className="space-y-2">
                    <div className="h-2 w-[80px] rounded-lg bg-[#eaeaea]" />
                    <div className="h-2 w-[100px] rounded-lg bg-[#eaeaea]" />
                  </div>
                </div>
                <span className="block w-full text-center">Light</span>
              </Label>
            </div>
            <div>
              <RadioGroupItem value="dark" id="dark" className="sr-only peer" />
              <Label
                htmlFor="dark"
                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
              >
                <div className="mb-2 rounded-md bg-slate-950 p-2 shadow-sm">
                  <div className="space-y-2">
                    <div className="h-2 w-[80px] rounded-lg bg-slate-800" />
                    <div className="h-2 w-[100px] rounded-lg bg-slate-800" />
                  </div>
                </div>
                <span className="block w-full text-center">Dark</span>
              </Label>
            </div>
            <div>
              <RadioGroupItem value="system" id="system" className="sr-only peer" />
              <Label
                htmlFor="system"
                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
              >
                <div className="mb-2 rounded-md bg-gradient-to-r from-white to-slate-950 p-2 shadow-sm">
                  <div className="space-y-2">
                    <div className="h-2 w-[80px] rounded-lg bg-gradient-to-r from-[#eaeaea] to-slate-800" />
                    <div className="h-2 w-[100px] rounded-lg bg-gradient-to-r from-[#eaeaea] to-slate-800" />
                  </div>
                </div>
                <span className="block w-full text-center">System</span>
              </Label>
            </div>
          </RadioGroup>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium">Font Size</h3>
          <Select defaultValue="medium">
            <SelectTrigger>
              <SelectValue placeholder="Select font size" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="small">Small</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="large">Large</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium">Interface Density</h3>
          <Select defaultValue="comfortable">
            <SelectTrigger>
              <SelectValue placeholder="Select interface density" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="compact">Compact</SelectItem>
              <SelectItem value="comfortable">Comfortable</SelectItem>
              <SelectItem value="spacious">Spacious</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium">Interface Options</h3>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="animations">Interface animations</Label>
              <p className="text-xs text-muted-foreground">Enable animations for a more dynamic experience</p>
            </div>
            <Switch id="animations" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="sidebar">Collapsible sidebar</Label>
              <p className="text-xs text-muted-foreground">Allow the sidebar to be collapsed</p>
            </div>
            <Switch id="sidebar" defaultChecked />
          </div>

          <div className="flex items-center justify-between space-y-0">
            <div className="space-y-0.5">
              <Label htmlFor="tooltips">Show tooltips</Label>
              <p className="text-xs text-muted-foreground">Display helpful tooltips throughout the interface</p>
            </div>
            <Switch id="tooltips" defaultChecked />
          </div>
        </div>
      </CardContent>
      <CardFooter className="justify-end space-x-2">
        <Button variant="outline">Reset to Defaults</Button>
        <Button>Save Changes</Button>
      </CardFooter>
    </>
  )
}
