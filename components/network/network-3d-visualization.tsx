"use client"

import { useEffect, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { OrbitControls, Text } from "@react-three/drei"
import * as THREE from "three"
import { Loader2 } from "lucide-react"
import { useSocket } from "@/contexts/socket-context"

// Mock data for the network visualization
const mockNetworkData = {
  nodes: [
    { id: "orchestrator", label: "Orchestrator", type: "orchestrator", status: "online", x: 0, y: 0, z: 0 },
    { id: "research", label: "Research Agent", type: "agent", status: "online", x: -5, y: 2, z: 3 },
    { id: "code", label: "Code Generator", type: "agent", status: "online", x: 5, y: -1, z: 2 },
    { id: "qa", label: "QA Tester", type: "agent", status: "offline", x: 0, y: 5, z: -3 },
    { id: "deployment", label: "Deployment Agent", type: "agent", status: "error", x: -3, y: -4, z: -2 },
    { id: "content", label: "Content Writer", type: "agent", status: "online", x: 4, y: 3, z: -4 },
    { id: "database", label: "Database", type: "service", status: "online", x: -6, y: -2, z: -5 },
    { id: "api", label: "API Gateway", type: "service", status: "online", x: 6, y: -3, z: -1 },
    { id: "storage", label: "Storage Service", type: "service", status: "online", x: 2, y: -5, z: 5 },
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

// Node component
function Node({ node, onNodeClick }: { node: any; onNodeClick: (node: any) => void }) {
  const meshRef = useRef<THREE.Mesh>(null)

  // Color based on node type and status
  const getNodeColor = () => {
    if (node.status === "error") return "#f43f5e" // red
    if (node.status === "offline") return "#94a3b8" // gray

    switch (node.type) {
      case "orchestrator":
        return "#06b6d4" // cyan
      case "agent":
        return "#10b981" // green
      case "service":
        return "#8b5cf6" // purple
      default:
        return "#3b82f6" // blue
    }
  }

  // Size based on node type
  const getNodeSize = () => {
    switch (node.type) {
      case "orchestrator":
        return 1
      case "agent":
        return 0.8
      case "service":
        return 0.6
      default:
        return 0.7
    }
  }

  // Pulse animation for active nodes
  useFrame((state) => {
    if (meshRef.current && node.status === "online") {
      meshRef.current.scale.x = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.05
      meshRef.current.scale.y = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.05
      meshRef.current.scale.z = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.05
    }
  })

  return (
    <group position={[node.x, node.y, node.z]}>
      <mesh ref={meshRef} onClick={() => onNodeClick(node)}>
        <sphereGeometry args={[getNodeSize(), 32, 32]} />
        <meshStandardMaterial color={getNodeColor()} />
      </mesh>
      <Text position={[0, getNodeSize() + 0.3, 0]} fontSize={0.5} color="white" anchorX="center" anchorY="middle">
        {node.label}
      </Text>
    </group>
  )
}

// Link component
function Link({ source, target, value }: { source: any; target: any; value: number }) {
  const points = [new THREE.Vector3(source.x, source.y, source.z), new THREE.Vector3(target.x, target.y, target.z)]

  const lineWidth = value * 0.05

  return (
    <line>
      <bufferGeometry attach="geometry">
        <bufferAttribute
          attach="attributes-position"
          array={new Float32Array([source.x, source.y, source.z, target.x, target.y, target.z])}
          count={2}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial attach="material" color="#4b5563" linewidth={lineWidth} />
    </line>
  )
}

// Particle flow along links
function ParticleFlow({ source, target, speed = 0.02 }: { source: any; target: any; speed?: number }) {
  const meshRef = useRef<THREE.Mesh>(null)
  const [progress, setProgress] = useState(0)

  useFrame(() => {
    setProgress((prev) => {
      const newProgress = prev + speed
      return newProgress > 1 ? 0 : newProgress
    })

    if (meshRef.current) {
      meshRef.current.position.x = source.x + (target.x - source.x) * progress
      meshRef.current.position.y = source.y + (target.y - source.y) * progress
      meshRef.current.position.z = source.z + (target.z - source.z) * progress
    }
  })

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.1, 8, 8]} />
      <meshBasicMaterial color="#60a5fa" />
    </mesh>
  )
}

// Scene component
function NetworkScene({ data, onNodeClick }: { data: any; onNodeClick: (node: any) => void }) {
  // Create a map of nodes by id for easy lookup
  const nodesById = data.nodes.reduce((acc: any, node: any) => {
    acc[node.id] = node
    return acc
  }, {})

  return (
    <>
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={1} />

      {/* Render nodes */}
      {data.nodes.map((node: any) => (
        <Node key={node.id} node={node} onNodeClick={onNodeClick} />
      ))}

      {/* Render links */}
      {data.links.map((link: any, index: number) => (
        <Link
          key={`link-${index}`}
          source={nodesById[link.source]}
          target={nodesById[link.target]}
          value={link.value}
        />
      ))}

      {/* Render particle flows */}
      {data.links.map((link: any, index: number) => (
        <ParticleFlow
          key={`particle-${index}`}
          source={nodesById[link.source]}
          target={nodesById[link.target]}
          speed={0.005 + Math.random() * 0.01}
        />
      ))}
    </>
  )
}

export function Network3DVisualization() {
  const [isLoading, setIsLoading] = useState(true)
  const [selectedNode, setSelectedNode] = useState<any>(null)
  const { isConnected, sendMessage } = useSocket()

  useEffect(() => {
    // Simulate loading the 3D network visualization
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 2000)

    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (isConnected) {
      // Request network data when socket is connected
      sendMessage("get_network_data", {})
    }
  }, [isConnected, sendMessage])

  const handleNodeClick = (node: any) => {
    setSelectedNode(node)
    // Send event to get node details
    if (isConnected) {
      sendMessage("get_node_details", { nodeId: node.id })
    }
  }

  if (isLoading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Loading 3D network visualization...</span>
      </div>
    )
  }

  return (
    <div className="w-full h-full">
      <Canvas camera={{ position: [0, 0, 15], fov: 60 }}>
        <OrbitControls enableDamping dampingFactor={0.25} />
        <NetworkScene data={mockNetworkData} onNodeClick={handleNodeClick} />
      </Canvas>

      {selectedNode && (
        <div className="absolute bottom-4 left-4 bg-card p-4 rounded-lg border shadow-md max-w-xs">
          <h3 className="font-medium">{selectedNode.label}</h3>
          <div className="mt-2 space-y-1 text-sm">
            <p>Type: {selectedNode.type}</p>
            <p>Status: {selectedNode.status}</p>
            <p>
              Connections:{" "}
              {
                mockNetworkData.links.filter(
                  (link) => link.source === selectedNode.id || link.target === selectedNode.id,
                ).length
              }
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
