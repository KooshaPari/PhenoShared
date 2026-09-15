import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { User } from "lucide-react"

export const HumanNode = memo(({ data, isConnectable }: NodeProps) => {
  return (
    <div className="rounded-md border shadow-sm p-3 w-48 bg-blue-100 dark:bg-blue-950">
      <Handle type="target" position={Position.Top} isConnectable={isConnectable} />

      <div className="flex items-center gap-2">
        <User className="h-5 w-5" />
        <div className="font-medium text-sm truncate flex-1">{data.label}</div>
      </div>

      <div className="mt-2 text-xs text-muted-foreground">Human Task ({data.role || "reviewer"})</div>

      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable} />
    </div>
  )
})

HumanNode.displayName = "HumanNode"
