import * as THREE from 'three';

export interface ProceduralCoverOptions {
  title: string;
  subtitle?: string;
  author?: string;
  category?: string;
  edition?: string;
  variant?: 'flagship' | 'archival-peach' | 'archival-sky' | 'archival-mint';
  accentColor?: string;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * High-DPI daylight editorial book cover texture (Stripe Press / Penguin modern print aesthetic).
 */
export function createFrontCoverTexture(options: ProceduralCoverOptions): THREE.CanvasTexture {
  const cacheKey = `light-front:${JSON.stringify(options)}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const width = 768;
  const height = 1088;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const variant = options.variant || 'flagship';

    if (variant === 'flagship') {
      // Crisp daylight Warm Ivory cloth base with Soft Navy header block & Honey Gold stripe
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#FFFDF8');
      bg.addColorStop(1, '#F5EFE2');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Upper Soft Navy editorial block for crisp hardcover contrast
      ctx.fillStyle = '#1F2A44';
      ctx.fillRect(0, 0, width, 420);

      // Warm Honey Gold band
      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(0, 420, width, 16);

      // Subtle paper grain lines on lower portion
      ctx.strokeStyle = 'rgba(31, 42, 68, 0.03)';
      ctx.lineWidth = 1;
      for (let y = 440; y < height; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Spine crease shadow on left edge
      const crease = ctx.createLinearGradient(0, 0, 48, 0);
      crease.addColorStop(0, 'rgba(31, 42, 68, 0.28)');
      crease.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
      crease.addColorStop(0.75, 'rgba(31, 42, 68, 0.08)');
      crease.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = crease;
      ctx.fillRect(0, 0, 48, height);

      // Subtle hairline frame
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(44, 40, width - 84, 342);

      // Category label in header
      ctx.fillStyle = '#F2B84B';
      ctx.font = '700 18px Inter, system-ui, sans-serif';
      ctx.fillText((options.category || 'QUANTUM9X EDITION').toUpperCase(), 84, 110);

      // Geometric daylight emblem top-right
      ctx.save();
      ctx.translate(width - 150, 175);
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-27, 0);
      ctx.lineTo(-16, 12);
      ctx.moveTo(16, -12);
      ctx.lineTo(27, 0);
      ctx.lineTo(16, 12);
      ctx.moveTo(5, -16);
      ctx.lineTo(-5, 16);
      ctx.stroke();
      ctx.restore();

      // Header subtitle / edition badge
      ctx.fillStyle = '#EEF4FF';
      ctx.font = '500 22px Inter, system-ui, sans-serif';
      ctx.fillText(options.edition || 'Launch Digital Edition', 84, 340);

      // Editorial Serif Title on Warm Ivory lower canvas
      ctx.fillStyle = '#1F2A44';
      ctx.font = '700 60px "Playfair Display", Georgia, serif';
      const titleLines = wrapCanvasText(ctx, options.title, width - 168, 4);
      let yCursor = 535;
      titleLines.forEach((line) => {
        ctx.fillText(line, 84, yCursor);
        yCursor += 74;
      });

      if (options.subtitle) {
        ctx.fillStyle = '#5B6578';
        ctx.font = '400 23px Inter, system-ui, sans-serif';
        const subLines = wrapCanvasText(ctx, options.subtitle, width - 172, 2);
        yCursor += 14;
        subLines.forEach((line) => {
          ctx.fillText(line, 84, yCursor);
          yCursor += 34;
        });
      }

      // Clean blue-and-gold footer divider
      ctx.fillStyle = '#E6E8EF';
      ctx.fillRect(84, 916, width - 168, 2);
      ctx.fillStyle = '#3457C9';
      ctx.fillRect(84, 916, 110, 3);

      // Author & 9X imprint
      ctx.fillStyle = '#1F2A44';
      ctx.font = '600 23px Inter, system-ui, sans-serif';
      ctx.fillText(options.author || 'Quantum9X Editorial', 84, 972);

      ctx.fillStyle = '#5B6578';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText('9X SHELF · BY QUANTUM9X', 84, 1006);

      ctx.fillStyle = '#3457C9';
      ctx.font = '700 34px "Playfair Display", Georgia, serif';
      ctx.fillText('9X', width - 134, 996);
    } else {
      // Soft Pastel Archival Companion Volumes for Hero Stack
      const palette =
        variant === 'archival-peach'
          ? { bg1: '#FFEFE5', bg2: '#F9DEC9', accent: '#F2B84B', ink: '#1F2A44' }
          : variant === 'archival-mint'
            ? { bg1: '#E8F7F0', bg2: '#D3EFE2', accent: '#3457C9', ink: '#1F2A44' }
            : { bg1: '#EEF4FF', bg2: '#DCE8FF', accent: '#3457C9', ink: '#1F2A44' };

      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, palette.bg1);
      bg.addColorStop(1, palette.bg2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(31, 42, 68, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 44, width - 92, height - 88);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(48, 44, width - 92, 14);

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(width / 2, height * 0.44, 112, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = palette.ink;
      ctx.font = '700 84px "Playfair Display", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('9X', width / 2, height * 0.47);

      ctx.fillStyle = '#3457C9';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText('9X SHELF COLLECTION', width / 2, height * 0.62);
      ctx.fillStyle = '#5B6578';
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      ctx.fillText(options.title.toUpperCase(), width / 2, height * 0.665);
      ctx.textAlign = 'left';
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

export function createSpineTexture(
  title: string,
  variant: ProceduralCoverOptions['variant'] = 'flagship',
): THREE.CanvasTexture {
  const cacheKey = `light-spine:${title}:${variant}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 1088;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isDarkSpine = variant === 'flagship';
    ctx.fillStyle = isDarkSpine
      ? '#1F2A44'
      : variant === 'archival-peach'
        ? '#F9DEC9'
        : variant === 'archival-mint'
          ? '#D6F0E4'
          : '#DCE8FF';
    ctx.fillRect(0, 0, 160, 1088);

    // Honey Gold spine accent bands
    ctx.fillStyle = '#F2B84B';
    ctx.fillRect(14, 92, 132, 6);
    ctx.fillRect(14, 972, 132, 6);

    ctx.fillStyle = isDarkSpine ? '#F2B84B' : '#3457C9';
    ctx.font = '700 30px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('9X', 80, 1034);

    ctx.save();
    ctx.translate(80, 535);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = isDarkSpine ? '#FFFDF8' : '#1F2A44';
    ctx.font = '600 28px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortTitle = title.length > 34 ? `${title.slice(0, 32)}…` : title;
    ctx.fillText(shortTitle, 0, 0);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

export function createBackCoverTexture(subtitle?: string): THREE.CanvasTexture {
  const cacheKey = `light-back:${subtitle ?? ''}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1088;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, 768, 1088);

    ctx.fillStyle = '#F2B84B';
    ctx.fillRect(0, 0, 768, 16);

    ctx.strokeStyle = '#E6E8EF';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 56, 672, 980);

    ctx.fillStyle = '#3457C9';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText('9X SHELF BY QUANTUM9X', 92, 140);

    ctx.fillStyle = '#1F2A44';
    ctx.font = '700 34px "Playfair Display", Georgia, serif';
    ctx.fillText('Discover. Read. Grow.', 92, 200);

    if (subtitle) {
      ctx.fillStyle = '#5B6578';
      ctx.font = '400 22px Inter, system-ui, sans-serif';
      const lines = wrapCanvasText(ctx, subtitle, 580, 6);
      let y = 270;
      lines.forEach((l) => {
        ctx.fillText(l, 92, y);
        y += 36;
      });
    }

    ctx.fillStyle = '#5B6578';
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    ctx.fillText('DIGITAL EDITION · BUILT FOR INDIAN LEARNERS', 92, 956);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

export function createPageEdgeTexture(): THREE.CanvasTexture {
  const cacheKey = 'light-page-edges';
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FCF9F2';
    ctx.fillRect(0, 0, 256, 512);

    for (let x = 0; x < 256; x += 3) {
      const shade = 236 + Math.floor(Math.sin(x * 0.7) * 7);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      ctx.fillRect(x, 0, 1.5, 512);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

export function createInsidePageTexture(title: string, author?: string): THREE.CanvasTexture {
  const cacheKey = `light-inside:${title}:${author ?? ''}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1088;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 768, 0);
    bg.addColorStop(0, '#EBE6DA');
    bg.addColorStop(0.08, '#FFFDF8');
    bg.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, 1088);

    ctx.strokeStyle = '#E6E8EF';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 72, 624, 944);

    ctx.fillStyle = '#3457C9';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText('9X SHELF · CONCEPT PREVIEW', 110, 150);

    ctx.fillStyle = '#F2B84B';
    ctx.fillRect(110, 174, 88, 4);

    ctx.fillStyle = '#1F2A44';
    ctx.font = '700 50px "Playfair Display", Georgia, serif';
    const lines = wrapCanvasText(ctx, title, 540, 4);
    let y = 290;
    lines.forEach((line) => {
      ctx.fillText(line, 110, y);
      y += 66;
    });

    ctx.fillStyle = '#5B6578';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText(`By ${author || 'Quantum9X Editorial'}`, 110, y + 24);

    ctx.fillStyle = '#E6E8EF';
    for (let i = 0; i < 6; i++) {
      const lineWidth = i === 5 ? 320 : 510 - (i % 2) * 35;
      ctx.fillRect(110, 660 + i * 32, lineWidth, 8);
    }

    ctx.fillStyle = '#5B6578';
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    ctx.fillText('QUANTUM9X DIGITAL PRESS · INDIA', 110, 956);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedural warm honey-oak wood grain texture for 3D bookshelves.
 */
export function createWoodShelfTexture(): THREE.CanvasTexture {
  const cacheKey = 'warm-wood-shelf';
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#DFB986');
    grad.addColorStop(0.5, '#D1A56C');
    grad.addColorStop(1, '#C5955B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle organic wood grain fibers
    for (let y = 0; y < 256; y += 3) {
      const alpha = 0.04 + ((y * 17) % 10) * 0.008;
      ctx.strokeStyle = y % 2 === 0 ? `rgba(116, 74, 34, ${alpha})` : `rgba(255, 241, 218, ${alpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.018 + y * 0.09) * 2.2);
      }
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}
