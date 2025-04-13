import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Bot } from "lucide-react"

export const AgentNode = memo(({ data, isConnectable }: NodeProps) => {
  // Color based on status
  const getStatusColor = () => {
    switch (data.status) {
      case "online":
        return "bg-green-500"
      case "offline":
        return "bg-gray-500"
      case "error":
        return "bg-red-500"
      default:
        return "bg-blue-500"
    }
  }

  // Background based on type
  const getNodeBackground = () => {
    return data.type === "orchestrator" ? "bg-cyan-100 dark:bg-cyan-950" : "bg-green-100 dark:bg-green-950"
  }

  return (
    <div className={`rounded-md border shadow-sm p-3 w-48 ${getNodeBackground()}`}>
      <Handle type="target" position={Position.Top} isConnectable={isConnectable} />

      <div className="flex items-center gap-2">
        <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
        <Bot className="h-5 w-5" />
        <div className="font-medium text-sm truncate flex-1">{data.label}</div>
      </div>

      <div className="mt-2 text-xs text-muted-foreground">
        {data.type === "orchestrator" ? "Orchestrator" : "Agent"}
      </div>

      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable} />
    </div>
  )
})

AgentNode.displayName = "AgentNode"
