import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowRight, Bot, Workflow, Layers } from "lucide-react"

export function DocsFeatured() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-medium">Featured Guides</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="bg-primary/10 p-2 rounded-md w-fit mb-2">
              <Bot className="h-5 w-5 text-primary" />
            </div>
            <CardTitle>Getting Started</CardTitle>
            <CardDescription>Learn the basics of the dashboard</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">A comprehensive guide to get you up and running with the MCP dashboard.</p>
          </CardContent>
          <CardFooter>
            <Button variant="ghost" className="p-0 h-auto">
              Read Guide <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <div className="bg-green-500/10 p-2 rounded-md w-fit mb-2">
              <Bot className="h-5 w-5 text-green-500" />
            </div>
            <CardTitle>Creating Agents</CardTitle>
            <CardDescription>Build your first AI agent</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">Learn how to create, configure, and deploy AI agents for various tasks.</p>
          </CardContent>
          <CardFooter>
            <Button variant="ghost" className="p-0 h-auto">
              Read Guide <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <div className="bg-blue-500/10 p-2 rounded-md w-fit mb-2">
              <Workflow className="h-5 w-5 text-blue-500" />
            </div>
            <CardTitle>Workflow Design</CardTitle>
            <CardDescription>Create agent workflows</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">Design complex workflows to orchestrate multiple agents working together.</p>
          </CardContent>
          <CardFooter>
            <Button variant="ghost" className="p-0 h-auto">
              Read Guide <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <div className="bg-purple-500/10 p-2 rounded-md w-fit mb-2">
              <Layers className="h-5 w-5 text-purple-500" />
            </div>
            <CardTitle>MCP Integration</CardTitle>
            <CardDescription>Connect with Model Context Protocol</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">Learn how to integrate your agents with the Model Context Protocol layer.</p>
          </CardContent>
          <CardFooter>
            <Button variant="ghost" className="p-0 h-auto">
              Read Guide <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
