/* eslint-disable react/no-unknown-property */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const DNA_PAIRS = 20;
const PARTICLE_COUNT = 140;

function MedicalCrossCore({ paused }) {
  const groupRef = useRef(null);
  const glowRingRef = useRef(null);

  useFrame((state, delta) => {
    if (paused || !groupRef.current) return;
    const t = state.clock.getElapsedTime();
    groupRef.current.rotation.y += delta * 0.28;
    groupRef.current.position.y = Math.sin(t * 1.15) * 0.08;
    if (glowRingRef.current) {
      glowRingRef.current.rotation.z -= delta * 0.35;
      const scale = 1 + Math.sin(t * 2.2) * 0.035;
      glowRingRef.current.scale.set(scale, scale, 1);
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.1, 0]}>
      {/* Vertical bar */}
      <mesh>
        <boxGeometry args={[0.42, 1.48, 0.24]} />
        <meshStandardMaterial
          color="#00D9FF"
          emissive="#00D9FF"
          emissiveIntensity={0.65}
          metalness={0.45}
          roughness={0.2}
          transparent
          opacity={0.86}
        />
      </mesh>
      {/* Horizontal bar */}
      <mesh>
        <boxGeometry args={[1.48, 0.42, 0.24]} />
        <meshStandardMaterial
          color="#00E0C6"
          emissive="#00E0C6"
          emissiveIntensity={0.55}
          metalness={0.45}
          roughness={0.2}
          transparent
          opacity={0.86}
        />
      </mesh>
      {/* Wireframe hologram shell */}
      <mesh scale={[1.06, 1.06, 1.15]}>
        <boxGeometry args={[0.44, 1.5, 0.26]} />
        <meshBasicMaterial color="#7CEBFF" wireframe transparent opacity={0.35} />
      </mesh>
      <mesh scale={[1.06, 1.06, 1.15]}>
        <boxGeometry args={[1.5, 0.44, 0.26]} />
        <meshBasicMaterial color="#7CEBFF" wireframe transparent opacity={0.35} />
      </mesh>

      {/* Halo scanning ring around cross */}
      <mesh ref={glowRingRef} rotation={[Math.PI * 0.08, 0, 0]}>
        <torusGeometry args={[1.18, 0.016, 12, 72]} />
        <meshBasicMaterial color="#00D9FF" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

function DNAHelix({ paused }) {
  const helixRef = useRef(null);

  const rungs = useMemo(() => {
    const items = [];
    for (let i = 0; i < DNA_PAIRS; i += 1) {
      const progress = i / (DNA_PAIRS - 1);
      const y = (progress - 0.5) * 4.4;
      const angle = progress * Math.PI * 3.4;
      const radius = 1.42;
      const x1 = Math.cos(angle) * radius;
      const z1 = Math.sin(angle) * radius;
      const x2 = Math.cos(angle + Math.PI) * radius;
      const z2 = Math.sin(angle + Math.PI) * radius;
      items.push({ id: i, y, angle, x1, z1, x2, z2, length: radius * 2 });
    }
    return items;
  }, []);

  useFrame((_, delta) => {
    if (paused || !helixRef.current) return;
    helixRef.current.rotation.y += delta * 0.22;
  });

  return (
    <group ref={helixRef} rotation={[0.12, 0, -0.22]}>
      {rungs.map((r) => (
        <group key={r.id}>
          <mesh position={[r.x1, r.y, r.z1]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial
              color="#00D9FF"
              emissive="#00D9FF"
              emissiveIntensity={0.85}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[r.x2, r.y, r.z2]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial
              color="#00E0C6"
              emissive="#00E0C6"
              emissiveIntensity={0.85}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, r.y, 0]} rotation={[0, -r.angle, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, r.length, 6]} />
            <meshBasicMaterial
              color={r.id % 2 === 0 ? '#57A8FF' : '#00D9FF'}
              transparent
              opacity={0.34}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function OrbitalDataRings({ paused }) {
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);
  const ring3Ref = useRef(null);

  useFrame((state, delta) => {
    if (paused) return;
    const t = state.clock.getElapsedTime();
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.16;
      ring1Ref.current.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.4) * 0.05;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.22;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.y += delta * 0.14;
      ring3Ref.current.rotation.z += delta * 0.09;
    }
  });

  return (
    <group>
      <mesh ref={ring1Ref} rotation={[Math.PI / 2.4, 0.25, 0]}>
        <torusGeometry args={[2.18, 0.012, 10, 96]} />
        <meshBasicMaterial color="#00D9FF" transparent opacity={0.45} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[Math.PI / 1.9, -0.42, 0.3]}>
        <torusGeometry args={[2.55, 0.01, 10, 96]} />
        <meshBasicMaterial color="#57A8FF" transparent opacity={0.3} />
      </mesh>
      <mesh ref={ring3Ref} rotation={[0.45, 0.2, 0]}>
        <torusGeometry args={[1.85, 0.009, 10, 80]} />
        <meshBasicMaterial color="#00E0C6" transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function FloatingHoloPanels({ paused }) {
  const panel1 = useRef(null);
  const panel2 = useRef(null);

  useFrame((state) => {
    if (paused) return;
    const t = state.clock.getElapsedTime();
    if (panel1.current) {
      panel1.current.position.y = 1.25 + Math.sin(t * 0.9) * 0.09;
      panel1.current.rotation.y = -0.35 + Math.sin(t * 0.45) * 0.06;
    }
    if (panel2.current) {
      panel2.current.position.y = -1.15 + Math.cos(t * 0.85) * 0.09;
      panel2.current.rotation.y = 0.4 + Math.cos(t * 0.45) * 0.06;
    }
  });

  return (
    <group>
      <group ref={panel1} position={[-2.1, 1.25, -0.4]} rotation={[0.08, -0.35, 0]}>
        <mesh>
          <planeGeometry args={[1.15, 0.62]} />
          <meshBasicMaterial color="#0D1B30" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.PlaneGeometry(1.15, 0.62)]} />
          <lineBasicMaterial color="#00D9FF" transparent opacity={0.6} />
        </lineSegments>
      </group>

      <group ref={panel2} position={[2.15, -1.15, -0.3]} rotation={[-0.08, 0.4, 0]}>
        <mesh>
          <planeGeometry args={[1.2, 0.64]} />
          <meshBasicMaterial color="#0D1B30" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.PlaneGeometry(1.2, 0.64)]} />
          <lineBasicMaterial color="#00E0C6" transparent opacity={0.55} />
        </lineSegments>
      </group>
    </group>
  );
}

function NetworkParticles({ paused }) {
  const pointsRef = useRef(null);

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    const col = new Float32Array(PARTICLE_COUNT * 3);
    const c1 = new THREE.Color('#00D9FF');
    const c2 = new THREE.Color('#00E0C6');
    const c3 = new THREE.Color('#57A8FF');
    const palette = [c1, c2, c3];

    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const r = 2.1 + ((i * 37) % 100) / 38;
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = (((i * 73) % 180) - 90) * (Math.PI / 180);
      pos[i * 3] = r * Math.cos(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * 0.85;
      pos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);

      const c = palette[i % palette.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    return { positions: pos, colors: col };
  }, []);

  useFrame((_, delta) => {
    if (paused || !pointsRef.current) return;
    pointsRef.current.rotation.y += delta * 0.045;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={PARTICLE_COUNT} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={PARTICLE_COUNT} array={colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        vertexColors
        transparent
        opacity={0.78}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

function CameraRig({ pointerRef, paused }) {
  useFrame((state) => {
    if (paused) return;
    const t = state.clock.getElapsedTime();
    const targetX = (pointerRef.current?.x || 0) * 0.35 + Math.sin(t * 0.25) * 0.12;
    const targetY = (pointerRef.current?.y || 0) * 0.22 + Math.cos(t * 0.2) * 0.08;
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetX, 0.04);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetY, 0.04);
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function MedicalHologramCanvas({ compact = false, onWebGLError }) {
  const pointerRef = useRef({ x: 0, y: 0 });
  const [tabHidden, setTabHidden] = useState(
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );

  useEffect(() => {
    const onVisChange = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    pointerRef.current = { x, y };
  };

  return (
    <div
      className="w-full h-full relative"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        pointerRef.current = { x: 0, y: 0 };
      }}
      aria-hidden="true"
    >
      <Canvas
        dpr={compact ? [1, 1.25] : [1, 1.75]}
        camera={{ position: [0, 0, 6.2], fov: 44 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (ev) => {
            ev.preventDefault();
            if (onWebGLError) onWebGLError();
          });
        }}
      >
        <ambientLight intensity={0.45} color="#7CB8FF" />
        <pointLight position={[4, 4, 5]} intensity={1.8} color="#00D9FF" />
        <pointLight position={[-4, -3, 3]} intensity={1.2} color="#00E0C6" />
        <pointLight position={[0, 0, -4]} intensity={0.8} color="#57A8FF" />

        <CameraRig pointerRef={pointerRef} paused={tabHidden} />
        <DNAHelix paused={tabHidden} />
        <MedicalCrossCore paused={tabHidden} />
        <OrbitalDataRings paused={tabHidden} />
        {!compact && <FloatingHoloPanels paused={tabHidden} />}
        <NetworkParticles paused={tabHidden} />
      </Canvas>
    </div>
  );
}
