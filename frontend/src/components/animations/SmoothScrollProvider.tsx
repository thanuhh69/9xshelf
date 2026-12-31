import type { ReactNode } from 'react';

/**
 * Uses native hardware-accelerated compositor scrolling for zero input latency
 * on Windows, laptops, and mobile devices alongside interactive 3D canvases.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
