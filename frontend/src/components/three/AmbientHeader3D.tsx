import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WebGLErrorBoundary } from '@/components/three/WebGLErrorBoundary';
import { supportsWebGL } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

function AmbientGeometry() {
  const meshRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.elapsedTime;
    meshRef.current.rotation.y = Math.sin(t * 0.25) * 0.24;
    meshRef.current.rotation.x = Math.cos(t * 0.2) * 0.08;
  });

  return (
    <group ref={meshRef} position={[2.8, 0.1, -1]}>
      <mesh rotation={[0.2, 0.4, 0.1]}>
        <boxGeometry args={[1.5, 2.05, 0.22]} />
        <meshStandardMaterial color="#3457C9" wireframe transparent opacity={0.22} />
      </mesh>
      <mesh position={[0.45, -0.25, -0.4]} rotation={[-0.1, -0.35, -0.05]}>
        <boxGeometry args={[1.35, 1.85, 0.18]} />
        <meshStandardMaterial color="#F2B84B" wireframe transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

/**
 * Full-width bright Light Sky (#EEF4FF) header with subtle ambient 3D prism.
 * All text remains crisp Soft Navy (#1F2A44), flat, and effortless to read.
 */
export function AmbientHeader3D({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [webglReady, setWebglReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    setWebglReady(supportsWebGL());
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative w-full overflow-hidden border-b border-[#E6E8EF] bg-[#EEF4FF] py-12 sm:py-16 lg:py-20"
    >
      <div className="pointer-events-none absolute inset-0 editorial-dots opacity-55" aria-hidden="true" />

      {webglReady && !reducedMotion && (
        <div className="pointer-events-none absolute inset-0 opacity-90" aria-hidden="true">
          <WebGLErrorBoundary fallback={null}>
            <Canvas
              dpr={[1, 1.5]}
              frameloop={isVisible ? 'always' : 'demand'}
              camera={{ position: [0, 0, 5], fov: 40 }}
              gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
            >
              <ambientLight intensity={1.1} />
              <AmbientGeometry />
            </Canvas>
          </WebGLErrorBoundary>
        </div>
      )}

      <div className="page-shell relative z-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#DCE5FA] bg-white px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#3457C9] shadow-sm">
          {eyebrow}
        </span>
        <h1 className="mt-4 max-w-4xl font-serif text-3xl font-bold tracking-tight text-[#1F2A44] sm:text-5xl">
          {title}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#5B6578] sm:text-lg">
          {description}
        </p>
      </div>
    </section>
  );
}
