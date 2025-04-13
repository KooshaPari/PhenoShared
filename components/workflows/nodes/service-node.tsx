import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Database } from "lucide-react"

export const ServiceNode = memo(({ data, isConnectable }: NodeProps) => {
  return (
    <div className="rounded-md border shadow-sm p-3 w-48 bg-purple-100 dark:bg-purple-950">
      <Handle type="target" position={Position.Top} isConnectable={isConnectable} />

      <div className="flex items-center gap-2">
        <Database className="h-5 w-5" />
        <div className="font-medium text-sm truncate flex-1">{data.label}</div>
      </div>

      <div className="mt-2 text-xs text-muted-foreground">Service</div>

      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable} />
    </div>
  )
})

ServiceNode.displayName = "ServiceNode"
