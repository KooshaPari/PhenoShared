import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef, useState, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, Html } from "@react-three/drei";
import * as THREE from "three";
// Node component representing an agent
const AgentNode = ({ agent, position, selected, onClick }) => {
    const meshRef = useRef(null);
    // Determine color based on agent type and status
    let color;
    if (agent.status === "offline") {
        color = "#64748b"; // Gray for offline agents
    }
    else if (agent.type === "gpt") {
        color = "#38bdf8"; // Blue for GPT
    }
    else if (agent.type === "gemini") {
        color = "#a5b4fc"; // Purple for Gemini
    }
    else {
        color = "#7ebab5"; // Default teal color (for Claude and others)
    }
    // Pulse animation for selected node
    useFrame((stateObj) => {
        if (!meshRef.current)
            return;
        if (selected) {
            const scale = 1 + Math.sin(stateObj.clock.getElapsedTime() * 3) * 0.1;
            meshRef.current.scale.set(scale, scale, scale);
        }
        else {
            meshRef.current.scale.set(1, 1, 1);
        }
    });
    return (_jsxs("group", { position: position, children: [_jsxs("mesh", { ref: meshRef, onClick: onClick, children: [_jsx("sphereGeometry", { args: [0.5, 32, 32] }), _jsx("meshStandardMaterial", { color: color })] }), _jsx(Text, { position: [0, 0.8, 0], fontSize: 0.3, color: '#f6f5f5', anchorX: 'center', anchorY: 'middle', outlineWidth: 0.02, outlineColor: '#1f2022', children: agent.name || agent.id })] }));
};
// Edge component representing a connection between agents
const ConnectionEdge = ({ sourcePos, targetPos, strength, lastActive }) => {
    const lineRef = useRef(null);
    const particleRef = useRef(null);
    const [particlePos, setParticlePos] = useState([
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
    useFrame((stateObj) => {
        if (!particleRef.current || !isActive)
            return;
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
            const material = lineRef.current.material;
            material.opacity = 0.5 + Math.sin(stateObj?.clock?.getElapsedTime() * 5 || 0) * 0.5;
        }
    });
    // Line color based on connection strength
    const color = isActive ? "#7ebab5" : "#64748b";
    const opacity = isActive ? 0.8 : 0.3;
    const lineWidth = Math.max(1, strength * 3);
    return (_jsxs("group", { children: [_jsx("primitive", { object: new THREE.Line(new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(...sourcePos),
                    new THREE.Vector3(...targetPos)
                ]), new THREE.LineBasicMaterial({
                    color: color,
                    opacity: opacity,
                    transparent: true,
                    linewidth: lineWidth
                })), ref: lineRef }), isActive && (_jsxs("mesh", { ref: particleRef, position: particlePos, children: [_jsx("sphereGeometry", { args: [0.1, 16, 16] }), _jsx("meshBasicMaterial", { color: '#f6f5f5' })] }))] }));
};
// Main component
const AgentNetworkGraph = ({ agents, connections, }) => {
    const [selectedAgent, setSelectedAgent] = useState(null);
    const [agentPositions, setAgentPositions] = useState({});
    // Initialize agent positions in a circle
    useEffect(() => {
        const positions = {};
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
    return (_jsx("div", { className: 'w-full h-[600px] bg-background rounded-lg overflow-hidden', children: _jsxs(Canvas, { camera: { position: [0, 10, 15], fov: 60 }, children: [_jsx("ambientLight", { intensity: 0.5 }), _jsx("pointLight", { position: [10, 10, 10], intensity: 1 }), _jsx(OrbitControls, {}), agents.map((agent) => {
                    const position = agentPositions[agent.id] || [0, 0, 0];
                    return (_jsx(AgentNode, { agent: agent, position: position, selected: selectedAgent === agent.id, onClick: () => setSelectedAgent(agent.id === selectedAgent ? null : agent.id) }, agent.id));
                }), connections.map((connection, index) => {
                    const sourcePos = agentPositions[connection.source] || [0, 0, 0];
                    const targetPos = agentPositions[connection.target] || [0, 0, 0];
                    return (_jsx(ConnectionEdge, { sourcePos: sourcePos, targetPos: targetPos, strength: connection.strength, lastActive: connection.lastActive }, `${connection.source}-${connection.target}-${index}`));
                }), _jsx("gridHelper", { args: [20, 20, "#1f2022", "#2d3748"] }), selectedAgent && (_jsx(Html, { position: [0, -5, 0], children: _jsxs("div", { className: 'bg-card p-4 rounded-lg shadow-lg text-card-foreground w-64', children: [_jsx("h3", { className: 'text-lg font-bold', children: agents.find((a) => a.id === selectedAgent)?.name ||
                                    selectedAgent }), _jsxs("p", { className: 'text-sm text-muted-foreground', children: ["Type:", " ", agents.find((a) => a.id === selectedAgent)?.type || "Unknown"] }), _jsxs("p", { className: 'text-sm text-muted-foreground', children: ["Status:", " ", agents.find((a) => a.id === selectedAgent)?.status ||
                                        "Unknown"] })] }) }))] }) }));
};
export default AgentNetworkGraph;
