"use client";

import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';

// Define GMK Architect colors
const architectDark = '#1f2022'; // Background
const architectLight = '#f6f5f5'; // Text/Accents
const architectAccent = '#7ebab5'; // Primary Accent

const NetworkPage: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    // Basic Three.js setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(architectDark); // Use GMK dark color for background

    const camera = new THREE.PerspectiveCamera(75, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    mountRef.current.appendChild(renderer.domElement);

    // Placeholder for 3D Network Visualization
    const geometry = new THREE.BoxGeometry();
    // Use GMK accent color for the placeholder material
    const material = new THREE.MeshBasicMaterial({ color: architectAccent });
    const cube = new THREE.Mesh(geometry, material);
    scene.add(cube);

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);
      cube.rotation.x += 0.01;
      cube.rotation.y += 0.01;
      renderer.render(scene, camera);
    };
    animate();

    // Handle window resize
    const handleResize = () => {
      if (mountRef.current) {
        camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
      }
    };
    window.addEventListener('resize', handleResize);

    // Cleanup function
    return () => {
      window.removeEventListener('resize', handleResize);
      if (mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Basic Neoglassmorphism card style suggestion
  const cardStyle: React.CSSProperties = {
    background: 'rgba(31, 32, 34, 0.5)', // Semi-transparent dark background
    backdropFilter: 'blur(10px)', // Blur effect for glassmorphism
    border: `1px solid ${architectAccent}40`, // Subtle border using accent color with alpha
    borderRadius: '15px', // Rounded corners
    padding: '20px',
    boxShadow: '5px 5px 15px rgba(0, 0, 0, 0.2), -5px -5px 15px rgba(126, 186, 181, 0.1)', // Soft shadows, incorporating accent color
    color: architectLight, // Use light color for text
  };

  return (
    <div className="h-full w-full flex flex-col p-4 md:p-6" style={{ backgroundColor: architectDark }}>
      <h1 className="text-2xl font-bold mb-4" style={{ color: architectAccent }}>
        Network Visualization
      </h1>
      <div style={cardStyle} className="flex-grow">
        {/* Placeholder for filter options */}
        <div className="mb-4 flex space-x-2">
          <button className="px-3 py-1 rounded" style={{ backgroundColor: architectAccent, color: architectDark }}>Filter 1</button>
          <button className="px-3 py-1 rounded" style={{ backgroundColor: architectAccent, color: architectDark }}>Filter 2</button>
        </div>
        {/* Mount point for Three.js canvas */}
        <div ref={mountRef} className="h-[calc(100%-50px)] w-full"></div>
      </div>
    </div>
  );
};

export default NetworkPage;
