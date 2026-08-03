import { Canvas } from "@react-three/fiber";
import { Float, OrbitControls, Sparkles, Torus } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, Suspense } from "react";
import type { Group, Mesh, MeshStandardMaterial } from "three";

const STAGE_COLORS = ["#60a5fa", "#38bdf8", "#22d3ee", "#a78bfa", "#f472b6"];

function Core({ stage, energy, speaking }: { stage: number; energy: number; speaking: boolean }) {
  const core = useRef<Mesh>(null);
  const shell = useRef<Mesh>(null);
  const rings = useRef<Group>(null);
  const color = STAGE_COLORS[Math.min(stage, STAGE_COLORS.length) - 1] ?? STAGE_COLORS[0];

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (core.current) {
      const pulse = speaking ? 1 + Math.sin(t * 12) * 0.06 : 1 + Math.sin(t * 2) * 0.025;
      core.current.scale.setScalar(pulse);
      const mat = core.current.material as MeshStandardMaterial;
      mat.emissiveIntensity = (speaking ? 2.6 : 1.4) + Math.sin(t * 3) * 0.25;
    }
    if (shell.current) {
      shell.current.rotation.y += delta * 0.18;
      shell.current.rotation.x += delta * 0.06;
    }
    if (rings.current) {
      rings.current.rotation.z += delta * (0.15 + energy / 400);
      rings.current.rotation.y += delta * 0.1;
    }
  });

  return (
    <group>
      {/* inner mind */}
      <mesh ref={core}>
        <icosahedronGeometry args={[0.78, 4]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} roughness={0.2} />
      </mesh>

      {/* neural shell */}
      <mesh ref={shell}>
        <icosahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial color={color} wireframe transparent opacity={0.45} />
      </mesh>

      {/* orbital knowledge rings — one per evolution stage */}
      <group ref={rings}>
        {Array.from({ length: Math.max(1, stage) }).map((_, i) => (
          <Torus
            key={i}
            args={[1.7 + i * 0.28, 0.012, 12, 96]}
            rotation={[Math.PI / 2 + i * 0.5, i * 0.7, 0]}
          >
            <meshStandardMaterial
              color={STAGE_COLORS[i] ?? color}
              emissive={STAGE_COLORS[i] ?? color}
              emissiveIntensity={1.1}
              transparent
              opacity={0.8}
            />
          </Torus>
        ))}
      </group>
    </group>
  );
}

function Satellites({ count, color }: { count: number; color: string }) {
  const group = useRef<Group>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        r: 2.3 + (i % 3) * 0.35,
        speed: 0.25 + ((i * 37) % 40) / 100,
        y: ((i % 5) - 2) * 0.32,
        phase: (i * Math.PI * 2) / Math.max(count, 1),
      })),
    [count],
  );

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    group.current.children.forEach((child, i) => {
      const s = seeds[i];
      if (!s) return;
      child.position.set(
        Math.cos(t * s.speed + s.phase) * s.r,
        s.y + Math.sin(t * s.speed * 1.3 + s.phase) * 0.18,
        Math.sin(t * s.speed + s.phase) * s.r,
      );
    });
  });

  return (
    <group ref={group}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} />
        </mesh>
      ))}
    </group>
  );
}

export interface TwinAvatarProps {
  stage: number;
  energy: number;
  speaking?: boolean;
  /** number of orbiting knowledge motes — e.g. mastered topics */
  satellites?: number;
  className?: string;
}

export function TwinAvatar({
  stage,
  energy,
  speaking = false,
  satellites = 10,
  className,
}: TwinAvatarProps) {
  const color = STAGE_COLORS[Math.min(stage, STAGE_COLORS.length) - 1] ?? STAGE_COLORS[0];
  return (
    <div className={className}>
      <Canvas camera={{ position: [0, 0.8, 5.2], fov: 45 }} dpr={[1, 1.8]}>
        <color attach="background" args={["#060a18"]} />
        <fog attach="fog" args={["#060a18", 6, 13]} />
        <ambientLight intensity={0.4} />
        <pointLight position={[3, 3, 4]} intensity={40} color={color} />
        <pointLight position={[-4, -2, -3]} intensity={20} color="#7dd3fc" />
        <Suspense fallback={null}>
          <Float speed={1.4} rotationIntensity={0.35} floatIntensity={0.5}>
            <Core stage={stage} energy={energy} speaking={speaking} />
          </Float>
          <Satellites count={Math.max(3, Math.min(24, satellites))} color={color} />
          <Sparkles count={70} scale={7} size={2.2} speed={0.3} opacity={0.5} color={color} />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.5} />
      </Canvas>
    </div>
  );
}

export default TwinAvatar;
