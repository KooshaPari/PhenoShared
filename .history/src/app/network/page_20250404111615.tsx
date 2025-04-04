"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Scene, Color, PerspectiveCamera, WebGLRenderer, AmbientLight, DirectionalLight, SphereGeometry, MeshPhongMaterial, Mesh, Vector3, Line, BufferGeometry, LineBasicMaterial, Material } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

// Mock data for agents
const mockAgents = [
  { id: 'agent-1', name: 'Research Agent', type: 'researcher', status: 'active', connections: ['agent-2', 'agent-3'] },
  { id: 'agent-2', name: 'Developer Agent', type: 'developer', status: 'active', connections: ['agent-1', 'agent-4'] },
  { id: 'agent-3', name: 'QA Agent', type: 'qa', status: 'active', connections: ['agent-1', 'agent-5'] },
  { id: 'agent-4', name: 'Writer Agent', type: 'writer', status: 'idle', connections: ['agent-2'] },
  { id: 'agent-5', name: 'Manager Agent', type: 'manager', status: 'active', connections: ['agent-3'] },
];

// Agent type to color mapping
const typeColors = {
  researcher: 0x7ebab5, // Primary color
  developer: 0x6c5ce7,
  qa: 0xfdcb6e,
  writer: 0x00b894,
  manager: 0xe84393,
  default: 0xb2bec3,
};

export default function NetworkPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [animateEdges, setAnimateEdges] = useState(true);
  const [layout, setLayout] = useState('force');
  const [filterType, setFilterType] = useState('all');
  
  useEffect(() => {
    if (!containerRef.current) return;
    
    // Initialize Three.js scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f2022);
    
    // Set up camera
    const camera = new THREE.PerspectiveCamera(
      75,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      1000
    );
    camera.position.z = 15;
    
    // Set up renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    containerRef.current.appendChild(renderer.domElement);
    
    // Add orbit controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    
    // Add ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    
    // Add directional light
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight.position.set(0, 10, 10);
    scene.add(directionalLight);
    
    // Filter agents based on selected type
    const filteredAgents = filterType === 'all' 
      ? mockAgents 
      : mockAgents.filter(agent => agent.type === filterType);
    
    // Create nodes (agents)
    const nodes: { [key: string]: THREE.Mesh } = {};
    const nodePositions: { [key: string]: THREE.Vector3 } = {};
    const nodeLabels: { [key: string]: HTMLDivElement } = {};
    
    filteredAgents.forEach((agent, index) => {
      // Create sphere for agent
      const geometry = new THREE.SphereGeometry(1, 32, 32);
      const material = new THREE.MeshPhongMaterial({
        color: typeColors[agent.type as keyof typeof typeColors] || typeColors.default,
        emissive: 0x111111,
        specular: 0xffffff,
        shininess: 30,
        transparent: true,
        opacity: agent.status === 'active' ? 1 : 0.5,
      });
      
      const mesh = new THREE.Mesh(geometry, material);
      
      // Position based on layout
      if (layout === 'force') {
        // Simple force-directed layout (just for demo)
        const angle = (index / filteredAgents.length) * Math.PI * 2;
        const radius = 8;
        mesh.position.x = Math.cos(angle) * radius;
        mesh.position.y = Math.sin(angle) * radius;
        mesh.position.z = 0;
      } else if (layout === 'circular') {
        // Circular layout
        const angle = (index / filteredAgents.length) * Math.PI * 2;
        const radius = 8;
        mesh.position.x = Math.cos(angle) * radius;
        mesh.position.y = Math.sin(angle) * radius;
        mesh.position.z = 0;
      } else if (layout === 'hierarchical') {
        // Simple hierarchical layout (just for demo)
        const level = agent.type === 'manager' ? 0 : 1;
        const xSpacing = 4;
        const ySpacing = 6;
        mesh.position.x = (index % 3) * xSpacing - xSpacing * 2;
        mesh.position.y = level * ySpacing - ySpacing / 2;
        mesh.position.z = 0;
      }
      
      // Highlight selected agent
      if (agent.id === selectedAgent) {
        material.emissive = new THREE.Color(0x7ebab5);
        material.emissiveIntensity = 0.5;
        mesh.scale.set(1.2, 1.2, 1.2);
      }
      
      scene.add(mesh);
      nodes[agent.id] = mesh;
      nodePositions[agent.id] = mesh.position.clone();
      
      // Create HTML label
      if (showLabels) {
        const labelDiv = document.createElement('div');
        labelDiv.className = 'absolute pointer-events-none bg-[#1f2022]/80 text-[#f6f5f5] px-2 py-1 rounded text-xs';
        labelDiv.textContent = agent.name;
        labelDiv.style.display = 'none';
        document.body.appendChild(labelDiv);
        nodeLabels[agent.id] = labelDiv;
      }
    });
    
    // Create edges (connections)
    const edges: THREE.Line[] = [];
    const edgeGeometries: THREE.BufferGeometry[] = [];
    
    filteredAgents.forEach(agent => {
      agent.connections.forEach(targetId => {
        // Check if target agent is in the filtered list
        if (nodes[targetId]) {
          const sourcePos = nodePositions[agent.id];
          const targetPos = nodePositions[targetId];
          
          if (sourcePos && targetPos) {
            // Create line for connection
            const points = [
              new THREE.Vector3(sourcePos.x, sourcePos.y, sourcePos.z),
              new THREE.Vector3(targetPos.x, targetPos.y, targetPos.z),
            ];
            
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const material = new THREE.LineBasicMaterial({
              color: 0x7ebab5,
              transparent: true,
              opacity: 0.5,
            });
            
            const line = new THREE.Line(geometry, material);
            scene.add(line);
            edges.push(line);
            edgeGeometries.push(geometry);
          }
        }
      });
    });
    
    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);
      
      // Update controls
      controls.update();
      
      // Animate edges if enabled
      if (animateEdges) {
        const time = Date.now() * 0.001;
        
        edges.forEach((edge, index) => {
          const material = edge.material as THREE.LineBasicMaterial;
          material.opacity = 0.3 + Math.sin(time + index) * 0.2;
        });
      }
      
      // Update HTML labels
      if (showLabels) {
        Object.keys(nodeLabels).forEach(agentId => {
          const mesh = nodes[agentId];
          if (mesh) {
            const position = mesh.position.clone();
            position.project(camera);
            
            const x = (position.x * 0.5 + 0.5) * containerRef.current!.clientWidth;
            const y = (1 - (position.y * 0.5 + 0.5)) * containerRef.current!.clientHeight;
            
            const label = nodeLabels[agentId];
            label.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
            label.style.display = 'block';
          }
        });
      }
      
      renderer.render(scene, camera);
    };
    
    animate();
    
    // Handle window resize
    const handleResize = () => {
      if (!containerRef.current) return;
      
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };
    
    window.addEventListener('resize', handleResize);
    
    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      
      // Remove HTML labels
      Object.values(nodeLabels).forEach(label => {
        document.body.removeChild(label);
      });
      
      // Dispose geometries and materials
      Object.values(nodes).forEach(node => {
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
      });
      
      edges.forEach(edge => {
        edge.geometry.dispose();
        (edge.material as THREE.Material).dispose();
      });
      
      // Remove renderer
      if (containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
      
      renderer.dispose();
    };
  }, [selectedAgent, showLabels, animateEdges, layout, filterType]);
  
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-[#7ebab5]">Agent Network</h1>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Label htmlFor="show-labels" className="text-sm">Show Labels</Label>
            <Switch
              id="show-labels"
              checked={showLabels}
              onCheckedChange={setShowLabels}
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <Label htmlFor="animate-edges" className="text-sm">Animate Edges</Label>
            <Switch
              id="animate-edges"
              checked={animateEdges}
              onCheckedChange={setAnimateEdges}
            />
          </div>
          
          <Select value={layout} onValueChange={setLayout}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Layout" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="force">Force</SelectItem>
              <SelectItem value="circular">Circular</SelectItem>
              <SelectItem value="hierarchical">Hierarchical</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="researcher">Researchers</SelectItem>
              <SelectItem value="developer">Developers</SelectItem>
              <SelectItem value="qa">QA</SelectItem>
              <SelectItem value="writer">Writers</SelectItem>
              <SelectItem value="manager">Managers</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      <div className="grid grid-cols-4 gap-6">
        <div className="col-span-3">
          <Card className="h-[calc(100vh-12rem)] overflow-hidden">
            <div ref={containerRef} className="w-full h-full relative" />
          </Card>
        </div>
        
        <div className="col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Agent Details</CardTitle>
              <CardDescription>
                {selectedAgent 
                  ? `Information about ${mockAgents.find(a => a.id === selectedAgent)?.name}`
                  : 'Select an agent to view details'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedAgent ? (
                <div className="space-y-4">
                  <div>
                    <span className="text-sm text-[#f6f5f5]/50">Name:</span>
                    <div className="font-medium">{mockAgents.find(a => a.id === selectedAgent)?.name}</div>
                  </div>
                  <div>
                    <span className="text-sm text-[#f6f5f5]/50">Type:</span>
                    <div className="font-medium capitalize">{mockAgents.find(a => a.id === selectedAgent)?.type}</div>
                  </div>
                  <div>
                    <span className="text-sm text-[#f6f5f5]/50">Status:</span>
                    <div className="font-medium capitalize">{mockAgents.find(a => a.id === selectedAgent)?.status}</div>
                  </div>
                  <div>
                    <span className="text-sm text-[#f6f5f5]/50">Connections:</span>
                    <div className="font-medium">
                      {mockAgents.find(a => a.id === selectedAgent)?.connections.length || 0} agents
                    </div>
                  </div>
                  
                  <Button className="w-full mt-4 bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90">
                    View Agent Profile
                  </Button>
                </div>
              ) : (
                <div className="text-center py-6 text-[#f6f5f5]/50">
                  Click on an agent in the network to view details
                </div>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>Network Statistics</CardTitle>
              <CardDescription>
                Overview of the agent network
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <span className="text-sm text-[#f6f5f5]/50">Total Agents:</span>
                  <div className="font-medium">{mockAgents.length}</div>
                </div>
                <div>
                  <span className="text-sm text-[#f6f5f5]/50">Active Agents:</span>
                  <div className="font-medium">{mockAgents.filter(a => a.status === 'active').length}</div>
                </div>
                <div>
                  <span className="text-sm text-[#f6f5f5]/50">Total Connections:</span>
                  <div className="font-medium">
                    {mockAgents.reduce((sum, agent) => sum + agent.connections.length, 0) / 2}
                  </div>
                </div>
                <div>
                  <span className="text-sm text-[#f6f5f5]/50">Network Density:</span>
                  <div className="font-medium">
                    {(mockAgents.reduce((sum, agent) => sum + agent.connections.length, 0) / 
                      (mockAgents.length * (mockAgents.length - 1))).toFixed(2)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
