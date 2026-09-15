import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Edit, Trash2, BarChart3, Settings, Zap, Clock, DollarSign } from "lucide-react"

// Mock models data
const models = [
  {
    id: "model_1",
    name: "GPT-4o",
    provider: "OpenAI",
    type: "Large Language Model",
    version: "1.0",
    status: "active",
    usage: {
      agents: 8,
      inferences: 450000,
      tokens: "2.3B",
      cost: "$1,250",
    },
    performance: {
      latency: "1.2s",
      throughput: "45 req/s",
      errorRate: "0.2%",
    },
    lastUpdated: "2023-06-10T14:30:00Z",
  },
  {
    id: "model_2",
    name: "Claude 3 Opus",
    provider: "Anthropic",
    type: "Large Language Model",
    version: "1.0",
    status: "active",
    usage: {
      agents: 5,
      inferences: 320000,
      tokens: "1.8B",
      cost: "$980",
    },
    performance: {
      latency: "1.5s",
      throughput: "35 req/s",
      errorRate: "0.3%",
    },
    lastUpdated: "2023-06-12T10:15:00Z",
  },
  {
    id: "model_3",
    name: "Llama 3 70B",
    provider: "Meta",
    type: "Large Language Model",
    version: "1.0",
    status: "active",
    usage: {
      agents: 4,
      inferences: 280000,
      tokens: "1.5B",
      cost: "$450",
    },
    performance: {
      latency: "1.8s",
      throughput: "30 req/s",
      errorRate: "0.4%",
    },
    lastUpdated: "2023-06-08T09:45:00Z",
  },
  {
    id: "model_4",
    name: "DALL-E 3",
    provider: "OpenAI",
    type: "Image Generation",
    version: "1.0",
    status: "active",
    usage: {
      agents: 2,
      inferences: 15000,
      tokens: "N/A",
      cost: "$320",
    },
    performance: {
      latency: "3.2s",
      throughput: "10 req/s",
      errorRate: "0.5%",
    },
    lastUpdated: "2023-06-05T16:20:00Z",
  },
  {
    id: "model_5",
    name: "Whisper",
    provider: "OpenAI",
    type: "Speech-to-Text",
    version: "1.0",
    status: "active",
    usage: {
      agents: 3,
      inferences: 25000,
      tokens: "N/A",
      cost: "$180",
    },
    performance: {
      latency: "0.8s",
      throughput: "50 req/s",
      errorRate: "0.3%",
    },
    lastUpdated: "2023-06-07T11:30:00Z",
  },
  {
    id: "model_6",
    name: "GPT-3.5 Turbo",
    provider: "OpenAI",
    type: "Large Language Model",
    version: "1.0",
    status: "maintenance",
    usage: {
      agents: 2,
      inferences: 120000,
      tokens: "0.8B",
      cost: "$65",
    },
    performance: {
      latency: "0.6s",
      throughput: "60 req/s",
      errorRate: "0.2%",
    },
    lastUpdated: "2023-06-01T08:45:00Z",
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function ModelsList() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>AI Models</CardTitle>
        <CardDescription>Manage and monitor your AI models</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="all">
          <TabsList className="grid grid-cols-4 mb-4">
            <TabsTrigger value="all">All Models</TabsTrigger>
            <TabsTrigger value="llm">Language Models</TabsTrigger>
            <TabsTrigger value="vision">Vision Models</TabsTrigger>
            <TabsTrigger value="audio">Audio Models</TabsTrigger>
          </TabsList>
          <TabsContent value="all" className="space-y-4">
            {models.map((model) => (
              <div key={model.id} className="border rounded-lg p-4">
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">{model.name}</h3>
                      <Badge variant={model.status === "active" ? "success" : "secondary"}>{model.status}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Provider: {model.provider} • Type: {model.type} • Version: {model.version}
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <Zap className="h-3 w-3 text-muted-foreground" />
                        <span>{model.usage.inferences.toLocaleString()} inferences</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span>{model.performance.latency} latency</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-3 w-3 text-muted-foreground" />
                        <span>{model.usage.cost} monthly</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Used by {model.usage.agents} agents</span>
                      <Progress value={(model.usage.agents / 10) * 100} className="h-1 w-20" />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 md:text-right">
                    <div className="text-xs text-muted-foreground">
                      Last updated: {formatTimestamp(model.lastUpdated)}
                    </div>
                    <div className="flex gap-2 md:justify-end">
                      <Button variant="outline" size="sm">
                        <Settings className="mr-2 h-4 w-4" />
                        Configure
                      </Button>
                      <Button variant="outline" size="sm">
                        <BarChart3 className="mr-2 h-4 w-4" />
                        Analytics
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuItem>
                            <Edit className="mr-2 h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Settings className="mr-2 h-4 w-4" /> Advanced Settings
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" /> Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </TabsContent>
          <TabsContent value="llm" className="space-y-4">
            {models
              .filter((model) => model.type === "Large Language Model")
              .map((model) => (
                <div key={model.id} className="border rounded-lg p-4">
                  {/* Same content as above, filtered for LLMs */}
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{model.name}</h3>
                        <Badge variant={model.status === "active" ? "success" : "secondary"}>{model.status}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Provider: {model.provider} • Type: {model.type} • Version: {model.version}
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <Zap className="h-3 w-3 text-muted-foreground" />
                          <span>{model.usage.inferences.toLocaleString()} inferences</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span>{model.performance.latency} latency</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3 text-muted-foreground" />
                          <span>{model.usage.cost} monthly</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Used by {model.usage.agents} agents</span>
                        <Progress value={(model.usage.agents / 10) * 100} className="h-1 w-20" />
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 md:text-right">
                      <div className="text-xs text-muted-foreground">
                        Last updated: {formatTimestamp(model.lastUpdated)}
                      </div>
                      <div className="flex gap-2 md:justify-end">
                        <Button variant="outline" size="sm">
                          <Settings className="mr-2 h-4 w-4" />
                          Configure
                        </Button>
                        <Button variant="outline" size="sm">
                          <BarChart3 className="mr-2 h-4 w-4" />
                          Analytics
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Settings className="mr-2 h-4 w-4" /> Advanced Settings
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </TabsContent>
          <TabsContent value="vision" className="space-y-4">
            {models
              .filter((model) => model.type === "Image Generation")
              .map((model) => (
                <div key={model.id} className="border rounded-lg p-4">
                  {/* Same content as above, filtered for vision models */}
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{model.name}</h3>
                        <Badge variant={model.status === "active" ? "success" : "secondary"}>{model.status}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Provider: {model.provider} • Type: {model.type} • Version: {model.version}
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <Zap className="h-3 w-3 text-muted-foreground" />
                          <span>{model.usage.inferences.toLocaleString()} inferences</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span>{model.performance.latency} latency</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3 text-muted-foreground" />
                          <span>{model.usage.cost} monthly</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Used by {model.usage.agents} agents</span>
                        <Progress value={(model.usage.agents / 10) * 100} className="h-1 w-20" />
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 md:text-right">
                      <div className="text-xs text-muted-foreground">
                        Last updated: {formatTimestamp(model.lastUpdated)}
                      </div>
                      <div className="flex gap-2 md:justify-end">
                        <Button variant="outline" size="sm">
                          <Settings className="mr-2 h-4 w-4" />
                          Configure
                        </Button>
                        <Button variant="outline" size="sm">
                          <BarChart3 className="mr-2 h-4 w-4" />
                          Analytics
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Settings className="mr-2 h-4 w-4" /> Advanced Settings
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </TabsContent>
          <TabsContent value="audio" className="space-y-4">
            {models
              .filter((model) => model.type === "Speech-to-Text")
              .map((model) => (
                <div key={model.id} className="border rounded-lg p-4">
                  {/* Same content as above, filtered for audio models */}
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{model.name}</h3>
                        <Badge variant={model.status === "active" ? "success" : "secondary"}>{model.status}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Provider: {model.provider} • Type: {model.type} • Version: {model.version}
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <Zap className="h-3 w-3 text-muted-foreground" />
                          <span>{model.usage.inferences.toLocaleString()} inferences</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span>{model.performance.latency} latency</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3 text-muted-foreground" />
                          <span>{model.usage.cost} monthly</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Used by {model.usage.agents} agents</span>
                        <Progress value={(model.usage.agents / 10) * 100} className="h-1 w-20" />
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 md:text-right">
                      <div className="text-xs text-muted-foreground">
                        Last updated: {formatTimestamp(model.lastUpdated)}
                      </div>
                      <div className="flex gap-2 md:justify-end">
                        <Button variant="outline" size="sm">
                          <Settings className="mr-2 h-4 w-4" />
                          Configure
                        </Button>
                        <Button variant="outline" size="sm">
                          <BarChart3 className="mr-2 h-4 w-4" />
                          Analytics
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Settings className="mr-2 h-4 w-4" /> Advanced Settings
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
