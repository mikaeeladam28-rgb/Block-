export interface FaceContentBounds {
  /** Normalized left offset [0..1) of visible non-background facial content */
  minX: number;
  /** Normalized top offset [0..1) of visible non-background facial content */
  minY: number;
  /** Normalized width (0..1] of visible content */
  spanX: number;
  /** Normalized height (0..1] of visible content */
  spanY: number;
}

export interface AlignedFacePlacement {
  /** Physical width in meters on the Roblox head front window */
  physW: number;
  /** Physical height in meters on the Roblox head front window */
  physH: number;
  /** Source pixel crop X */
  srcX: number;
  /** Source pixel crop Y */
  srcY: number;
  /** Source pixel crop width */
  srcW: number;
  /** Source pixel crop height */
  srcH: number;
  /** Normalized atlas center X offset (-0.45..0.45) */
  offsetX: number;
  /** Normalized vertical head offset (-0.45..0.45) */
  offsetY: number;
  /** Rotation in degrees */
  rotationDeg: number;
  /** Opacity 0..1 */
  opacity: number;
}

/**
 * Computes tight normalized content bounds from RGBA pixels after background keying.
 * Allows uploaded faces, transparent PNGs, and cropped eyes/mouths with wide padding
 * to auto-center and auto-scale proportionally onto the front head surface.
 */
export function computeTrimmedFaceBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 20,
): FaceContentBounds {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return { minX: 0, minY: 0, spanX: 1, spanY: 1 };
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const alpha = rgba[(rowOff + x) * 4 + 3];
      if (alpha >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, spanX: 1, spanY: 1 };
  }

  // Add a tiny 2% margin inside the source image so anti-aliased outlines never clip
  const rawSpanX = (maxX - minX + 1) / width;
  const rawSpanY = (maxY - minY + 1) / height;
  const padX = Math.min(0.02, rawSpanX * 0.04);
  const padY = Math.min(0.02, rawSpanY * 0.04);

  const clampedMinX = Math.max(0, minX / width - padX);
  const clampedMinY = Math.max(0, minY / height - padY);
  const clampedMaxX = Math.min(1, (maxX + 1) / width + padX);
  const clampedMaxY = Math.min(1, (maxY + 1) / height + padY);

  return {
    minX: clampedMinX,
    minY: clampedMinY,
    spanX: Math.max(0.04, clampedMaxX - clampedMinX),
    spanY: Math.max(0.04, clampedMaxY - clampedMinY),
  };
}

/**
 * Computes distortion-free placement onto the Roblox head front face window (~0.84m x 0.74m),
 * respecting trimmed bounds (so wide padding doesn't shrink the face), exact pixel aspect ratio,
 * and user manual alignment adjustments (scale, widthScale, heightScale, offsets, rotation, opacity).
 */
export function computeAlignedFacePlacement(params: {
  naturalWidth: number;
  naturalHeight: number;
  explicitCropRect?: [number, number, number, number];
  trimmedBounds?: FaceContentBounds;
  scale?: number;
  widthScale?: number;
  heightScale?: number;
  offsetX?: number;
  offsetY?: number;
  rotationDeg?: number;
  opacity?: number;
}): AlignedFacePlacement {
  const nw = Math.max(1, params.naturalWidth || 512);
  const nh = Math.max(1, params.naturalHeight || 512);

  let normX = 0;
  let normY = 0;
  let normW = 1;
  let normH = 1;

  if (params.explicitCropRect) {
    normX = Math.max(0, Math.min(1, params.explicitCropRect[0]));
    normY = Math.max(0, Math.min(1, params.explicitCropRect[1]));
    normW = Math.max(0.02, Math.min(1 - normX, params.explicitCropRect[2]));
    normH = Math.max(0.02, Math.min(1 - normY, params.explicitCropRect[3]));
  } else if (params.trimmedBounds) {
    normX = params.trimmedBounds.minX;
    normY = params.trimmedBounds.minY;
    normW = params.trimmedBounds.spanX;
    normH = params.trimmedBounds.spanY;
  }

  const srcX = normX * nw;
  const srcY = normY * nh;
  const srcW = Math.max(1, normW * nw);
  const srcH = Math.max(1, normH * nh);

  const imgAspect = srcW / srcH;
  const baseScale = params.scale ?? 1.0;
  const widthScale = params.widthScale ?? 1.0;
  const heightScale = params.heightScale ?? 1.0;

  // Target comfortable front-face region (centers cleanly between brows and chin on classic r=0.63, h=1.18 head)
  const maxPhysW = 0.84 * baseScale;
  const maxPhysH = 0.72 * baseScale;
  const physFit = Math.min(maxPhysW / imgAspect, maxPhysH);

  const physW = imgAspect * physFit * widthScale;
  const physH = physFit * heightScale;

  return {
    physW,
    physH,
    srcX,
    srcY,
    srcW,
    srcH,
    offsetX: params.offsetX ?? 0,
    offsetY: params.offsetY ?? 0,
    rotationDeg: params.rotationDeg ?? 0,
    opacity: params.opacity ?? 1.0,
  };
}
