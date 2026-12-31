import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createBackCoverTexture,
  createFrontCoverTexture,
  createInsidePageTexture,
  createPageEdgeTexture,
  createSpineTexture,
  type ProceduralCoverOptions,
} from '@/components/three/coverTexture';

export interface Book3DProps {
  title: string;
  subtitle?: string;
  author?: string;
  category?: string;
  edition?: string;
  coverImageUrl?: string | null;
  accentColor?: string;
  variant?: ProceduralCoverOptions['variant'];
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  openProgress?: number;
  floatIntensity?: number;
  floatSpeed?: number;
  interactiveHover?: boolean;
  onClick?: () => void;
}

/**
 * Reusable 3D hardcover book component tuned for soft daylight studio rendering.
 */
export function Book3D({
  title,
  subtitle,
  author,
  category,
  edition,
  coverImageUrl,
  accentColor = '#F2B84B',
  variant = 'flagship',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  openProgress = 0,
  floatIntensity = 0.06,
  floatSpeed = 1.05,
  interactiveHover = false,
  onClick,
}: Book3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const frontHingeRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [loadedCover, setLoadedCover] = useState<THREE.Texture | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  const width = 2.05;
  const height = 2.88;
  const thickness = 0.34;
  const boardThickness = 0.045;
  const pageInset = 0.055;

  useEffect(() => {
    if (!coverImageUrl) {
      setLoadedCover(null);
      setCoverFailed(false);
      return;
    }
    let cancelled = false;
    let createdTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      coverImageUrl,
      (tex) => {
        if (!cancelled) {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          createdTex = tex;
          setCoverFailed(false);
          setLoadedCover(tex);
        } else {
          tex.dispose();
        }
      },
      undefined,
      () => {
        if (!cancelled) {
          setLoadedCover(null);
          setCoverFailed(true);
        }
      },
    );
    return () => {
      cancelled = true;
      if (createdTex) createdTex.dispose();
    };
  }, [coverImageUrl]);

  const proceduralFront = useMemo(() => {
    // Skip painting a large 768x1088 procedural canvas while a real cover URL is loading
    if (coverImageUrl && !coverFailed && !loadedCover) return null;
    if (loadedCover) return null;
    return createFrontCoverTexture({
      title,
      subtitle,
      author,
      category,
      edition,
      variant,
      accentColor,
    });
  }, [title, subtitle, author, category, edition, variant, accentColor, coverImageUrl, coverFailed, loadedCover]);

  const spineTexture = useMemo(() => createSpineTexture(title, variant), [title, variant]);
  const backTexture = useMemo(() => createBackCoverTexture(subtitle), [subtitle]);
  const pageTexture = useMemo(() => createPageEdgeTexture(), []);
  const insidePageTexture = useMemo(
    () => createInsidePageTexture(title, author),
    [title, author],
  );

  const activeFrontTexture = loadedCover ?? proceduralFront;

  useEffect(() => {
    if (!interactiveHover) return;
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, interactiveHover]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    if (rootRef.current && floatIntensity > 0) {
      const t = state.clock.elapsedTime * floatSpeed;
      const hoverLift = hovered && interactiveHover ? 0.1 : 0;
      const targetY = position[1] + Math.sin(t) * floatIntensity + hoverLift;
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, targetY, 6 * dt);
    }

    if (frontHingeRef.current) {
      const targetAngle = -Math.PI * 0.58 * THREE.MathUtils.clamp(openProgress, 0, 1);
      frontHingeRef.current.rotation.y = THREE.MathUtils.lerp(
        frontHingeRef.current.rotation.y,
        targetAngle,
        5.5 * dt,
      );
    }
  });

  const boardEdgeColor = variant === 'flagship' ? '#1F2A44' : '#DCE3F0';

  const frontBoardMaterials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: boardEdgeColor,
      roughness: 0.6,
      metalness: 0.08,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: '#FFFDF8',
      roughness: 0.85,
      metalness: 0.02,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: activeFrontTexture ?? undefined,
      color: activeFrontTexture ? '#FFFFFF' : '#1F2A44',
      roughness: 0.45,
      metalness: 0.06,
    });
    return [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, innerMat];
  }, [activeFrontTexture, boardEdgeColor]);

  useEffect(() => {
    return () => {
      const unique = new Set(frontBoardMaterials);
      unique.forEach((m) => m.dispose());
    };
  }, [frontBoardMaterials]);

  const backBoardMaterials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: boardEdgeColor,
      roughness: 0.6,
      metalness: 0.08,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: '#FAF6EE',
      roughness: 0.88,
      metalness: 0.02,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: backTexture,
      roughness: 0.5,
      metalness: 0.05,
    });
    return [edgeMat, edgeMat, edgeMat, edgeMat, innerMat, backMat];
  }, [backTexture, boardEdgeColor]);

  const pageBlockMaterials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      map: pageTexture,
      color: '#FFFDF8',
      roughness: 0.85,
      metalness: 0.02,
    });
    const insideFaceMat = new THREE.MeshStandardMaterial({
      map: insidePageTexture,
      roughness: 0.88,
      metalness: 0.02,
    });
    return [edgeMat, edgeMat, edgeMat, edgeMat, insideFaceMat, edgeMat];
  }, [pageTexture, insidePageTexture]);

  const pageBlockHeight = height - pageInset * 2;
  const pageBlockWidth = width - pageInset;
  const pageBlockDepth = thickness - boardThickness * 2;

  return (
    <group
      ref={rootRef}
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={(e) => {
        if (onClick) {
          e.stopPropagation();
          onClick();
        }
      }}
      onPointerOver={(e) => {
        if (interactiveHover) {
          e.stopPropagation();
          setHovered(true);
        }
      }}
      onPointerOut={() => {
        if (interactiveHover) setHovered(false);
      }}
    >
      <mesh
        position={[0, 0, -thickness / 2 + boardThickness / 2]}
        material={backBoardMaterials}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width, height, boardThickness]} />
      </mesh>

      <mesh position={[-width / 2 + boardThickness / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[boardThickness * 1.15, height, thickness]} />
        <meshStandardMaterial map={spineTexture} roughness={0.48} metalness={0.08} />
      </mesh>

      {/* Honey Gold Spine Trim Bands */}
      <mesh position={[-width / 2 - 0.004, height * 0.36, 0]}>
        <boxGeometry args={[0.012, 0.032, thickness * 0.92]} />
        <meshStandardMaterial color="#F2B84B" metalness={0.55} roughness={0.28} />
      </mesh>
      <mesh position={[-width / 2 - 0.004, -height * 0.36, 0]}>
        <boxGeometry args={[0.012, 0.032, thickness * 0.92]} />
        <meshStandardMaterial color="#F2B84B" metalness={0.55} roughness={0.28} />
      </mesh>

      <mesh
        position={[pageInset * 0.25, 0, 0]}
        material={pageBlockMaterials}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[pageBlockWidth, pageBlockHeight, pageBlockDepth]} />
      </mesh>

      <group
        ref={frontHingeRef}
        position={[-width / 2 + boardThickness / 2, 0, thickness / 2 - boardThickness / 2]}
      >
        <mesh
          position={[width / 2 - boardThickness / 2, 0, 0]}
          material={frontBoardMaterials}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[width, height, boardThickness]} />
        </mesh>
      </group>
    </group>
  );
}
