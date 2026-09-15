"use client"

import type React from "react"

import { useState, useRef, useCallback } from "react"
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  Panel,
} from "reactflow"
import "reactflow/dist/style.css"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Save, Undo, Redo, ZoomIn, ZoomOut, Download, Upload } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"

// Custom node components
import { AgentNode } from "@/components/workflows/nodes/agent-node"
import { ServiceNode } from "@/components/workflows/nodes/service-node"
import { DecisionNode } from "@/components/workflows/nodes/decision-node"
import { HumanNode } from "@/components/workflows/nodes/human-node"

// Initial nodes and edges
const initialNodes: Node[] = [
  {
    id: "1",
    type: "agentNode",
    position: { x: 250, y: 100 },
    data: { label: "Orchestrator", type: "orchestrator", status: "online" },
  },
  {
    id: "2",
    type: "agentNode",
    position: { x: 100, y: 250 },
    data: { label: "Research Agent", type: "agent", status: "online" },
  },
  {
    id: "3",
    type: "agentNode",
    position: { x: 400, y: 250 },
    data: { label: "Code Generator", type: "agent", status: "online" },
  },
  {
    id: "4",
    type: "humanNode",
    position: { x: 250, y: 400 },
    data: { label: "Human Review", role: "reviewer" },
  },
]

const initialEdges: Edge[] = [
  { id: "e1-2", source: "1", target: "2", animated: true },
  { id: "e1-3", source: "1", target: "3", animated: true },
  { id: "e2-4", source: "2", target: "4" },
  { id: "e3-4", source: "3", target: "4" },
]

// Define custom node types
const nodeTypes: NodeTypes = {
  agentNode: AgentNode,
  serviceNode: ServiceNode,
  decisionNode: DecisionNode,
  humanNode: HumanNode,
}

export default function WorkflowDesignerPage() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)
  const [workflowName, setWorkflowName] = useState("New Workflow")
  const reactFlowWrapper = useRef<HTMLDivElement>(null)
  const { toast } = useToast()

  // Handle connections between nodes
  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges],
  )

  // Handle node selection
  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNode(node)
  }, [])

  // Handle node deselection
  const onPaneClick = useCallback(() => {
    setSelectedNode(null)
  }, [])

  // Update node data when edited in the properties panel
  const updateNodeData = useCallback(
    (key: string, value: any) => {
      if (!selectedNode) return

      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === selectedNode.id) {
            return {
              ...node,
              data: {
                ...node.data,
                [key]: value,
              },
            }
          }
          return node
        }),
      )
    },
    [selectedNode, setNodes],
  )

  // Add a new node to the workflow
  const addNode = useCallback(
    (type: string) => {
      const newNode: Node = {
        id: `${Date.now()}`,
        type: `${type}Node`,
        position: { x: 250, y: 250 },
        data: {
          label:
            type === "agent"
              ? "New Agent"
              : type === "service"
                ? "New Service"
                : type === "decision"
                  ? "Decision"
                  : "Human Task",
          type: type,
          status: "online",
        },
      }

      setNodes((nds) => [...nds, newNode])

      toast({
        title: "Node added",
        description: `Added new ${type} node to the workflow`,
      })
    },
    [setNodes, toast],
  )

  // Save the workflow
  const saveWorkflow = useCallback(() => {
    const workflow = {
      name: workflowName,
      nodes,
      edges,
    }

    // In a real app, you would save this to a database or API
    console.log("Saving workflow:", workflow)
    localStorage.setItem("savedWorkflow", JSON.stringify(workflow))

    toast({
      title: "Workflow saved",
      description: `${workflowName} has been saved successfully`,
    })
  }, [workflowName, nodes, edges, toast])

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workflow Designer</h1>
          <p className="text-muted-foreground">Create and edit agent workflows</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            className="w-48 md:w-64"
            placeholder="Workflow name"
          />
          <Button onClick={saveWorkflow}>
            <Save className="mr-2 h-4 w-4" />
            Save
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3">
          <Card className="h-[700px]">
            <div className="h-full" ref={reactFlowWrapper}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={onNodeClick}
                onPaneClick={onPaneClick}
                nodeTypes={nodeTypes}
                fitView
              >
                <Background />
                <Controls />
                <MiniMap />
                <Panel position="top-right" className="flex gap-2">
                  <Button variant="outline" size="icon">
                    <Undo className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon">
                    <Redo className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon">
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon">
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon">
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon">
                    <Upload className="h-4 w-4" />
                  </Button>
                </Panel>
              </ReactFlow>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Tabs defaultValue="nodes">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="nodes">Nodes</TabsTrigger>
              <TabsTrigger value="properties">Properties</TabsTrigger>
            </TabsList>
            <TabsContent value="nodes" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Add Nodes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button onClick={() => addNode("agent")} className="w-full justify-start">
                    <div className="w-4 h-4 rounded-full bg-green-500 mr-2" />
                    Agent
                  </Button>
                  <Button onClick={() => addNode("service")} className="w-full justify-start">
                    <div className="w-4 h-4 rounded-full bg-purple-500 mr-2" />
                    Service
                  </Button>
                  <Button onClick={() => addNode("decision")} className="w-full justify-start">
                    <div className="w-4 h-4 rounded-full bg-yellow-500 mr-2" />
                    Decision
                  </Button>
                  <Button onClick={() => addNode("human")} className="w-full justify-start">
                    <div className="w-4 h-4 rounded-full bg-blue-500 mr-2" />
                    Human Task
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="properties" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Node Properties</CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedNode ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="label">Label</Label>
                        <Input
                          id="label"
                          value={selectedNode.data.label}
                          onChange={(e) => updateNodeData("label", e.target.value)}
                        />
                      </div>

                      {selectedNode.type === "agentNode" && (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="type">Type</Label>
                            <select
                              id="type"
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                              value={selectedNode.data.type}
                              onChange={(e) => updateNodeData("type", e.target.value)}
                            >
                              <option value="agent">Agent</option>
                              <option value="orchestrator">Orchestrator</option>
                            </select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="status">Status</Label>
                            <select
                              id="status"
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                              value={selectedNode.data.status}
                              onChange={(e) => updateNodeData("status", e.target.value)}
                            >
                              <option value="online">Online</option>
                              <option value="offline">Offline</option>
                              <option value="error">Error</option>
                            </select>
                          </div>
                        </>
                      )}

                      {selectedNode.type === "humanNode" && (
                        <div className="space-y-2">
                          <Label htmlFor="role">Role</Label>
                          <select
                            id="role"
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            value={selectedNode.data.role}
                            onChange={(e) => updateNodeData("role", e.target.value)}
                          >
                            <option value="reviewer">Reviewer</option>
                            <option value="approver">Approver</option>
                            <option value="editor">Editor</option>
                          </select>
                        </div>
                      )}

                      <Button
                        variant="destructive"
                        onClick={() => {
                          setNodes((nds) => nds.filter((node) => node.id !== selectedNode.id))
                          setSelectedNode(null)
                        }}
                      >
                        Delete Node
                      </Button>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Select a node to edit its properties</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
