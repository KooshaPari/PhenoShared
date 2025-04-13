"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"

// Mock data for the network visualization
const mockNetworkData = {
  nodes: [
    { id: "orchestrator", label: "Orchestrator", type: "orchestrator", status: "online" },
    { id: "research", label: "Research Agent", type: "agent", status: "online" },
    { id: "code", label: "Code Generator", type: "agent", status: "online" },
    { id: "qa", label: "QA Tester", type: "agent", status: "offline" },
    { id: "deployment", label: "Deployment Agent", type: "agent", status: "error" },
    { id: "content", label: "Content Writer", type: "agent", status: "online" },
    { id: "database", label: "Database", type: "service", status: "online" },
    { id: "api", label: "API Gateway", type: "service", status: "online" },
    { id: "storage", label: "Storage Service", type: "service", status: "online" },
  ],
  links: [
    { source: "orchestrator", target: "research", value: 5 },
    { source: "orchestrator", target: "code", value: 8 },
    { source: "orchestrator", target: "qa", value: 3 },
    { source: "orchestrator", target: "deployment", value: 2 },
    { source: "orchestrator", target: "content", value: 4 },
    { source: "research", target: "database", value: 6 },
    { source: "code", target: "api", value: 5 },
    { source: "deployment", target: "storage", value: 7 },
    { source: "content", target: "storage", value: 3 },
    { source: "qa", target: "api", value: 4 },
  ],
}

export function NetworkVisualization() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Simulate loading the network visualization
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 1500)

    return () => clearTimeout(timer)
  }, [])

  return (
    <div ref={containerRef} className="w-full h-full relative">
      {isLoading ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-2">Loading network visualization...</span>
        </div>
      ) : (
        <div className="p-4 text-center">
          <p className="text-muted-foreground">
            Network visualization would be implemented here using a library like react-force-graph or D3.js. The
            visualization would show agents, services, and their connections in a 2D interactive graph.
          </p>
          <div className="mt-4 p-4 border border-dashed rounded-md">
            <p className="font-medium">Network Data Summary:</p>
            <p>{mockNetworkData.nodes.length} nodes (agents and services)</p>
            <p>{mockNetworkData.links.length} connections</p>
            <p>5 active agents, 1 offline, 1 with errors</p>
          </div>
        </div>
      )}
    </div>
  )
}
