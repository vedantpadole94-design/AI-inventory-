/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/components/three/SupplyChainGlobe.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Interactive 3D Supply Chain Network Globe (React Three Fiber)
 * WHY: Renders an enterprise 3D global logistics sphere with orbital
 *      supplier nodes, connected arcs, and smooth rotational physics.
 * USED BY: Dashboard hero banner, Risk overview
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Component Definition
// ═══════════════════════════════════════════════════════════════════

import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Float, Sphere } from '@react-three/drei';
import * as THREE from 'three';

// Global supplier coordinates mapped to 3D sphere surface
const supplierNodes = [
  { name: 'Apex Silicon (TW)', pos: [1.2, 0.5, 1.4], color: '#4F46E5', tier: 'Tier 1' },
  { name: 'Nordic Metals (SE)', pos: [0.2, 1.8, 0.4], color: '#059669', tier: 'Tier 1' },
  { name: 'Shenzhen Optics (CN)', pos: [1.4, 0.2, 1.3], color: '#2563EB', tier: 'Tier 2' },
  { name: 'Bavarian Motors (DE)', pos: [-0.2, 1.6, 0.8], color: '#4F46E5', tier: 'Tier 1' },
  { name: 'Pacific Polymers (VN)', pos: [1.3, -0.4, 1.3], color: '#E11D48', tier: 'Tier 2' },
  { name: 'Solaria Elements (AU)', pos: [1.1, -1.3, 0.9], color: '#D97706', tier: 'Tier 2' },
];

const NetworkSphere = () => {
  const groupRef = useRef<THREE.Group>(null);

  // Smooth continuous rotation at 60fps
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.12;
      groupRef.current.rotation.x = Math.sin(Date.now() * 0.0004) * 0.08;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Central Wireframe Globe */}
      <Sphere args={[2.0, 32, 32]}>
        <meshStandardMaterial
          color="#EEF2FF"
          wireframe
          transparent
          opacity={0.35}
          roughness={0.4}
        />
      </Sphere>

      {/* Inner subtle core sphere */}
      <Sphere args={[1.95, 32, 32]}>
        <meshStandardMaterial
          color="#FAFAF9"
          roughness={0.9}
          metalness={0.1}
        />
      </Sphere>

      {/* Orbital ring */}
      <mesh rotation={[Math.PI / 3, 0, 0]}>
        <torusGeometry args={[2.4, 0.012, 16, 100]} />
        <meshBasicMaterial color="#4F46E5" transparent opacity={0.4} />
      </mesh>

      <mesh rotation={[-Math.PI / 4, Math.PI / 4, 0]}>
        <torusGeometry args={[2.3, 0.008, 16, 100]} />
        <meshBasicMaterial color="#059669" transparent opacity={0.3} />
      </mesh>

      {/* Supplier Nodes */}
      {supplierNodes.map((node, idx) => (
        <group key={idx} position={node.pos as [number, number, number]}>
          <mesh>
            <sphereGeometry args={[0.08, 16, 16]} />
            <meshStandardMaterial color={node.color} emissive={node.color} emissiveIntensity={0.6} />
          </mesh>
          {/* Subtle pulse halo */}
          <mesh>
            <sphereGeometry args={[0.13, 16, 16]} />
            <meshBasicMaterial color={node.color} transparent opacity={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const SupplyChainGlobe: React.FC<{ className?: string }> = ({ className = "h-72 w-full" }) => {
  return (
    <div className={`relative ${className}`}>
      <Canvas
        camera={{ position: [0, 0, 5.2], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[10, 10, 5]} intensity={1.5} />
        <pointLight position={[-10, -10, -5]} intensity={0.5} />
        <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.3}>
          <NetworkSphere />
        </Float>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={false}
          rotateSpeed={0.6}
        />
      </Canvas>
      <div className="absolute bottom-2 right-3 pointer-events-none text-[10px] font-mono text-zinc-400 bg-white/80 backdrop-blur-xs px-2 py-0.5 rounded border border-zinc-200">
        3D Live Network Topology
      </div>
    </div>
  );
};
