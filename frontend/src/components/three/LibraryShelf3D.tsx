import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Book3D } from '@/components/three/Book3D';
import { createWoodShelfTexture } from '@/components/three/coverTexture';
import { WebGLErrorBoundary } from '@/components/three/WebGLErrorBoundary';
import { BookCover2D } from '@/components/books/BookCover2D';
import { supportsWebGL } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { useIsTouchDevice } from '@/hooks/useIsTouchDevice';
import type { LibraryItem } from '@/services/marketplaceService';

interface LibraryShelf3DProps {
  items: LibraryItem[];
  selectedBookId: string | null;
  onSelect: (item: LibraryItem) => void;
}

function ShelfBookSlot({
  item,
  index,
  total,
  isSelected,
  reducedMotion,
  onSelect,
}: {
  item: LibraryItem;
  index: number;
  total: number;
  isSelected: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const spacing = 2.45;
  const xPos = (index - (total - 1) / 2) * spacing;

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const targetY = isSelected ? 0.28 : 0.06;
    const targetZ = isSelected ? 0.6 : 0;
    const targetRotY = isSelected ? -0.18 : -0.32;

    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, 5 * dt);
    groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, 5 * dt);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 5 * dt);
  });

  return (
    <group ref={groupRef} position={[xPos, reducedMotion ? 0.06 : 2.1, 0]}>
      <Book3D
        title={item.title}
        subtitle={item.subtitle ?? undefined}
        author={item.author_name}
        category={item.category_name}
        coverImageUrl={item.cover_image_url}
        accentColor={item.accent_color || '#F2B84B'}
        scale={0.8}
        floatIntensity={0}
        interactiveHover
        onClick={onSelect}
      />
    </group>
  );
}

/**
 * Bright Daylight 3D Personal Bookshelf loaded from real user library entitlements.
 */
export function LibraryShelf3D({ items, selectedBookId, onSelect }: LibraryShelf3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [webglReady, setWebglReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const isTouch = useIsTouchDevice();
  const woodTexture = useMemo(() => createWoodShelfTexture(), []);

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

  const displayed = items.slice(0, 5);
  const shelfWidth = Math.max(5.5, displayed.length * 2.7 + 1.8);

  const fallback = (
    <div className="flex flex-wrap justify-center gap-5 p-6">
      {displayed.map((item) => (
        <button
          key={item.book_id}
          type="button"
          onClick={() => onSelect(item)}
          className={`w-36 rounded-xl transition-transform hover:-translate-y-1 ${
            selectedBookId === item.book_id ? 'ring-2 ring-[#3457C9]' : ''
          }`}
        >
          <BookCover2D
            title={item.title}
            author={item.author_name}
            category={item.category_name}
            coverImageUrl={item.cover_image_url}
            compact
          />
        </button>
      ))}
    </div>
  );

  if (!webglReady) {
    return (
      <div className="rounded-3xl border border-[#E6E8EF] bg-[#EEF4FF]/65">{fallback}</div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[320px] w-full overflow-hidden rounded-3xl border border-[#E6E8EF] bg-gradient-to-br from-[#EEF4FF] via-[#FFFDF8] to-[#E8F7F0]/60 sm:h-[380px]"
      aria-label="Interactive 3D personal library bookshelf"
    >
      <WebGLErrorBoundary fallback={fallback}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          frameloop={isVisible ? 'always' : 'demand'}
          camera={{ position: [0, 0.35, Math.max(6.2, displayed.length * 1.35 + 4.4)], fov: 36 }}
          gl={{ antialias: true, alpha: true }}
        >
          <hemisphereLight args={['#EEF4FF', '#FFF6E8', 1.2]} />
          <directionalLight
            position={[4, 7, 6]}
            intensity={1.55}
            color="#FFFDF8"
            castShadow
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
          />
          <directionalLight position={[-4, 3, 4]} intensity={0.6} color="#DBEAFE" />

          <Suspense fallback={null}>
            {displayed.map((item, idx) => (
              <ShelfBookSlot
                key={item.book_id}
                item={item}
                index={idx}
                total={displayed.length}
                isSelected={selectedBookId === item.book_id}
                reducedMotion={reducedMotion}
                onSelect={() => onSelect(item)}
              />
            ))}

            {/* Warm Wooden Bookshelf */}
            <mesh position={[0, -1.2, 0]} receiveShadow>
              <boxGeometry args={[shelfWidth, 0.16, 1.9]} />
              <meshStandardMaterial map={woodTexture} roughness={0.62} metalness={0.04} />
            </mesh>
            <mesh position={[0, -1.12, 0.95]}>
              <boxGeometry args={[shelfWidth, 0.025, 0.03]} />
              <meshStandardMaterial color="#F2B84B" metalness={0.45} roughness={0.3} />
            </mesh>

            <ContactShadows
              position={[0, -1.12, 0]}
              opacity={0.22}
              scale={10}
              blur={2.4}
              far={3}
              frames={1}
              resolution={256}
              color="#1F2A44"
            />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              minPolarAngle={Math.PI / 2.8}
              maxPolarAngle={Math.PI / 1.9}
              minAzimuthAngle={-0.5}
              maxAzimuthAngle={0.5}
            />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>

      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
        <span className="rounded-full border border-[#E6E8EF] bg-white/95 px-3.5 py-1 text-[11px] font-medium text-[#5B6578] shadow-sm">
          {isTouch
            ? 'Swipe to rotate · Tap a book on your shelf to read'
            : 'Drag to rotate · Click a book on your shelf to read'}
        </span>
      </div>
    </div>
  );
}
