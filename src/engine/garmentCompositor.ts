import * as THREE from 'three';
import type {
  ClosureStyle,
  GarmentPanelSpec,
  GarmentPatchSpec,
  GarmentPattern,
  GarmentSurface,
  GarmentTrimLineSpec,
  LowerGarmentState,
  UpperGarmentState,
} from './sceneSchema';
import {
  drawPatternToContext,
  keyOuterLightBackground,
} from './textureUtils';

/**
 * Rebuilds the 6 material groups on RoundedBoxGeometry (which converts itself
 * to non-indexed without updating BoxGeometry's indexed group offsets).
 * Face order: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z (front), 5:-Z (back).
 */
export function enableRoundedBoxFaceGroups(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  if (!pos) return;
  const vertsPerSide = Math.floor(pos.count / 6);
  if (vertsPerSide <= 0) return;
  geo.clearGroups();
  for (let s = 0; s < 6; s++) {
    geo.addGroup(s * vertsPerSide, vertsPerSide, s);
  }
}

interface DrawLayerOptions {
  width: number;
  height: number;
  /** Vertical slice [yStart, yEnd] in 0..1 of the full garment height */
  yRange?: [number, number];
  baseColor: string;
  secondaryColor?: string;
  pattern: GarmentPattern;
  panels: GarmentPanelSpec[];
  trimLines: GarmentTrimLineSpec[];
  patches: GarmentPatchSpec[];
  closure?: ClosureStyle;
  zipperColor?: string;
  cuffColor?: string;
  hemColor?: string;
  waistbandColor?: string;
  frontGraphicUrl?: string;
  frontGraphicCropRect?: [number, number, number, number];
  frontGraphicScale?: number;
  imageAssets: Record<string, string>;
  maxAnisotropy: number;
  onAsyncTextureLoad?: () => void;
}

function drawPanelOnCanvas(
  ctx: CanvasRenderingContext2D,
  panel: GarmentPanelSpec,
  W: number,
  H: number,
) {
  const cx = panel.x * W;
  const cy = panel.y * H;
  const pw = panel.w * W;
  const ph = panel.h * H;

  ctx.save();
  ctx.translate(cx, cy);
  if (panel.rotationDeg) {
    ctx.rotate((panel.rotationDeg * Math.PI) / 180);
  }

  ctx.fillStyle = panel.color;
  ctx.strokeStyle = panel.borderColor || 'transparent';
  ctx.lineWidth = Math.max(1, (panel.borderWidth ?? 0) * W);

  if (panel.shape === 'v_chevron') {
    ctx.beginPath();
    ctx.moveTo(-pw / 2, -ph / 2);
    ctx.lineTo(0, ph / 2);
    ctx.lineTo(pw / 2, -ph / 2);
    ctx.lineTo(pw / 2, -ph / 2 + ph * 0.36);
    ctx.lineTo(0, ph / 2 + ph * 0.36);
    ctx.lineTo(-pw / 2, -ph / 2 + ph * 0.36);
    ctx.closePath();
    ctx.fill();
    if (panel.borderColor && (panel.borderWidth ?? 0) > 0) ctx.stroke();
  } else if (panel.shape === 'diagonal') {
    ctx.beginPath();
    ctx.moveTo(-pw / 2, -ph / 2);
    ctx.lineTo(pw / 2, -ph / 2 + ph * 0.25);
    ctx.lineTo(pw / 2, ph / 2);
    ctx.lineTo(-pw / 2, ph / 2 - ph * 0.25);
    ctx.closePath();
    ctx.fill();
    if (panel.borderColor && (panel.borderWidth ?? 0) > 0) ctx.stroke();
  } else {
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    if (panel.borderColor && (panel.borderWidth ?? 0) > 0) {
      ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
    }
  }

  ctx.restore();
}

function drawTrimLineOnCanvas(
  ctx: CanvasRenderingContext2D,
  line: GarmentTrimLineSpec,
  W: number,
  H: number,
) {
  ctx.save();
  ctx.strokeStyle = line.color;
  ctx.lineWidth = Math.max(2, (line.thickness ?? 0.015) * W);
  ctx.lineCap = 'butt';
  if (line.dashed) {
    ctx.setLineDash([Math.max(4, W * 0.025), Math.max(3, W * 0.018)]);
  }
  ctx.beginPath();
  ctx.moveTo(line.x1 * W, line.y1 * H);
  ctx.lineTo(line.x2 * W, line.y2 * H);
  ctx.stroke();
  ctx.restore();
}

function drawVectorPatchOnCanvas(
  ctx: CanvasRenderingContext2D,
  patch: GarmentPatchSpec,
  W: number,
  H: number,
) {
  const cx = patch.x * W;
  const cy = patch.y * H;
  const pw = Math.max(12, patch.w * W);
  const ph = Math.max(12, patch.h * H);

  ctx.save();
  ctx.translate(cx, cy);
  if (patch.rotationDeg) {
    ctx.rotate((patch.rotationDeg * Math.PI) / 180);
  }

  const drawBg = (shape: 'rect' | 'circle' | 'shield' | 'triangle' | 'diamond') => {
    if (!patch.backgroundColor && !patch.borderColor) return;
    ctx.fillStyle = patch.backgroundColor || 'transparent';
    ctx.strokeStyle = patch.borderColor || 'transparent';
    ctx.lineWidth = Math.max(1.5, (patch.borderWidth ?? 0.008) * W);

    if (shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(0, 0, pw / 2, ph / 2, 0, 0, Math.PI * 2);
      if (patch.backgroundColor) ctx.fill();
      if (patch.borderColor) ctx.stroke();
    } else if (shape === 'shield') {
      ctx.beginPath();
      ctx.moveTo(-pw / 2, -ph / 2);
      ctx.lineTo(pw / 2, -ph / 2);
      ctx.lineTo(pw / 2, ph * 0.12);
      ctx.quadraticCurveTo(pw / 2, ph * 0.42, 0, ph / 2);
      ctx.quadraticCurveTo(-pw / 2, ph * 0.42, -pw / 2, ph * 0.12);
      ctx.closePath();
      if (patch.backgroundColor) ctx.fill();
      if (patch.borderColor) ctx.stroke();
    } else if (shape === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(0, -ph / 2);
      ctx.lineTo(pw / 2, ph / 2);
      ctx.lineTo(-pw / 2, ph / 2);
      ctx.closePath();
      if (patch.backgroundColor) ctx.fill();
      if (patch.borderColor) ctx.stroke();
    } else if (shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -ph / 2);
      ctx.lineTo(pw / 2, 0);
      ctx.lineTo(0, ph / 2);
      ctx.lineTo(-pw / 2, 0);
      ctx.closePath();
      if (patch.backgroundColor) ctx.fill();
      if (patch.borderColor) ctx.stroke();
    } else {
      const r = Math.min(pw, ph) * 0.06;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, r);
      if (patch.backgroundColor) ctx.fill();
      if (patch.borderColor) ctx.stroke();
    }
  };

  const fg = patch.foregroundColor || '#ffffff';

  switch (patch.kind) {
    case 'patch_x': {
      drawBg('rect');
      const insetX = pw * 0.28;
      const insetY = ph * 0.28;
      ctx.strokeStyle = fg;
      ctx.lineWidth = Math.max(3, Math.min(pw, ph) * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-insetX, -insetY);
      ctx.lineTo(insetX, insetY);
      ctx.moveTo(insetX, -insetY);
      ctx.lineTo(-insetX, insetY);
      ctx.stroke();
      break;
    }
    case 'patch_check': {
      drawBg('rect');
      ctx.strokeStyle = fg;
      ctx.lineWidth = Math.max(3, Math.min(pw, ph) * 0.14);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-pw * 0.26, ph * 0.02);
      ctx.lineTo(-pw * 0.06, ph * 0.24);
      ctx.lineTo(pw * 0.28, -ph * 0.22);
      ctx.stroke();
      break;
    }
    case 'patch_circle':
      drawBg('circle');
      break;
    case 'patch_square':
      drawBg('rect');
      break;
    case 'patch_shield':
      drawBg('shield');
      break;
    case 'patch_triangle':
      drawBg('triangle');
      break;
    case 'patch_diamond':
      drawBg('diamond');
      break;
    case 'patch_star': {
      drawBg(patch.backgroundColor ? 'circle' : 'rect');
      ctx.fillStyle = fg;
      ctx.beginPath();
      const spikes = 5;
      const outerR = Math.min(pw, ph) * 0.4;
      const innerR = outerR * 0.44;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'number':
    case 'text': {
      if (patch.backgroundColor || patch.borderColor) {
        drawBg('rect');
      }
      const label = (patch.text ?? '').trim();
      if (label) {
        const weight =
          patch.fontWeight === 'normal'
            ? '600'
            : patch.fontWeight === 'black'
              ? '900'
              : '800';
        const fontSize = Math.max(14, Math.round(ph * 0.78));
        ctx.font = `${weight} ${fontSize}px "Plus Jakarta Sans", "DM Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // Measure and fit horizontally inside pw
        const measured = ctx.measureText(label).width;
        const fitScale = measured > pw * 0.94 ? (pw * 0.94) / measured : 1;
        ctx.save();
        ctx.scale(fitScale, 1);
        ctx.fillStyle = fg;
        ctx.fillText(label, 0, 1);
        ctx.restore();
      }
      break;
    }
  }

  ctx.restore();
}

function buildSurfaceCanvasTexture(opts: DrawLayerOptions): THREE.CanvasTexture {
  const fullW = opts.width;
  const fullH = opts.height;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = fullW;
  offCanvas.height = fullH;
  const offCtx = offCanvas.getContext('2d')!;

  // 1. Base fabric & pattern
  drawPatternToContext(
    offCtx,
    fullW,
    fullH,
    opts.pattern,
    opts.baseColor,
    opts.secondaryColor,
  );

  // Ultra-subtle fabric weave micro-texture without horizontal scanline banding
  offCtx.fillStyle = 'rgba(255,255,255,0.012)';
  for (let y = 0; y < fullH; y += 8) {
    for (let x = y % 16 === 0 ? 0 : 4; x < fullW; x += 8) {
      offCtx.fillRect(x, y, 2, 2);
    }
  }

  // 2. Panels (color-blocked sections, chest divisions, lower trouser bands)
  for (const panel of opts.panels) {
    drawPanelOnCanvas(offCtx, panel, fullW, fullH);
  }

  // 3. Optional cuff / hem / waistband color bands baked smoothly into surface edges
  if (opts.hemColor) {
    offCtx.fillStyle = opts.hemColor;
    offCtx.fillRect(0, fullH * 0.94, fullW, fullH * 0.06);
  }
  if (opts.cuffColor) {
    offCtx.fillStyle = opts.cuffColor;
    offCtx.fillRect(0, fullH * 0.92, fullW, fullH * 0.08);
  }
  if (opts.waistbandColor) {
    offCtx.fillStyle = opts.waistbandColor;
    offCtx.fillRect(0, 0, fullW, fullH * 0.09);
  }

  // 4. Trim lines & stitching seams
  for (const line of opts.trimLines) {
    drawTrimLineOnCanvas(offCtx, line, fullW, fullH);
  }

  // 5. Center closure (zipper / buttons / open placket)
  if (opts.closure === 'zipper') {
    const zx = fullW * 0.5;
    const zCol = opts.zipperColor || '#e2e8f0';
    // Dark seam channel
    offCtx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    offCtx.fillRect(zx - fullW * 0.012, 0, fullW * 0.024, fullH);
    // Zipper teeth
    offCtx.fillStyle = zCol;
    for (let y = 8; y < fullH - 8; y += 10) {
      offCtx.fillRect(zx - fullW * 0.007, y, fullW * 0.014, 4);
    }
    // Zipper pull near collar
    offCtx.fillStyle = zCol;
    offCtx.fillRect(zx - fullW * 0.014, fullH * 0.05, fullW * 0.028, fullH * 0.045);
  } else if (opts.closure === 'buttons') {
    const bx = fullW * 0.5;
    offCtx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    offCtx.lineWidth = 3;
    offCtx.beginPath();
    offCtx.moveTo(bx, 0);
    offCtx.lineTo(bx, fullH);
    offCtx.stroke();
    offCtx.fillStyle = opts.zipperColor || '#1e293b';
    for (let i = 0; i < 5; i++) {
      const by = fullH * (0.14 + i * 0.18);
      offCtx.beginPath();
      offCtx.arc(bx, by, fullW * 0.016, 0, Math.PI * 2);
      offCtx.fill();
    }
  }

  // 6. Vector patches, numbers, symbols
  const asyncImagePatches: GarmentPatchSpec[] = [];
  for (const patch of opts.patches) {
    if (patch.kind === 'image_crop' && patch.imageId && opts.imageAssets[patch.imageId]) {
      asyncImagePatches.push(patch);
    } else {
      drawVectorPatchOnCanvas(offCtx, patch, fullW, fullH);
    }
  }

  // Produce target canvas (full or sliced vertically for seamless upper/lower limb UVs)
  const outCanvas = document.createElement('canvas');
  outCanvas.width = fullW;
  outCanvas.height = opts.yRange
    ? Math.max(64, Math.round(fullH * (opts.yRange[1] - opts.yRange[0])))
    : fullH;
  const outCtx = outCanvas.getContext('2d')!;

  const blitToOut = () => {
    outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);
    if (opts.yRange) {
      const sy = Math.round(opts.yRange[0] * fullH);
      const sh = Math.max(1, Math.round((opts.yRange[1] - opts.yRange[0]) * fullH));
      outCtx.drawImage(offCanvas, 0, sy, fullW, sh, 0, 0, outCanvas.width, outCanvas.height);
    } else {
      outCtx.drawImage(offCanvas, 0, 0);
    }
  };

  blitToOut();

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.maxAnisotropy;
  tex.needsUpdate = true;

  // 7. Async composite for uploaded image graphics / cropped logos
  const drawAsyncGraphic = (
    url: string,
    cxNorm: number,
    cyNorm: number,
    wNorm: number,
    hNorm: number,
    cropRect?: [number, number, number, number],
    keyWhite = false,
  ) => {
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || 512;
      const ih = img.naturalHeight || 512;
      const sx = cropRect ? Math.max(0, Math.min(1, cropRect[0])) * iw : 0;
      const sy = cropRect ? Math.max(0, Math.min(1, cropRect[1])) * ih : 0;
      const sw = cropRect ? Math.max(0.02, Math.min(1, cropRect[2])) * iw : iw;
      const sh = cropRect ? Math.max(0.02, Math.min(1, cropRect[3])) * ih : ih;

      const tmp = document.createElement('canvas');
      tmp.width = 256;
      tmp.height = 256;
      const tctx = tmp.getContext('2d')!;
      const aspect = sw / sh;
      let dw = 256;
      let dh = 256;
      if (aspect > 1) dh = Math.round(256 / aspect);
      else dw = Math.round(256 * aspect);
      tctx.drawImage(img, sx, sy, sw, sh, (256 - dw) / 2, (256 - dh) / 2, dw, dh);
      if (keyWhite) {
        keyOuterLightBackground(tctx, 256, 256);
      }

      const targetW = wNorm * fullW;
      const targetH = hNorm * fullH;
      const dx = cxNorm * fullW - targetW / 2;
      const dy = cyNorm * fullH - targetH / 2;
      offCtx.drawImage(tmp, dx, dy, targetW, targetH);
      blitToOut();
      tex.needsUpdate = true;
      opts.onAsyncTextureLoad?.();
    };
    img.src = url;
  };

  if (opts.frontGraphicUrl) {
    const sc = opts.frontGraphicScale || 0.72;
    drawAsyncGraphic(
      opts.frontGraphicUrl,
      0.5,
      0.43,
      sc * 0.78,
      sc * 0.78,
      opts.frontGraphicCropRect,
      !opts.frontGraphicCropRect,
    );
  }
  for (const p of asyncImagePatches) {
    const url = p.imageId ? opts.imageAssets[p.imageId] : undefined;
    if (url) {
      drawAsyncGraphic(url, p.x, p.y, p.w, p.h, p.cropRect, !p.cropRect);
    }
  }

  return tex;
}

function filterPanels(panels: GarmentPanelSpec[] | undefined, surfaces: GarmentSurface[]) {
  if (!panels || panels.length === 0) return [];
  const set = new Set(surfaces);
  return panels.filter((p) => set.has(p.surface));
}

function filterTrim(lines: GarmentTrimLineSpec[] | undefined, surfaces: GarmentSurface[]) {
  if (!lines || lines.length === 0) return [];
  const set = new Set(surfaces);
  return lines.filter((t) => set.has(t.surface));
}

function filterPatches(patches: GarmentPatchSpec[] | undefined, surfaces: GarmentSurface[]) {
  if (!patches || patches.length === 0) return [];
  const set = new Set(surfaces);
  return patches.filter((p) => set.has(p.surface));
}

export function hasDetailedUpperGraphics(upper: UpperGarmentState): boolean {
  return Boolean(
    (upper.panels && upper.panels.length > 0) ||
      (upper.trimLines && upper.trimLines.length > 0) ||
      (upper.patches && upper.patches.length > 0) ||
      (upper.closure && upper.closure !== 'none') ||
      upper.cuffColor ||
      upper.hemColor ||
      upper.trimColor ||
      upper.frontGraphicCropRect,
  );
}

export function hasDetailedLowerGraphics(lower: LowerGarmentState): boolean {
  return Boolean(
    (lower.panels && lower.panels.length > 0) ||
      (lower.trimLines && lower.trimLines.length > 0) ||
      (lower.patches && lower.patches.length > 0) ||
      lower.cuffColor ||
      lower.trimColor ||
      lower.waistbandColor,
  );
}

/**
 * Creates a 6-material array [+X, -X, +Y, -Y, +Z, -Z] for the torso RoundedBoxGeometry
 * with crisp UV-mapped panels, seams, trim, zippers, numbers, and patches.
 */
export function buildTorsoFaceMaterials(
  upper: UpperGarmentState,
  baseMat: THREE.MeshStandardMaterial,
  imageAssets: Record<string, string>,
  maxAnisotropy: number,
  onAsyncTextureLoad?: () => void,
): THREE.MeshStandardMaterial[] {
  const frontUrl = upper.frontGraphicImageId
    ? imageAssets[upper.frontGraphicImageId]
    : undefined;
  const backUrl = upper.backGraphicImageId
    ? imageAssets[upper.backGraphicImageId]
    : undefined;

  // If user specified trimColor and no explicit trimLines, add subtle chest/hem accent? Keep exact to panels/trimLines.
  const frontTex = buildSurfaceCanvasTexture({
    width: 512,
    height: 512,
    baseColor: upper.color,
    secondaryColor: upper.secondaryColor,
    pattern: upper.pattern,
    panels: filterPanels(upper.panels, ['front']),
    trimLines: filterTrim(upper.trimLines, ['front']),
    patches: filterPatches(upper.patches, ['front']),
    closure: upper.closure,
    zipperColor: upper.zipperColor || upper.trimColor,
    hemColor: upper.hemColor,
    frontGraphicUrl: upper.closure === 'open_front' ? undefined : frontUrl,
    frontGraphicCropRect: upper.frontGraphicCropRect,
    frontGraphicScale: upper.graphicScale,
    imageAssets,
    maxAnisotropy,
    onAsyncTextureLoad,
  });

  const backPanels = filterPanels(upper.panels, ['back']);
  const backTrim = filterTrim(upper.trimLines, ['back']);
  const backPatches = filterPatches(upper.patches, ['back']);
  const needsBackCanvas =
    backPanels.length > 0 ||
    backTrim.length > 0 ||
    backPatches.length > 0 ||
    Boolean(backUrl) ||
    Boolean(upper.hemColor);

  const frontMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: frontTex,
    roughness: 0.72,
    metalness: 0.03,
  });

  let backMat: THREE.MeshStandardMaterial;
  if (needsBackCanvas) {
    const backTex = buildSurfaceCanvasTexture({
      width: 512,
      height: 512,
      baseColor: upper.color,
      secondaryColor: upper.secondaryColor,
      pattern: upper.pattern,
      panels: backPanels,
      trimLines: backTrim,
      patches: backPatches,
      hemColor: upper.hemColor,
      frontGraphicUrl: backUrl,
      frontGraphicScale: upper.graphicScale,
      imageAssets,
      maxAnisotropy,
      onAsyncTextureLoad,
    });
    backMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: backTex,
      roughness: 0.72,
      metalness: 0.03,
    });
  } else {
    backMat = baseMat.clone();
  }

  const sideMatL = baseMat.clone();
  const sideMatR = baseMat.clone();
  const topMat = baseMat.clone();
  const botMat = baseMat.clone();

  return [sideMatL, sideMatR, topMat, botMat, frontMat, backMat];
}

/**
 * Builds 6-material arrays for upper & lower sleeve segments on a given arm side,
 * seamlessly mapping y=0..0.56 to upperSleeve and y=0.56..1.0 to lowerSleeve.
 */
export function buildSleeveFaceMaterials(
  side: 'left' | 'right',
  segment: 'upper' | 'lower' | 'short',
  upper: UpperGarmentState,
  baseMat: THREE.MeshStandardMaterial,
  imageAssets: Record<string, string>,
  maxAnisotropy: number,
  onAsyncTextureLoad?: () => void,
): THREE.MeshStandardMaterial[] {
  const sideSurface: GarmentSurface = side === 'left' ? 'left_sleeve' : 'right_sleeve';
  const sleeveSurfaces: GarmentSurface[] = [sideSurface, 'both_sleeves'];
  const panels = filterPanels(upper.panels, sleeveSurfaces);
  const trim = filterTrim(upper.trimLines, sleeveSurfaces);
  const patches = filterPatches(upper.patches, sleeveSurfaces);

  const hasDetail =
    panels.length > 0 || trim.length > 0 || patches.length > 0 || Boolean(upper.cuffColor);

  if (!hasDetail) {
    return [
      baseMat.clone(),
      baseMat.clone(),
      baseMat.clone(),
      baseMat.clone(),
      baseMat.clone(),
      baseMat.clone(),
    ];
  }

  const yRange: [number, number] =
    segment === 'upper'
      ? [0, 0.56]
      : segment === 'lower'
        ? [0.56, 1.0]
        : [0, 0.42];

  const outerTex = buildSurfaceCanvasTexture({
    width: 256,
    height: 512,
    yRange,
    baseColor: upper.color,
    secondaryColor: upper.secondaryColor,
    pattern: upper.pattern,
    panels,
    trimLines: trim,
    patches,
    cuffColor: segment === 'lower' ? upper.cuffColor : undefined,
    imageAssets,
    maxAnisotropy,
    onAsyncTextureLoad,
  });

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: outerTex,
    roughness: 0.72,
    metalness: 0.03,
  });

  // Also apply cuff band around front/back/inner on lower sleeve if cuffColor is set
  let bandMat: THREE.MeshStandardMaterial | null = null;
  if (segment === 'lower' && upper.cuffColor) {
    const bandTex = buildSurfaceCanvasTexture({
      width: 256,
      height: 512,
      yRange,
      baseColor: upper.color,
      secondaryColor: upper.secondaryColor,
      pattern: upper.pattern,
      panels: [],
      trimLines: [],
      patches: [],
      cuffColor: upper.cuffColor,
      imageAssets,
      maxAnisotropy,
    });
    bandMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bandTex,
      roughness: 0.72,
      metalness: 0.03,
    });
  }

  const fallback = () => (bandMat ? bandMat.clone() : baseMat.clone());
  // Left arm is at +X so outer face is index 0 (+X). Right arm is at -X so outer face is index 1 (-X).
  if (side === 'left') {
    return [outerMat, fallback(), baseMat.clone(), baseMat.clone(), fallback(), fallback()];
  }
  return [fallback(), outerMat, baseMat.clone(), baseMat.clone(), fallback(), fallback()];
}

/**
 * Builds 6-material arrays for upper & lower trouser leg segments with seamless
 * knee alignment (upper: y=0..0.53, lower: y=0.53..1.0).
 */
export function buildTrouserFaceMaterials(
  side: 'left' | 'right',
  segment: 'upper' | 'lower' | 'short',
  lower: LowerGarmentState,
  baseMat: THREE.MeshStandardMaterial,
  imageAssets: Record<string, string>,
  maxAnisotropy: number,
  onAsyncTextureLoad?: () => void,
): THREE.MeshStandardMaterial[] {
  const legKey: GarmentSurface = side === 'left' ? 'left_leg' : 'right_leg';
  const yRange: [number, number] =
    segment === 'upper'
      ? [0, 0.53]
      : segment === 'lower'
        ? [0.53, 1.0]
        : [0, 0.45];

  const frontSurfaces: GarmentSurface[] = ['legs_front', 'legs_lower', legKey];
  const backSurfaces: GarmentSurface[] = ['legs_back', 'legs_lower', legKey];
  const outerSurfaces: GarmentSurface[] = ['legs_outer', 'legs_lower', legKey];
  const innerSurfaces: GarmentSurface[] = ['legs_lower'];

  const makeFaceMat = (surfaces: GarmentSurface[]) => {
    const panels = filterPanels(lower.panels, surfaces);
    const trim = filterTrim(lower.trimLines, surfaces);
    const patches = filterPatches(lower.patches, surfaces);
    const hasDetail =
      panels.length > 0 ||
      trim.length > 0 ||
      patches.length > 0 ||
      Boolean(lower.cuffColor);

    if (!hasDetail) return baseMat.clone();

    const tex = buildSurfaceCanvasTexture({
      width: 256,
      height: 512,
      yRange,
      baseColor: lower.color,
      secondaryColor: lower.secondaryColor,
      pattern: lower.pattern,
      panels,
      trimLines: trim,
      patches,
      cuffColor: segment === 'lower' ? lower.cuffColor : undefined,
      imageAssets,
      maxAnisotropy,
      onAsyncTextureLoad,
    });
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.74,
      metalness: 0.03,
    });
  };

  const frontMat = makeFaceMat(frontSurfaces);
  const backMat = makeFaceMat(backSurfaces);
  const outerMat = makeFaceMat(outerSurfaces);
  const innerMat = makeFaceMat(innerSurfaces);

  // Left leg is at +X (outer = index 0, inner = index 1). Right leg is at -X (outer = index 1, inner = index 0).
  if (side === 'left') {
    return [outerMat, innerMat, baseMat.clone(), baseMat.clone(), frontMat, backMat];
  }
  return [innerMat, outerMat, baseMat.clone(), baseMat.clone(), frontMat, backMat];
}
