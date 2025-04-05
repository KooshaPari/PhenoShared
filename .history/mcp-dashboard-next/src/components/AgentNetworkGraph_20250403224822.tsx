"use client";

import React, { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Line, Html } from '@react-three/drei';
import * as THREE from 'three';

// Define types for our agent data
interface Agent {
  id: string;
  name: string;
  type: string;
  status: string;
  position?: [number, number, number];
}

interface Connection {
  source: string;
  target: string;
  strength: number;
  lastActive: number;
}

interface AgentNetworkGraphProps {
  agents: Agent[];
  connections: Connection[];
}

// Node component representing an agent
const AgentNode: React.FC<{
  agent: Agent;
  position: [number, number, number];
  selected: boolean;
  onClick: () => void;
}> = ({ agent, position, selected, onClick }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  
  // Determine color based on agent type and status
  let color = '#7ebab5'; // Default teal color
  
  if (agent.status === 'offline') {
    color = '#64748b'; // Gray for offline agents
  } else if (agent.type === 'claude') {
    color = '#7ebab5'; // Teal for Claude
  } else if (agent.type === 'gpt') {
    color = '#38bdf8'; // Blue for GPT
  } else if (agent.type === 'gemini') {
    color = '#a5b4fc'; // Purple for Gemini
  }
  
  // Pulse animation for selected node
  useFrame((state) => {
    if (!meshRef.current) return;
    
    if (selected) {
      const scale = 1 + Math.sin(state.clock.getElapsedTime() * 3) * 0.1;
      meshRef.current.scale.set(scale, scale, scale);
    } else {
      meshRef.current.scale.set(1, 1, 1);
    }
  });
  
  return (
    <group position={position}>
      <mesh ref={meshRef} onClick={onClick}>
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Text
        position={[0, 0.8, 0]}
        fontSize={0.3}
        color="#f6f5f5"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#1f2022"
      >
        {agent.name || agent.id}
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
}> = ({ sourcePos, targetPos, strength, lastActive }) => {
  const lineRef = useRef<THREE.Line>(null);
  const particleRef = useRef<THREE.Mesh>(null);
  const [particlePos, setParticlePos] = useState<[number, number, number]>([0, 0, 0]);
  const [particleProgress, setParticleProgress] = useState(0);
  const [isActive, setIsActive] = useState(false);
  
  // Determine if the connection is active (recent activity)
  useEffect(() => {
    const timeSinceActive = Date.now() - lastActive;
    setIsActive(timeSinceActive < 10000); // Active if less than 10 seconds old
  }, [lastActive]);
  
  // Animate particle along the edge
  useFrame((state) => {
    if (!particleRef.current || !isActive) return;
    
    // Update particle position
    const newProgress = (particleProgress + 0.01) % 1;
    setParticleProgress(newProgress);
    
    // Interpolate position
    const x = sourcePos[0] + (targetPos[0] - sourcePos[0]) * newProgress;
    const y = sourcePos[1] + (targetPos[1] - sourcePos[1]) * newProgress;
    const z = sourcePos[2] + (targetPos[2] - sourcePos[2]) * newProgress;
    
    setParticlePos([x, y, z]);
    particleRef.current.position.set(x, y, z);
    
    // Pulse the line if active
    if (lineRef.current) {
      const material = lineRef.current.material as THREE.LineBasicMaterial;
      material.opacity = 0.5 + Math.sin(state.clock.getElapsedTime() * 5) * 0.5;
    }
  });
  
  // Line color based on connection strength
  const color = isActive ? '#7ebab5' : '#64748b';
  const opacity = isActive ? 0.8 : 0.3;
  const lineWidth = Math.max(1, strength * 3);
  
  return (
    <group>
      <Line
        ref={lineRef}
        points={[sourcePos, targetPos]}
        color={color}
        lineWidth={lineWidth}
        opacity={opacity}
        transparent
      />
      {isActive && (
        <mesh ref={particleRef} position={particlePos}>
          <sphereGeometry args={[0.1, 16, 16]} />
          <meshBasicMaterial color="#f6f5f5" />
        </mesh>
      )}
    </group>
  );
};

// Main component
const AgentNetworkGraph: React.FC<AgentNetworkGraphProps> = ({ agents, connections }) => {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [agentPositions, setAgentPositions] = useState<Record<string, [number, number, number]>>({});
  
  // Initialize agent positions in a circle
  useEffect(() => {
    const positions: Record<string, [number, number, number]> = {};
    const radius = Math.max(5, agents.length * 0.8);
    
    agents.forEach((agent, index) => {
      const angle = (index / agents.length) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = 0;
      
      positions[agent.id] = [x, y, z];
    });
    
    setAgentPositions(positions);
  }, [agents]);
  
  return (
    <div className="w-full h-[600px] bg-background rounded-lg overflow-hidden">
      <Canvas camera={{ position: [0, 10, 15], fov: 60 }}>
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} />
        <OrbitControls />
        
        {/* Agent nodes */}
        {agents.map((agent) => {
          const position = agentPositions[agent.id] || [0, 0, 0];
          return (
            <AgentNode
              key={agent.id}
              agent={agent}
              position={position}
              selected={selectedAgent === agent.id}
              onClick={() => setSelectedAgent(agent.id === selectedAgent ? null : agent.id)}
            />
          );
        })}
        
        {/* Connection edges */}
        {connections.map((connection, index) => {
          const sourcePos = agentPositions[connection.source] || [0, 0, 0];
          const targetPos = agentPositions[connection.target] || [0, 0, 0];
          
          return (
            <ConnectionEdge
              key={`${connection.source}-${connection.target}-${index}`}
              sourcePos={sourcePos}
              targetPos={targetPos}
              strength={connection.strength}
              lastActive={connection.lastActive}
            />
          );
        })}
        
        {/* Grid helper */}
        <gridHelper args={[20, 20, '#1f2022', '#2d3748']} />
        
        {/* Selected agent info panel */}
        {selectedAgent && (
          <Html position={[0, -5, 0]}>
            <div className="bg-card p-4 rounded-lg shadow-lg text-card-foreground w-64">
              <h3 className="text-lg font-bold">
                {agents.find(a => a.id === selectedAgent)?.name || selectedAgent}
              </h3>
              <p className="text-sm text-muted-foreground">
                Type: {agents.find(a => a.id === selectedAgent)?.type || 'Unknown'}
              </p>
              <p className="text-sm text-muted-foreground">
                Status: {agents.find(a => a.id === selectedAgent)?.status || 'Unknown'}
              </p>
            </div>
          </Html>
        )}
      </Canvas>
    </div>
  );
};

export default AgentNetworkGraph;
