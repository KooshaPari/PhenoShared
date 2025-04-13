"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { X } from "lucide-react"

interface AgentConfigurationProps {
  agent: any
}

export function AgentConfiguration({ agent }: AgentConfigurationProps) {
  const [capabilities, setCapabilities] = useState<string[]>(agent.capabilities || [])
  const [newCapability, setNewCapability] = useState("")

  const addCapability = () => {
    if (newCapability && !capabilities.includes(newCapability)) {
      setCapabilities([...capabilities, newCapability])
      setNewCapability("")
    }
  }

  const removeCapability = (capability: string) => {
    setCapabilities(capabilities.filter((c) => c !== capability))
  }

  return (
    <Tabs defaultValue="general" className="space-y-4">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="model">Model & Parameters</TabsTrigger>
        <TabsTrigger value="capabilities">Capabilities</TabsTrigger>
        <TabsTrigger value="advanced">Advanced</TabsTrigger>
      </TabsList>

      <TabsContent value="general">
        <Card>
          <CardHeader>
            <CardTitle>General Settings</CardTitle>
            <CardDescription>Basic agent configuration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Agent Name</Label>
              <Input id="name" defaultValue={agent.name} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" defaultValue={agent.description} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="type">Agent Type</Label>
              <Select defaultValue={agent.type}>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Data Analysis">Data Analysis</SelectItem>
                  <SelectItem value="Development">Development</SelectItem>
                  <SelectItem value="Quality Assurance">Quality Assurance</SelectItem>
                  <SelectItem value="Content Creation">Content Creation</SelectItem>
                  <SelectItem value="DevOps">DevOps</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner">Owner</Label>
              <Input id="owner" defaultValue={agent.owner} />
            </div>
            <div className="flex items-center justify-between space-y-0">
              <div className="space-y-0.5">
                <Label htmlFor="active">Active Status</Label>
                <p className="text-xs text-muted-foreground">Enable or disable this agent</p>
              </div>
              <Switch id="active" defaultChecked={agent.status === "online"} />
            </div>
          </CardContent>
          <CardFooter className="justify-end space-x-2">
            <Button variant="outline">Cancel</Button>
            <Button>Save Changes</Button>
          </CardFooter>
        </Card>
      </TabsContent>

      <TabsContent value="model">
        <Card>
          <CardHeader>
            <CardTitle>Model Configuration</CardTitle>
            <CardDescription>AI model settings and parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="model">AI Model</Label>
              <Select defaultValue={agent.model}>
                <SelectTrigger id="model">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GPT-4o">GPT-4o</SelectItem>
                  <SelectItem value="Claude 3 Opus">Claude 3 Opus</SelectItem>
                  <SelectItem value="Claude 3 Sonnet">Claude 3 Sonnet</SelectItem>
                  <SelectItem value="Claude 3 Haiku">Claude 3 Haiku</SelectItem>
                  <SelectItem value="Llama 3 70B">Llama 3 70B</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label htmlFor="temperature">Temperature</Label>
                  <span className="text-sm">0.7</span>
                </div>
                <Slider defaultValue={[0.7]} max={1} step={0.1} className="w-full" />
                <p className="text-xs text-muted-foreground mt-1">
                  Controls randomness: Lower values are more deterministic, higher values more creative
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label htmlFor="max-tokens">Max Tokens</Label>
                  <span className="text-sm">2048</span>
                </div>
                <Slider defaultValue={[2048]} min={256} max={8192} step={256} className="w-full" />
                <p className="text-xs text-muted-foreground mt-1">
                  Maximum number of tokens to generate in the response
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label htmlFor="top-p">Top P</Label>
                  <span className="text-sm">0.9</span>
                </div>
                <Slider defaultValue={[0.9]} max={1} step={0.1} className="w-full" />
                <p className="text-xs text-muted-foreground mt-1">Controls diversity via nucleus sampling</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="system-prompt">System Prompt</Label>
              <Textarea
                id="system-prompt"
                className="min-h-[100px]"
                defaultValue="You are a specialized agent for data analysis. Your goal is to analyze data accurately and provide insightful reports."
              />
              <p className="text-xs text-muted-foreground">
                Instructions that define the agent's behavior and capabilities
              </p>
            </div>
          </CardContent>
          <CardFooter className="justify-end space-x-2">
            <Button variant="outline">Reset to Defaults</Button>
            <Button>Save Changes</Button>
          </CardFooter>
        </Card>
      </TabsContent>

      <TabsContent value="capabilities">
        <Card>
          <CardHeader>
            <CardTitle>Agent Capabilities</CardTitle>
            <CardDescription>Define what this agent can do</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-capability">Add Capability</Label>
              <div className="flex gap-2">
                <Input
                  id="new-capability"
                  placeholder="Enter new capability"
                  value={newCapability}
                  onChange={(e) => setNewCapability(e.target.value)}
                />
                <Button onClick={addCapability}>Add</Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Current Capabilities</Label>
              <div className="flex flex-wrap gap-2 p-4 border rounded-md min-h-[100px]">
                {capabilities.map((capability) => (
                  <Badge key={capability} variant="secondary" className="px-3 py-1">
                    {capability}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-4 w-4 ml-2 p-0"
                      onClick={() => removeCapability(capability)}
                    >
                      <X className="h-3 w-3" />
                      <span className="sr-only">Remove</span>
                    </Button>
                  </Badge>
                ))}
                {capabilities.length === 0 && <p className="text-sm text-muted-foreground">No capabilities defined</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Predefined Capability Sets</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <Button variant="outline" className="justify-start">
                  Data Analysis Set
                </Button>
                <Button variant="outline" className="justify-start">
                  Code Generation Set
                </Button>
                <Button variant="outline" className="justify-start">
                  Content Creation Set
                </Button>
                <Button variant="outline" className="justify-start">
                  Research Set
                </Button>
              </div>
            </div>
          </CardContent>
          <CardFooter className="justify-end space-x-2">
            <Button variant="outline">Cancel</Button>
            <Button>Save Changes</Button>
          </CardFooter>
        </Card>
      </TabsContent>

      <TabsContent value="advanced">
        <Card>
          <CardHeader>
            <CardTitle>Advanced Settings</CardTitle>
            <CardDescription>Advanced configuration options</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="memory">Memory Configuration</Label>
              <Select defaultValue="persistent">
                <SelectTrigger id="memory">
                  <SelectValue placeholder="Select memory type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Memory</SelectItem>
                  <SelectItem value="session">Session Memory</SelectItem>
                  <SelectItem value="persistent">Persistent Memory</SelectItem>
                  <SelectItem value="vectordb">Vector Database</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rate-limit">Rate Limiting (requests per minute)</Label>
              <Input id="rate-limit" type="number" defaultValue="60" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="timeout">Request Timeout (seconds)</Label>
              <Input id="timeout" type="number" defaultValue="30" />
            </div>

            <div className="flex items-center justify-between space-y-0">
              <div className="space-y-0.5">
                <Label htmlFor="logging">Detailed Logging</Label>
                <p className="text-xs text-muted-foreground">Enable detailed activity logging</p>
              </div>
              <Switch id="logging" defaultChecked />
            </div>

            <div className="flex items-center justify-between space-y-0">
              <div className="space-y-0.5">
                <Label htmlFor="auto-restart">Auto Restart</Label>
                <p className="text-xs text-muted-foreground">Automatically restart agent on failure</p>
              </div>
              <Switch id="auto-restart" defaultChecked />
            </div>

            <div className="flex items-center justify-between space-y-0">
              <div className="space-y-0.5">
                <Label htmlFor="human-review">Human Review</Label>
                <p className="text-xs text-muted-foreground">Require human review for critical actions</p>
              </div>
              <Switch id="human-review" defaultChecked />
            </div>
          </CardContent>
          <CardFooter className="justify-end space-x-2">
            <Button variant="outline">Cancel</Button>
            <Button>Save Changes</Button>
          </CardFooter>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
