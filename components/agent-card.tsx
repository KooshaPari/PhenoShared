"use client"

import { Agent } from "@/lib/db"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { 
  Activity, 
  Bot, 
  Brain, 
  Calendar, 
  Code, 
  MessageSquare, 
  MoreHorizontal, 
  Play, 
  Power, 
  Pause
} from "lucide-react"
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useState } from "react"
import { useRouter } from "next/navigation"

interface AgentCardProps {
  agent: Agent
  compact?: boolean
}

export function AgentCard({ agent, compact = false }: AgentCardProps) {
  const [status, setStatus] = useState<string>(agent.status)
  const router = useRouter()

  const handleStatusToggle = () => {
    const newStatus = status === "active" ? "inactive" : "active"
    setStatus(newStatus)
    // In a real app, you would update the agent status in the database here
  }

  const handleChat = () => {
    router.push(`/jarvis?agent=${agent.id}`)
  }

  return (
    <Card className={compact ? "h-full" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bot className="h-5 w-5 text-muted-foreground" />
            <CardTitle>{agent.name}</CardTitle>
          </div>
          <Badge variant={status === "active" ? "default" : "outline"}>
            {status === "active" ? "Active" : "Inactive"}
          </Badge>
        </div>
        <CardDescription>{agent.description}</CardDescription>
      </CardHeader>
      {!compact && (
        <CardContent className="pb-3">
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                <Brain className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{agent.model}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Activity className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{agent.type}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">
                  {new Date(agent.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">0 conversations</span>
              </div>
            </div>
          </div>
        </CardContent>
      )}
      <CardFooter className="pt-2">
        <div className="flex w-full items-center justify-between">
          <Button variant="outline" size="sm" onClick={handleChat}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Chat
          </Button>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleStatusToggle}
              title={status === "active" ? "Deactivate" : "Activate"}
            >
              {status === "active" ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <Code className="mr-2 h-4 w-4" />
                  View Prompt
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Activity className="mr-2 h-4 w-4" />
                  View Analytics
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive">
                  <Power className="mr-2 h-4 w-4" />
                  Delete Agent
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardFooter>
    </Card>
  )
}
