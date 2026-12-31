import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Book3D } from '@/components/three/Book3D';
import { WebGLErrorBoundary } from '@/components/three/WebGLErrorBoundary';
import { BookCover2D } from '@/components/books/BookCover2D';
import { supportsWebGL } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

interface CompactBookStage3DProps {
  title: string;
  subtitle?: string;
  author?: string;
  category?: string;
  coverImageUrl?: string | null;
  heightClass?: string;
}

/**
 * Lightweight daylight 3D book showcase used on Login/Signup and Checkout pages.
 * Pauses off-screen, respects reduced motion, and falls back gracefully to 2D without WebGL.
 */
export function CompactBookStage3D({
  title,
  subtitle,
  author = 'Quantum9X Editorial',
  category = '9X Shelf Edition',
  coverImageUrl,
  heightClass = 'h-[260px] sm:h-[300px]',
}: CompactBookStage3DProps) {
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

  const fallback = (
    <div className="flex h-full items-center justify-center p-4">
      <div className="w-36 sm:w-44">
        <BookCover2D
          title={title}
          subtitle={subtitle}
          author={author}
          category={category}
          coverImageUrl={coverImageUrl}
          compact
        />
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-2xl border border-[#E6E8EF] bg-gradient-to-br from-[#EEF4FF] via-[#FFFDF8] to-[#FFEFE5]/60 ${heightClass}`}
      aria-label={`3D book preview of ${title}`}
    >
      {webglReady ? (
        <WebGLErrorBoundary fallback={fallback}>
          <Canvas
            shadows
            dpr={[1, 1.5]}
            frameloop={isVisible ? 'always' : 'demand'}
            camera={{ position: [0, 0.15, 5.9], fov: 36 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
          >
            <hemisphereLight args={['#EEF4FF', '#FFF6E8', 1.2]} />
            <directionalLight position={[4, 7, 6]} intensity={1.5} color="#FFFDF8" castShadow />
            <directionalLight position={[-4, 3, 4]} intensity={0.6} color="#DBEAFE" />

            <Suspense fallback={null}>
              <Book3D
                title={title}
                subtitle={subtitle}
                author={author}
                category={category}
                coverImageUrl={coverImageUrl}
                variant="flagship"
                rotation={[0.04, -0.34, 0]}
                scale={0.95}
                floatIntensity={reducedMotion ? 0 : 0.06}
                floatSpeed={0.95}
              />
              <ContactShadows
                position={[0, -1.7, 0]}
                opacity={0.2}
                scale={6}
                blur={2.4}
                far={3.5}
                frames={1}
                resolution={256}
                color="#1F2A44"
              />
              <OrbitControls
                enableZoom={false}
                enablePan={false}
                minPolarAngle={Math.PI / 2.8}
                maxPolarAngle={Math.PI / 1.85}
              />
            </Suspense>
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}
