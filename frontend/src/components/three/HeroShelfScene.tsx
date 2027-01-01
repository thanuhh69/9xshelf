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
import type { Book } from '@/types/book';

interface HeroShelfSceneProps {
  featuredBook: Book;
  onSelectFeaturedBook?: () => void;
}

function HeroBookStack({
  book,
  reducedMotion,
  onSelectFeaturedBook,
}: {
  book: Book;
  reducedMotion: boolean;
  onSelectFeaturedBook?: () => void;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const scrollProgress = useRef(0);
  const woodTexture = useMemo(() => createWoodShelfTexture(), []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const handleScroll = () => {
      scrollProgress.current = Math.min(window.scrollY / 700, 1);
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useFrame((_, delta) => {
    if (!rigRef.current) return;
    const dt = Math.min(delta, 0.05);
    const s = scrollProgress.current;

    const targetRotY = reducedMotion ? -0.22 : -0.24 + pointer.current.x * 0.12 + s * 0.2;
    const targetRotX = reducedMotion ? 0.05 : 0.05 - pointer.current.y * 0.05 + s * 0.06;
    const targetPosY = 0.08 - s * 0.15;

    rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, targetRotY, 4 * dt);
    rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, targetRotX, 4 * dt);
    rigRef.current.position.y = THREE.MathUtils.lerp(rigRef.current.position.y, targetPosY, 4 * dt);
  });

  return (
    <group ref={rigRef} position={[0, 0.08, 0]}>
      {/* Flagship Launch Volume standing prominently above the stacked base */}
      <Book3D
        title={book.title}
        subtitle={book.subtitle}
        author={book.authorName}
        category={book.category.name}
        edition={book.editionLabel}
        coverImageUrl={book.coverImageUrl}
        variant="flagship"
        position={[0.14, 0.48, 0.32]}
        rotation={[0.03, -0.1, -0.02]}
        scale={0.94}
        floatIntensity={reducedMotion ? 0 : 0.05}
        floatSpeed={1.0}
        interactiveHover
        onClick={onSelectFeaturedBook}
      />

      {/* Horizontal stacked companion volumes — rotated -PI/2 around X so FRONT covers face UP right-side-up */}
      <Book3D
        title="9X Shelf Edition"
        variant="archival-peach"
        position={[-0.18, -1.04, -0.05]}
        rotation={[-Math.PI / 2 + 0.04, 0.03, 0.16]}
        scale={0.84}
        floatIntensity={0}
      />
      <Book3D
        title="Quantum9X Press"
        variant="archival-sky"
        position={[0.08, -1.36, -0.16]}
        rotation={[-Math.PI / 2 + 0.02, -0.03, -0.12]}
        scale={0.9}
        floatIntensity={0}
      />

      {/* Warm Honey-Oak Wooden Bookshelf (replaces flat grey slab) */}
      <mesh position={[0, -1.66, -0.1]} receiveShadow>
        <boxGeometry args={[4.4, 0.18, 2.25]} />
        <meshStandardMaterial map={woodTexture} roughness={0.62} metalness={0.04} />
      </mesh>
      {/* Subtle warm oak beveled front lip + brass inlay */}
      <mesh position={[0, -1.58, 1.03]}>
        <boxGeometry args={[4.4, 0.03, 0.03]} />
        <meshStandardMaterial color="#F2B84B" metalness={0.45} roughness={0.3} />
      </mesh>
      {/* Warm wood shelf support brackets beneath */}
      <mesh position={[-1.45, -1.88, -0.55]}>
        <boxGeometry args={[0.14, 0.3, 0.8]} />
        <meshStandardMaterial color="#B5854B" roughness={0.68} />
      </mesh>
      <mesh position={[1.45, -1.88, -0.55]}>
        <boxGeometry args={[0.14, 0.3, 0.8]} />
        <meshStandardMaterial color="#B5854B" roughness={0.68} />
      </mesh>
    </group>
  );
}

function Hero2DFallback({
  book,
  onSelectFeaturedBook,
}: {
  book: Book;
  onSelectFeaturedBook?: () => void;
}) {
  return (
    <div className="relative flex h-full w-full items-center justify-center py-4">
      <div className="relative w-44 sm:w-56">
        <button
          type="button"
          onClick={onSelectFeaturedBook}
          className="relative block w-full rounded-xl transition-transform duration-300 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3457C9]"
          aria-label={`Preview ${book.title}`}
        >
          <BookCover2D
            title={book.title}
            subtitle={book.subtitle}
            author={book.authorName}
            category={book.category.name}
            coverImageUrl={book.coverImageUrl}
          />
        </button>
      </div>
    </div>
  );
}

/**
 * Daylight 3D Hero Stack on a warm wooden shelf.
 * Entire stack and shelf fit inside the frame with zero clipping.
 */
export function HeroShelfScene({ featuredBook, onSelectFeaturedBook }: HeroShelfSceneProps) {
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
    <Hero2DFallback book={featuredBook} onSelectFeaturedBook={onSelectFeaturedBook} />
  );

  return (
    <div
      ref={containerRef}
      className="relative h-[250px] w-full rounded-3xl border border-[#E6E8EF]/90 bg-white/90 shadow-card sm:h-[330px] lg:h-[430px] xl:h-[470px]"
      aria-label="Interactive 3D showcase of 9X Shelf flagship digital books"
    >
      {webglReady ? (
        <WebGLErrorBoundary fallback={fallback}>
          <Canvas
            shadows
            dpr={[1, 1.5]}
            frameloop={isVisible ? 'always' : 'demand'}
            camera={{ position: [0.15, 0.35, 7.6], fov: 35 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <hemisphereLight args={['#EEF4FF', '#FFF3DF', 1.2]} />
            <directionalLight
              position={[5, 8, 7]}
              intensity={1.55}
              color="#FFFDF8"
              castShadow
              shadow-mapSize-width={512}
              shadow-mapSize-height={512}
            />
            <directionalLight position={[-5, 3, 4]} intensity={0.65} color="#DBEAFE" />

            <Suspense fallback={null}>
              <HeroBookStack
                book={featuredBook}
                reducedMotion={reducedMotion}
                onSelectFeaturedBook={onSelectFeaturedBook}
              />
              <ContactShadows
                position={[0, -1.96, 0]}
                opacity={0.2}
                scale={8.5}
                blur={2.4}
                far={4}
                frames={1}
                resolution={256}
                color="#5B3E1D"
              />
              <OrbitControls
                enableZoom={false}
                enablePan={false}
                minPolarAngle={Math.PI / 2.6}
                maxPolarAngle={Math.PI / 1.85}
                minAzimuthAngle={-0.6}
                maxAzimuthAngle={0.6}
                dampingFactor={0.08}
              />
            </Suspense>
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        fallback
      )}

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
        <span className="inline-flex max-w-full items-center gap-2 truncate rounded-full border border-[#E6E8EF] bg-white/95 px-3 py-1 text-[11px] font-medium text-[#5B6578] shadow-sm">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F2B84B]" />
          <span className="truncate">
            {isTouch ? 'Swipe to rotate, tap to preview' : 'Drag to rotate, click to preview'}
          </span>
        </span>
      </div>
    </div>
  );
}
