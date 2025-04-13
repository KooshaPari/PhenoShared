import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { GitBranch } from "lucide-react"

export const DecisionNode = memo(({ data, isConnectable }: NodeProps) => {
  return (
    <div className="rounded-md border shadow-sm p-3 w-48 bg-yellow-100 dark:bg-yellow-950">
      <Handle type="target" position={Position.Top} isConnectable={isConnectable} />

      <div className="flex items-center gap-2">
        <GitBranch className="h-5 w-5" />
        <div className="font-medium text-sm truncate flex-1">{data.label}</div>
      </div>

      <div className="mt-2 text-xs text-muted-foreground">Decision</div>

      <Handle type="source" position={Position.Bottom} id="yes" className="!right-12" isConnectable={isConnectable} />
      <Handle type="source" position={Position.Bottom} id="no" className="!left-12" isConnectable={isConnectable} />
    </div>
  )
})

DecisionNode.displayName = "DecisionNode"
