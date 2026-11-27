import * as THREE from 'three';
import type { GarmentPattern } from './sceneSchema';

/**
 * Draws a procedural fabric pattern directly onto a 2D canvas context at arbitrary size.
 */
export function drawPatternToContext(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: GarmentPattern,
  primaryHex: string,
  secondaryHex?: string,
) {
  const base = primaryHex || '#ffffff';
  const accent = secondaryHex || (pattern === 'denim' ? '#1e3a5f' : '#1e293b');

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  if (pattern === 'stripes') {
    ctx.fillStyle = accent;
    const step = Math.max(16, Math.round(height / 8));
    const bar = Math.max(6, Math.round(step * 0.38));
    for (let y = 0; y < height; y += step) {
      ctx.fillRect(0, y, width, bar);
    }
  } else if (pattern === 'plaid') {
    const step = Math.max(32, Math.round(Math.min(width, height) / 4));
    const bar = Math.max(8, Math.round(step * 0.31));
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = accent;
    for (let x = 0; x < width; x += step) {
      ctx.fillRect(x, 0, bar, height);
    }
    for (let y = 0; y < height; y += step) {
      ctx.fillRect(0, y, width, bar);
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffffff';
    for (let x = Math.round(step / 2); x < width; x += step) {
      ctx.fillRect(x, 0, Math.max(3, Math.round(bar * 0.3)), height);
    }
    for (let y = Math.round(step / 2); y < height; y += step) {
      ctx.fillRect(0, y, width, Math.max(3, Math.round(bar * 0.3)));
    }
    ctx.restore();
  } else if (pattern === 'denim') {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < height; y += 4) {
      for (let x = y % 8 === 0 ? 0 : 2; x < width; x += 6) {
        ctx.fillRect(x, y, 3, 2);
      }
    }
    ctx.fillStyle = 'rgba(15,23,42,0.08)';
    for (let y = 2; y < height; y += 4) {
      for (let x = y % 8 === 2 ? 1 : 3; x < width; x += 6) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  } else if (pattern === 'colorblock') {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, Math.round(height * 0.36));
  }
}

/**
 * Generates a tileable procedural fabric CanvasTexture for garment patterns.
 */
export function createPatternTexture(
  pattern: GarmentPattern,
  primaryHex: string,
  secondaryHex: string | undefined,
  maxAnisotropy: number,
): THREE.CanvasTexture | null {
  if (pattern === 'solid') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  drawPatternToContext(ctx, 256, 256, pattern, primaryHex, secondaryHex);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Flood-fills uniform outer background pixels to transparent alpha when an uploaded
 * opaque image has a solid studio backdrop, while preserving transparent PNGs and
 * interior highlights/features completely untouched.
 */
export function keyOuterLightBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options?: { allowColoredBackdrop?: boolean },
) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  // 1. If border pixels already have genuine alpha transparency, preserve the PNG's alpha untouched
  let borderTotal = 0;
  let borderTransparent = 0;
  for (let x = 0; x < width; x++) {
    borderTotal += 2;
    if (d[(x) * 4 + 3] < 200) borderTransparent++;
    if (d[((height - 1) * width + x) * 4 + 3] < 200) borderTransparent++;
  }
  for (let y = 1; y < height - 1; y++) {
    borderTotal += 2;
    if (d[(y * width) * 4 + 3] < 200) borderTransparent++;
    if (d[(y * width + (width - 1)) * 4 + 3] < 200) borderTransparent++;
  }
  if (borderTransparent > borderTotal * 0.06) return;

  // 2. Sample 4 corners to determine if a uniform studio background surrounds the image
  const sampleCorner = (x: number, y: number): [number, number, number] => {
    const idx = (y * width + x) * 4;
    return [d[idx], d[idx + 1], d[idx + 2]];
  };
  const cPts: Array<[number, number, number]> = [
    sampleCorner(1, 1),
    sampleCorner(width - 2, 1),
    sampleCorner(1, height - 2),
    sampleCorner(width - 2, height - 2),
  ];

  const isNearWhite = (rgb: [number, number, number]) => {
    const maxC = Math.max(rgb[0], rgb[1], rgb[2]);
    const minC = Math.min(rgb[0], rgb[1], rgb[2]);
    return minC > 224 && maxC - minC < 26;
  };

  const allCornersLight = cPts.filter(isNearWhite).length >= 3;

  // Check uniform solid corner color (e.g. light gray / chroma / studio tint) if all 4 corners agree closely
  const bgR = Math.round((cPts[0][0] + cPts[1][0] + cPts[2][0] + cPts[3][0]) / 4);
  const bgG = Math.round((cPts[0][1] + cPts[1][1] + cPts[2][1] + cPts[3][1]) / 4);
  const bgB = Math.round((cPts[0][2] + cPts[1][2] + cPts[2][2] + cPts[3][2]) / 4);
  const cornerMaxDiff = Math.max(
    ...cPts.map(([r, g, b]) => Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB))),
  );
  const useColoredBackdrop =
    Boolean(options?.allowColoredBackdrop) && !allCornersLight && cornerMaxDiff <= 18;

  if (!allCornersLight && !useColoredBackdrop) return;

  if (useColoredBackdrop) {
    // Verify majority of perimeter matches this corner color so portraits with colored edges aren't eroded
    let matchCount = 0;
    const isCornerColor = (pos: number) => {
      const idx = pos * 4;
      return (
        Math.abs(d[idx] - bgR) <= 22 &&
        Math.abs(d[idx + 1] - bgG) <= 22 &&
        Math.abs(d[idx + 2] - bgB) <= 22
      );
    };
    for (let x = 0; x < width; x++) {
      if (isCornerColor(x)) matchCount++;
      if (isCornerColor((height - 1) * width + x)) matchCount++;
    }
    for (let y = 1; y < height - 1; y++) {
      if (isCornerColor(y * width)) matchCount++;
      if (isCornerColor(y * width + (width - 1))) matchCount++;
    }
    if (matchCount < borderTotal * 0.65) return;
  }

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const matchesBg = (idx: number): boolean => {
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    if (allCornersLight) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      return minC > 218 && maxC - minC < 30;
    }
    const dist = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
    return dist <= 26;
  };

  const pushIfBorderBg = (x: number, y: number) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    if (matchesBg(pos * 4)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfBorderBg(x, 0);
    pushIfBorderBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushIfBorderBg(0, y);
    pushIfBorderBg(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    if (allCornersLight) {
      const minC = Math.min(d[idx], d[idx + 1], d[idx + 2]);
      if (minC >= 238) {
        d[idx + 3] = 0;
      } else {
        const factor = (238 - minC) / 20;
        d[idx + 3] = Math.round(d[idx + 3] * Math.min(1, factor * 0.4));
      }
    } else {
      const dist = Math.max(
        Math.abs(d[idx] - bgR),
        Math.abs(d[idx + 1] - bgG),
        Math.abs(d[idx + 2] - bgB),
      );
      if (dist <= 16) {
        d[idx + 3] = 0;
      } else {
        const factor = (dist - 16) / 10;
        d[idx + 3] = Math.round(d[idx + 3] * Math.min(1, factor * 0.45));
      }
    }

    const x = pos % width;
    const y = (pos - x) / width;
    if (x > 0) pushIfBorderBg(x - 1, y);
    if (x < width - 1) pushIfBorderBg(x + 1, y);
    if (y > 0) pushIfBorderBg(x, y - 1);
    if (y < height - 1) pushIfBorderBg(x, y + 1);
  }

  ctx.putImageData(imgData, 0, 0);
}

export interface LoadedImageTexture {
  texture: THREE.CanvasTexture;
  getAspect: () => number;
}

/**
 * Loads an uploaded image data URL into a Three.js CanvasTexture, optionally
 * cropping to a normalized sub-rect and keying uniform outer white background.
 */
export function loadImageDataUrlTexture(
  dataUrl: string,
  options: {
    maxAnisotropy: number;
    keyWhiteBackground?: boolean;
    repeat?: boolean;
    cropRect?: [number, number, number, number];
    onLoad?: (aspect: number) => void;
  },
): LoadedImageTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = options.maxAnisotropy;
  if (options.repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }

  let aspect = 1;
  const img = new Image();
  img.onload = () => {
    const nw = img.naturalWidth || 512;
    const nh = img.naturalHeight || 512;
    const cr = options.cropRect;
    const sx = cr ? Math.max(0, Math.min(1, cr[0])) * nw : 0;
    const sy = cr ? Math.max(0, Math.min(1, cr[1])) * nh : 0;
    const sw = cr ? Math.max(0.02, Math.min(1, cr[2])) * nw : nw;
    const sh = cr ? Math.max(0.02, Math.min(1, cr[3])) * nh : nh;
    aspect = sw / sh;

    ctx.clearRect(0, 0, 512, 512);
    if (options.repeat) {
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 512);
    } else {
      const scale = Math.min(512 / sw, 512 / sh);
      const dw = Math.round(sw * scale);
      const dh = Math.round(sh * scale);
      const dx = Math.round((512 - dw) / 2);
      const dy = Math.round((512 - dh) / 2);
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      if (options.keyWhiteBackground) {
        keyOuterLightBackground(ctx, 512, 512);
      }
    }
    texture.needsUpdate = true;
    options.onLoad?.(aspect);
  };
  img.src = dataUrl;

  return {
    texture,
    getAspect: () => aspect,
  };
}
