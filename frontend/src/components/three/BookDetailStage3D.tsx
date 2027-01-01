import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Book3D } from '@/components/three/Book3D';
import { WebGLErrorBoundary } from '@/components/three/WebGLErrorBoundary';
import { BookCover2D } from '@/components/books/BookCover2D';
import { supportsWebGL } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { useIsTouchDevice } from '@/hooks/useIsTouchDevice';
import type { Book } from '@/types/book';

interface BookDetailStage3DProps {
  book: Book;
  isOpen: boolean;
  flatView: boolean;
  onToggleOpen?: () => void;
}

function InteractiveBookActor({
  book,
  isOpen,
  reducedMotion,
  onToggleOpen,
}: {
  book: Book;
  isOpen: boolean;
  reducedMotion: boolean;
  onToggleOpen?: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const targetRotY = isOpen ? 0.14 : -0.32;
    const targetRotX = isOpen ? 0.06 : 0.04;
    const targetPosX = isOpen ? 0.42 : 0;
    const targetPosY = isOpen ? 0.08 : 0.02;
    const targetCamZ = isOpen ? 7.6 : 6.4;

    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 4.5 * dt);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, 4.5 * dt);
    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetPosX, 4.5 * dt);
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetPosY, 4.5 * dt);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetCamZ, 4.0 * dt);
  });

  return (
    <group ref={groupRef}>
      <Book3D
        title={book.title}
        subtitle={book.subtitle}
        author={book.authorName}
        category={book.category.name}
        edition={book.editionLabel}
        coverImageUrl={book.coverImageUrl}
        variant="flagship"
        scale={0.96}
        openProgress={isOpen ? 1 : 0}
        floatIntensity={reducedMotion || isOpen ? 0 : 0.05}
        floatSpeed={1.0}
        interactiveHover
        onClick={onToggleOpen}
      />
    </group>
  );
}

export function BookDetailStage3D({
  book,
  isOpen,
  flatView,
  onToggleOpen,
}: BookDetailStage3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [webglReady, setWebglReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const isTouch = useIsTouchDevice();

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

  const fallback = (
    <div className="flex h-full w-full items-center justify-center p-6">
      <div className="w-56 sm:w-64">
        <BookCover2D
          title={book.title}
          subtitle={book.subtitle}
          author={book.authorName}
          category={book.category.name}
          coverImageUrl={book.coverImageUrl}
        />
      </div>
    </div>
  );

  if (flatView || !webglReady) {
    return (
      <div className="relative flex min-h-[290px] items-center justify-center rounded-3xl border border-[#E6E8EF] bg-[#EEF4FF]/70 p-5 min-[390px]:min-h-[340px] sm:min-h-[450px]">
        {fallback}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[290px] w-full overflow-hidden rounded-3xl border border-[#E6E8EF] bg-gradient-to-br from-[#EEF4FF] via-[#FFFDF8] to-[#F1EDFF]/60 min-[390px]:h-[340px] sm:h-[470px]"
      aria-label={`Interactive 3D model of ${book.title}`}
    >
      <WebGLErrorBoundary fallback={fallback}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          frameloop={isVisible ? 'always' : 'demand'}
          camera={{ position: [0, 0.18, isOpen ? 7.6 : 6.4], fov: 36 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <hemisphereLight args={['#EEF4FF', '#FFF6E8', 1.2]} />
          <directionalLight
            position={[4, 7, 7]}
            intensity={1.55}
            color="#FFFDF8"
            castShadow
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
          />
          <directionalLight position={[-5, 3, 5]} intensity={0.6} color="#E0ECFF" />

          <Suspense fallback={null}>
            <InteractiveBookActor
              book={book}
              isOpen={isOpen}
              reducedMotion={reducedMotion}
              onToggleOpen={onToggleOpen}
            />
            <ContactShadows
              position={[0, -1.9, 0]}
              opacity={0.22}
              scale={7}
              blur={2.4}
              far={4}
              frames={1}
              resolution={256}
              color="#1F2A44"
            />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              minPolarAngle={Math.PI / 3}
              maxPolarAngle={Math.PI / 1.75}
              dampingFactor={0.07}
            />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
        <span className="inline-flex max-w-full items-center gap-2 truncate rounded-full border border-[#E6E8EF] bg-white/95 px-3 py-1 text-[11px] font-medium text-[#5B6578] shadow-sm">
          <span className="truncate">
            {isTouch
              ? `Swipe to rotate · Tap book to ${isOpen ? 'close' : 'open'}`
              : `Drag to rotate · Click book to ${isOpen ? 'close' : 'open'}`}
          </span>
        </span>
      </div>
    </div>
  );
}
