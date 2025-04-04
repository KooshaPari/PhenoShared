"use client";

import React, { useRef, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Text,
  Line,
  Html,
  PerspectiveCamera,
  GizmoHelper,
  GizmoViewport,
} from "@react-three/drei";
import * as THREE from "three";
import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  Maximize,
  Minimize,
} from "lucide-react";

// Define types for our agent data
interface Agent {
  id: string;
  name: string;
  type: string;
  status: string;
  position?: [number, number, number];
  metadata?: Record<string, any>;
}

interface Connection {
  source: string;
  target: string;
  strength: number;
  lastActive: number;
  type?: string;
}

interface EnhancedAgentNetworkGraphProps {
  agents: Agent[];
  connections: Connection[];
  height?: string;
  showControls?: boolean;
  showStats?: boolean;
  showGizmo?: boolean;
  onAgentSelect?: (agentId: string | null) => void;
}

// Camera controls component
const CameraController = ({
  resetView,
  zoomIn,
  zoomOut,
}: {
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
}) => {
  const { camera, gl } = useThree();
  const controlsRef = useRef<any>();

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.addEventListener("change", () => {});
    }
  }, []);

  return (
    <OrbitControls
      ref={controlsRef}
      args={[camera, gl.domElement]}
      enableDamping
      dampingFactor={0.05}
      rotateSpeed={0.5}
      minDistance={5}
      maxDistance={50}
    />
  );
};

// Node component representing an agent
const AgentNode: React.FC<{
  agent: Agent;
  position: [number, number, number];
  selected: boolean;
  onClick: () => void;
  hovered: boolean;
  onHover: (hovered: boolean) => void;
}> = ({ agent, position, selected, onClick, hovered, onHover }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  // Determine color based on agent type and status
  let color;
  let glowColor;

  if (agent.status === "offline") {
    color = "#64748b"; // Gray for offline agents
    glowColor = "#64748b";
  } else if (agent.type === "gpt") {
    color = "#38bdf8"; // Blue for GPT
    glowColor = "#38bdf8";
  } else if (agent.type === "gemini") {
    color = "#a5b4fc"; // Purple for Gemini
    glowColor = "#a5b4fc";
  } else {
    color = "#7ebab5"; // Default teal color (for Claude and others)
    glowColor = "#7ebab5";
  }

  // Pulse animation for selected node
  useFrame((state) => {
    if (!meshRef.current || !glowRef.current) return;

    if (selected) {
      const scale = 1 + Math.sin(state.clock.getElapsedTime() * 3) * 0.1;
      meshRef.current.scale.set(scale, scale, scale);
      
      // Glow effect
      glowRef.current.material.opacity = 0.5 + Math.sin(state.clock.getElapsedTime() * 2) * 0.2;
    } else if (hovered) {
      meshRef.current.scale.set(1.1, 1.1, 1.1);
      glowRef.current.material.opacity = 0.3;
    } else {
      meshRef.current.scale.set(1, 1, 1);
      glowRef.current.material.opacity = 0;
    }
  });

  return (
    <group position={position}>
      {/* Glow effect */}
      <mesh 
        ref={glowRef} 
        scale={[1.3, 1.3, 1.3]}
        visible={selected || hovered}
      >
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshBasicMaterial 
          color={glowColor} 
          transparent 
          opacity={0} 
          side={THREE.BackSide} 
        />
      </mesh>
      
      {/* Agent sphere */}
      <mesh 
        ref={meshRef} 
        onClick={onClick}
        onPointerOver={() => onHover(true)}
        onPointerOut={() => onHover(false)}
      >
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshStandardMaterial 
          color={color} 
          metalness={0.5}
          roughness={0.2}
          emissive={color}
          emissiveIntensity={selected || hovered ? 0.5 : 0.2}
        />
      </mesh>
      
      {/* Agent name */}
      <Text
        position={[0, 0.8, 0]}
        fontSize={0.3}
        color="#f6f5f5"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#1f2022"
        visible={selected || hovered}
      >
        {agent.name || agent.id}
      </Text>
      
      {/* Agent type */}
      <Text
        position={[0, 0.4, 0]}
        fontSize={0.2}
        color="#f6f5f5"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.01}
        outlineColor="#1f2022"
        visible={selected || hovered}
      >
        {agent.type}
      </Text>
    </group>
  );
};

// Edge component representing a connection between agents
const ConnectionEdge: React.FC<{
  sourcePos: [number, number, number];
  targetPos: [number, number, number];
  strength: number;
  lastActive: number;
  type?: string;
  selected: boolean;
}> = ({ sourcePos, targetPos, strength, lastActive, type, selected }) => {
  const lineRef = useRef(null);
  const particleRef = useRef<THREE.Mesh>(null);
  const [particlePos, setParticlePos] = useState<[number, number, number]>([
    0, 0, 0,
  ]);
  const [particleProgress, setParticleProgress] = useState(0);
  const [isActive, setIsActive] = useState(false);

  // Determine if the connection is active (recent activity)
  useEffect(() => {
    const timeSinceActive = Date.now() - lastActive;
    setIsActive(timeSinceActive < 10000); // Active if less than 10 seconds old
  }, [lastActive]);

  // Animate particle along the edge
  useFrame((state) => {
    if (!particleRef.current || (!isActive && !selected)) return;

    // Update particle position
    const newProgress = (particleProgress + (selected ? 0.015 : 0.01)) % 1;
    setParticleProgress(newProgress);

    // Interpolate position
    const x = sourcePos[0] + (targetPos[0] - sourcePos[0]) * newProgress;
    const y = sourcePos[1] + (targetPos[1] - sourcePos[1]) * newProgress;
    const z = sourcePos[2] + (targetPos[2] - sourcePos[2]) * newProgress;

    setParticlePos([x, y, z]);
    particleRef.current.position.set(x, y, z);
  });

  // Line color based on connection type and state
  let color;
  if (selected) {
    color = "#7ebab5"; // Teal for selected
  } else if (isActive) {
    color = type === "data" ? "#38bdf8" : "#7ebab5"; // Blue for data, teal for control
  } else {
    color = "#64748b"; // Gray for inactive
  }
  
  const opacity = selected ? 0.9 : isActive ? 0.7 : 0.2;
  const lineWidth = selected ? Math.max(2, strength * 4) : Math.max(1, strength * 3);

  return (
    <group>
      <Line
        ref={lineRef}
        points={[sourcePos, targetPos]}
        color={color}
        lineWidth={lineWidth}
        opacity={opacity}
        transparent
        dashed={!isActive && !selected}
        dashSize={0.5}
        dashScale={10}
      />
      {(isActive || selected) && (
        <mesh ref={particleRef} position={particlePos}>
          <sphereGeometry args={[0.1, 16, 16]} />
          <meshBasicMaterial color={color} transparent opacity={0.8} />
        </mesh>
      )}
    </group>
  );
};

// Main component
const EnhancedAgentNetworkGraph: React.FC<EnhancedAgentNetworkGraphProps> = ({
  agents,
  connections,
  height = "600px",
  showControls = true,
  showStats = false,
  showGizmo = true,
  onAgentSelect,
}) => {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [hoveredAgent, setHoveredAgent] = useState<string | null>(null);
  const [agentPositions, setAgentPositions] = useState<
    Record<string, [number, number, number]>
  >({});
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);

  // Initialize agent positions in a circle
  useEffect(() => {
    const positions: Record<string, [number, number, number]> = {};
    const radius = Math.max(5, agents.length * 0.8);

    agents.forEach((agent, index) => {
      const angle = (index / agents.length) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = agent.type === "manager" ? 2 : 0; // Elevate manager agents

      positions[agent.id] = [x, y, z];
    });

    setAgentPositions(positions);
  }, [agents]);

  // Handle agent selection
  const handleAgentClick = (agentId: string) => {
    const newSelectedAgent = agentId === selectedAgent ? null : agentId;
    setSelectedAgent(newSelectedAgent);
    if (onAgentSelect) {
      onAgentSelect(newSelectedAgent);
    }
  };

  // Camera control functions
  const resetCamera = () => {
    if (cameraRef.current) {
      cameraRef.current.position.set(0, 10, 15);
      cameraRef.current.lookAt(0, 0, 0);
    }
  };

  const zoomIn = () => {
    if (cameraRef.current) {
      cameraRef.current.position.z -= 5;
    }
  };

  const zoomOut = () => {
    if (cameraRef.current) {
      cameraRef.current.position.z += 5;
    }
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  return (
    <div 
      ref={containerRef}
      className="w-full rounded-lg overflow-hidden bg-[#1f2022]/50 backdrop-blur-sm border border-[#7ebab5]/10"
      style={{ height }}
    >
      {showControls && (
        <div className="absolute top-4 right-4 z-10 flex space-x-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setViewMode(viewMode === "3d" ? "2d" : "3d")}
            className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 text-[#7ebab5]"
            title={viewMode === "3d" ? "Switch to 2D view" : "Switch to 3D view"}
          >
            <Eye size={18} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={resetCamera}
            className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 text-[#7ebab5]"
            title="Reset view"
          >
            <RotateCcw size={18} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={zoomIn}
            className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 text-[#7ebab5]"
            title="Zoom in"
          >
            <ZoomIn size={18} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={zoomOut}
            className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 text-[#7ebab5]"
            title="Zoom out"
          >
            <ZoomOut size={18} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={toggleFullscreen}
            className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 text-[#7ebab5]"
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </Button>
        </div>
      )}

      <Canvas>
        <PerspectiveCamera
          ref={cameraRef}
          makeDefault
          position={[0, 10, 15]}
          fov={60}
        />
        <color attach="background" args={["#1f2022"]} />
        <fog attach="fog" args={["#1f2022", 20, 40]} />
        
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} />
        <pointLight position={[-10, -10, -10]} intensity={0.5} />
        
        <CameraController
          resetView={resetCamera}
          zoomIn={zoomIn}
          zoomOut={zoomOut}
        />

        {/* Agent nodes */}
        {agents.map((agent) => {
          const position = agentPositions[agent.id] || [0, 0, 0];
          if (viewMode === "2d") {
            position[1] = 0; // Flatten to 2D by setting y to 0
          }
          
          return (
            <AgentNode
              key={agent.id}
              agent={agent}
              position={position}
              selected={selectedAgent === agent.id}
              onClick={() => handleAgentClick(agent.id)}
              hovered={hoveredAgent === agent.id}
              onHover={(hovered) => setHoveredAgent(hovered ? agent.id : null)}
            />
          );
        })}

        {/* Connection edges */}
        {connections.map((connection, index) => {
          const sourcePos = agentPositions[connection.source] || [0, 0, 0];
          const targetPos = agentPositions[connection.target] || [0, 0, 0];
          
          // Adjust positions for 2D view
          const adjustedSourcePos = viewMode === "2d" 
            ? [sourcePos[0], 0, sourcePos[2]] as [number, number, number]
            : sourcePos;
            
          const adjustedTargetPos = viewMode === "2d"
            ? [targetPos[0], 0, targetPos[2]] as [number, number, number]
            : targetPos;

          return (
            <ConnectionEdge
              key={`${connection.source}-${connection.target}-${index}`}
              sourcePos={adjustedSourcePos}
              targetPos={adjustedTargetPos}
              strength={connection.strength}
              lastActive={connection.lastActive}
              type={connection.type}
              selected={
                selectedAgent === connection.source ||
                selectedAgent === connection.target
              }
            />
          );
        })}

        {/* Grid helper */}
        <gridHelper 
          args={[30, 30, "#1f2022", "#2d3748"]} 
          position={[0, -0.01, 0]}
          visible={viewMode === "2d"}
        />

        {/* Gizmo helper */}
        {showGizmo && (
          <GizmoHelper
            alignment="bottom-right"
            margin={[80, 80]}
            onUpdate={() => null}
          >
            <GizmoViewport
              axisColors={["#ff3653", "#0adb50", "#2c8fff"]}
              labelColor="white"
            />
          </GizmoHelper>
        )}

        {/* Selected agent info panel */}
        {selectedAgent && (
          <Html position={[0, -5, 0]}>
            <Card className="bg-[#2d3748]/90 backdrop-blur-md border-[#7ebab5]/20 text-[#f6f5f5] w-64 shadow-xl">
              <CardContent className="p-4">
                <h3 className="text-lg font-bold text-[#7ebab5]">
                  {agents.find((a) => a.id === selectedAgent)?.name ||
                    selectedAgent}
                </h3>
                <div className="mt-2 space-y-1">
                  <p className="text-sm">
                    <span className="text-[#f6f5f5]/70">Type: </span>
                    <span className="font-medium">
                      {agents.find((a) => a.id === selectedAgent)?.type || "Unknown"}
                    </span>
                  </p>
                  <p className="text-sm">
                    <span className="text-[#f6f5f5]/70">Status: </span>
                    <span className="font-medium">
                      {agents.find((a) => a.id === selectedAgent)?.status ||
                        "Unknown"}
                    </span>
                  </p>
                  {agents.find((a) => a.id === selectedAgent)?.metadata && (
                    <div className="mt-2">
                      <p className="text-sm text-[#f6f5f5]/70">Metadata:</p>
                      <pre className="mt-1 text-xs bg-[#1f2022] p-2 rounded overflow-auto max-h-20">
                        {JSON.stringify(
                          agents.find((a) => a.id === selectedAgent)?.metadata,
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </Html>
        )}
      </Canvas>
    </div>
  );
};

export default EnhancedAgentNetworkGraph;
