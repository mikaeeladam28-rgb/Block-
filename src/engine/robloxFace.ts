import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {
  EyebrowsFeatureState,
  EyeFeatureState,
  FaceState,
  FacialLineFeature,
  HeadShapeKind,
  MouthFeatureState,
} from './sceneSchema';
import {
  computeAlignedFacePlacement,
  computeTrimmedFaceBounds,
  type FaceContentBounds,
} from './faceAlignment';
import { keyOuterLightBackground, loadImageDataUrlTexture } from './textureUtils';

export interface BuiltRobloxFace {
  group: THREE.Group;
  bindHeadTarget: (
    faceMaterial: THREE.MeshStandardMaterial,
    headShape: HeadShapeKind,
    skinColor: string,
  ) => void;
  applyFace: (
    face: FaceState,
    imageAssets: Record<string, string>,
    skinColor?: string,
  ) => void;
  update: (elapsed: number, opacity: number) => void;
  dispose: () => void;
}

const ATLAS_SIZE = 1024;
const EMISSIVE_SIZE = 512;

// Maps head vertical coordinate (0..1.18) to canvas Y (0..ATLAS_SIZE) inside [0.10..0.90] safe band
const HEAD_Y_MIN = 0.06;
const HEAD_Y_MAX = 1.12;

export function headYToAtlasV(vy: number): number {
  const norm = (vy - HEAD_Y_MIN) / (HEAD_Y_MAX - HEAD_Y_MIN);
  return THREE.MathUtils.clamp(0.1 + norm * 0.8, 0.03, 0.97);
}

function vyToPy(vy: number, size = ATLAS_SIZE): number {
  return (1 - headYToAtlasV(vy)) * size;
}

function nxToPx(nx: number, size = ATLAS_SIZE): number {
  return size / 2 + nx * (size * 0.285);
}

function nyToPy(ny: number, size = ATLAS_SIZE): number {
  // Aligns ny=0.18 with eyes (vy=0.68) and ny=-0.45 with mouth (vy=0.37)
  const eyePy = vyToPy(0.68, size);
  return eyePy - (ny - 0.18) * (size * 0.37);
}

/**
 * Draws a tapered, smooth vector stroke onto a 2D canvas so facial lines look like clean PS2/stylized inkwork.
 */
function drawTaperedCurve(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  maxWidth: number,
  tapered: boolean,
) {
  if (pts.length < 2) return;
  if (!tapered) {
    ctx.lineWidth = maxWidth;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
    return;
  }

  const leftEdge: Array<[number, number]> = [];
  const rightEdge: Array<[number, number]> = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const t = i / (n - 1);
    const halfW = (maxWidth * 0.5) * (0.18 + 0.82 * Math.pow(Math.sin(t * Math.PI), 0.72));
    leftEdge.push([pts[i][0] + nx * halfW, pts[i][1] + ny * halfW]);
    rightEdge.push([pts[i][0] - nx * halfW, pts[i][1] - ny * halfW]);
  }

  ctx.beginPath();
  ctx.moveTo(leftEdge[0][0], leftEdge[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(leftEdge[i][0], leftEdge[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(rightEdge[i][0], rightEdge[i][1]);
  ctx.closePath();
  ctx.fill();
}

function sampleQuadBezier(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  steps = 22,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * x0 + 2 * u * t * cx + t * t * x1,
      u * u * y0 + 2 * u * t * cy + t * t * y1,
    ]);
  }
  return pts;
}

function paintFacialLinesLayer(
  ctx: CanvasRenderingContext2D,
  lines: FacialLineFeature[],
  size = ATLAS_SIZE,
) {
  if (!lines.length) return;
  const s = size / ATLAS_SIZE;

  const drawSingleLine = (line: FacialLineFeature, sign: -1 | 1, useExplicitX: boolean) => {
    const col = line.color || '#3b281e';
    const alpha = line.opacity ?? 0.8;
    const tapered = line.tapered ?? true;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const strokeW = Math.max(3.4 * s, 7.5 * s * (line.thickness ?? 1));

    if (line.kind === 'custom_stroke' && line.points && line.points.length >= 2) {
      const mapped = line.points.map(([px, py]) => [
        nxToPx(useExplicitX ? px : px * sign, size),
        nyToPy(py, size),
      ] as [number, number]);
      drawTaperedCurve(ctx, mapped, strokeW, tapered);
      ctx.restore();
      return;
    }

    let defX = 0.42;
    let defY = -0.18;
    let defLen = 0.3;
    let defAngle = -28;
    let defCurve = 0.07;

    switch (line.kind) {
      case 'cheek_line':
        defX = 0.42;
        defY = -0.2;
        defLen = 0.28;
        defAngle = -30;
        defCurve = 0.08;
        break;
      case 'nasolabial':
        defX = 0.26;
        defY = -0.18;
        defLen = 0.22;
        defAngle = -68;
        defCurve = 0.06;
        break;
      case 'under_eye':
        defX = 0.38;
        defY = 0.07;
        defLen = 0.22;
        defAngle = 6;
        defCurve = -0.09;
        break;
      case 'forehead':
        defX = 0;
        defY = 0.54;
        defLen = 0.36;
        defAngle = 0;
        defCurve = 0.03;
        break;
      case 'scar':
        defX = 0.38;
        defY = 0.06;
        defLen = 0.36;
        defAngle = -55;
        defCurve = 0.02;
        break;
      case 'chin_line':
        defX = 0;
        defY = -0.68;
        defLen = 0.16;
        defAngle = 0;
        defCurve = -0.05;
        break;
      case 'jaw_line':
        defX = 0.5;
        defY = -0.44;
        defLen = 0.3;
        defAngle = -36;
        defCurve = 0.05;
        break;
    }

    const nx = useExplicitX
      ? (line.x ?? defX * sign)
      : Math.abs(line.x ?? defX) * sign;
    const ny = line.y ?? defY;
    const halfPx = ((line.length ?? defLen) * (size * 0.285)) / 2;
    const angleDeg = line.angleDeg ?? defAngle;
    const rad = ((useExplicitX ? angleDeg : angleDeg * sign) * Math.PI) / 180;
    const curvePx = (line.curve ?? defCurve) * (size * 0.16);

    ctx.translate(nxToPx(nx, size), nyToPy(ny, size));
    ctx.rotate(-rad);
    const pts = sampleQuadBezier(-halfPx, 0, 0, curvePx, halfPx, 0);
    drawTaperedCurve(ctx, pts, strokeW, tapered);

    if (line.kind === 'scar') {
      ctx.lineWidth = Math.max(2 * s, strokeW * 0.55);
      for (const tx of [-halfPx * 0.45, 0, halfPx * 0.45]) {
        ctx.beginPath();
        ctx.moveTo(tx, -9 * s);
        ctx.lineTo(tx, 9 * s);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  for (const line of lines) {
    if (line.side === 'both') {
      drawSingleLine(line, -1, false);
      drawSingleLine(line, 1, false);
    } else if (line.x !== undefined) {
      drawSingleLine(line, line.x >= 0 ? 1 : -1, true);
    } else if (line.side === 'left') {
      drawSingleLine(line, -1, false);
    } else if (line.side === 'right') {
      drawSingleLine(line, 1, false);
    } else {
      drawSingleLine(line, 1, true);
    }
  }
}

function paintEyebrowsLayer(
  ctx: CanvasRenderingContext2D,
  eb: EyebrowsFeatureState,
  size = ATLAS_SIZE,
) {
  if (!eb.visible || eb.style === 'none') return;
  const s = size / ATLAS_SIZE;
  const col = eb.color || '#111827';
  const baseThick =
    eb.style === 'thick' || eb.style === 'furrowed'
      ? 30
      : eb.style === 'thin'
        ? 12
        : 20;
  const thick = Math.max(7, baseThick * (eb.thickness || 1)) * s;
  const spacingShift = (eb.spacing ?? 0) * (size * 0.24);

  const drawBrow = (side: -1 | 1) => {
    // side = +1 is character-left (viewer-right, uses left* overrides); side = -1 is character-right (viewer-left, uses right* overrides)
    const isCharLeft = side === 1;
    const perSideX = (isCharLeft ? eb.leftOffsetX : eb.rightOffsetX) ?? 0;
    const perSideY = (isCharLeft ? eb.leftOffsetY : eb.rightOffsetY) ?? 0;
    const perSideW = (isCharLeft ? eb.leftWidthScale : eb.rightWidthScale) ?? (eb.widthScale ?? 1);
    const perSideArch = isCharLeft ? eb.leftArch : eb.rightArch;

    const baseCx = side === -1 ? size * 0.345 : size * 0.655;
    const cx = baseCx + side * spacingShift + perSideX * (size * 0.28);
    const baseY = vyToPy(0.855 + eb.offsetY + perSideY, size);

    const defaultStyleTilt =
      eb.style === 'angry'
        ? -20
        : eb.style === 'furrowed'
          ? -14
          : eb.style === 'slanted'
            ? -12
            : eb.style === 'sad'
              ? 16
              : 0;

    const explicitDeg = isCharLeft
      ? (eb.leftTiltDeg ?? (eb.tiltDeg || defaultStyleTilt))
      : (eb.rightTiltDeg ?? (eb.tiltDeg || defaultStyleTilt));

    const angleRad = (explicitDeg * side * Math.PI) / 180;
    const dy = eb.style === 'raised' ? -14 * s : 0;
    const archVal = perSideArch !== undefined ? perSideArch : eb.arch;
    const archAmt =
      archVal !== undefined
        ? archVal * 46 * s
        : eb.style === 'arched'
          ? 30 * s
          : eb.style === 'raised'
            ? 26 * s
            : eb.style === 'flat'
              ? 0
              : 9 * s;

    const halfLen = 84 * perSideW * s;
    const innerX = -side * halfLen;
    const outerX = side * halfLen;

    ctx.save();
    ctx.translate(cx, baseY + dy);
    ctx.rotate(angleRad);
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (
      eb.style === 'thick' ||
      eb.style === 'furrowed' ||
      eb.style === 'slanted' ||
      eb.style === 'flat' ||
      eb.style === 'arched' ||
      eb.style === 'angry'
    ) {
      // Sculpted stylized PS2 eyebrow: bold beveled inner head, peak/arch at ~60% outward, clean tapered tail
      const hIn = thick * 0.56;
      const hMid = thick * 0.52;
      const hOut = thick * 0.22;
      const peakX = innerX + (outerX - innerX) * 0.56;
      ctx.beginPath();
      ctx.moveTo(innerX, -hIn);
      ctx.quadraticCurveTo(peakX, -archAmt - hMid, outerX, -hOut);
      ctx.quadraticCurveTo(outerX + side * 6 * s, 0, outerX, hOut);
      ctx.quadraticCurveTo(peakX, -archAmt + hMid * 0.6, innerX, hIn);
      ctx.quadraticCurveTo(innerX - side * 5 * s, 0, innerX, -hIn);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(innerX, 3 * s);
      ctx.quadraticCurveTo(0, -archAmt, outerX, 5 * s);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawBrow(-1);
  drawBrow(1);
}

function paintSingleEyeLayer(
  ctx: CanvasRenderingContext2D,
  eye: EyeFeatureState,
  side: 'left' | 'right',
  emissiveMode = false,
  size = ATLAS_SIZE,
) {
  if (!eye.visible) return;
  if (emissiveMode && eye.glowIntensity <= 0) return;

  const s = size / ATLAS_SIZE;
  // leftEye = character left (+X, viewer-right), rightEye = character right (-X, viewer-left)
  const sideSign = side === 'left' ? 1 : -1;
  const cx = size * (0.5 + sideSign * 0.155) + eye.offsetX * (size * 0.42);
  const cy = vyToPy(0.68 + eye.offsetY, size);

  const sclera = eye.scleraColor || '#181c22';
  const iris = eye.irisColor || sclera;
  const pupil = eye.pupilColor || '#0f172a';
  const isGlowing = eye.glowIntensity > 0;
  const glowCol = eye.glowColor || iris || sclera;
  const isLightSclera = sclera.toLowerCase() !== iris.toLowerCase();

  const sc = eye.scale || 1;
  const wScale = (eye.widthScale ?? 1) * sc;
  const hScale = (eye.heightScale ?? 1) * sc;
  // Positive tiltDeg lifts outer eye corner up on both sides
  const tiltRad = ((eye.tiltDeg ?? 0) * -sideSign * Math.PI) / 180;
  const irisScale = eye.irisScale ?? 1;
  const irisDx = (eye.irisOffsetX ?? 0) * 38 * s;
  const irisDy = -(eye.irisOffsetY ?? 0) * 32 * s;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);
  ctx.scale(wScale, hScale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawLids = (rx: number, ry: number, archOffset = 0) => {
    if (emissiveMode) return;
    const lidCol = eye.eyelidColor || '#111827';
    if (eye.eyelidStyle === 'none') return;
    if (eye.eyelidStyle === 'hooded') {
      ctx.save();
      ctx.fillStyle = lidCol;
      ctx.beginPath();
      ctx.ellipse(0, -ry * 0.45 + archOffset, rx * 1.06, ry * 0.65, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (eye.eyelidStyle === 'thick_lash' || eye.eyelidStyle === 'upper_line' || isLightSclera) {
      ctx.strokeStyle = lidCol;
      ctx.lineWidth = (eye.eyelidStyle === 'thick_lash' ? 18 : 13) * s;
      ctx.beginPath();
      ctx.moveTo(-rx * 1.05, archOffset + 2 * s);
      ctx.quadraticCurveTo(0, -ry * 1.25 + archOffset, rx * 1.05, archOffset + 2 * s);
      ctx.stroke();
    }
  };

  if (eye.shape === 'closed') {
    ctx.strokeStyle = isGlowing ? glowCol : '#181c22';
    ctx.lineWidth = 15 * s;
    ctx.beginPath();
    ctx.moveTo(-64 * s, 0);
    ctx.quadraticCurveTo(0, 22 * s, 64 * s, 0);
    ctx.stroke();
  } else if (eye.shape === 'wink') {
    ctx.strokeStyle = isGlowing ? glowCol : '#181c22';
    ctx.lineWidth = 15 * s;
    ctx.beginPath();
    ctx.arc(0, 22 * s, 52 * s, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (eye.shape === 'happy_arc') {
    ctx.strokeStyle = isGlowing ? glowCol : '#181c22';
    ctx.lineWidth = 15 * s;
    ctx.beginPath();
    ctx.arc(0, 26 * s, 54 * s, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (eye.shape === 'narrow' || eye.shape === 'half_lidded' || eye.shape === 'sharp') {
    const rx = (eye.shape === 'sharp' ? 82 : 76) * s;
    const ry = (eye.shape === 'half_lidded' ? 42 : eye.shape === 'sharp' ? 32 : 38) * s;

    // Sharp almond/stylized narrow eye opening (outer side points slightly higher)
    const innerX = -sideSign * rx;
    const outerX = sideSign * rx;
    const innerY = 4 * s;
    const outerY = eye.shape === 'sharp' ? -8 * s : -3 * s;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(innerX, innerY);
    ctx.quadraticCurveTo(0, -ry * 1.28, outerX, outerY);
    ctx.quadraticCurveTo(0, ry * 1.12, innerX, innerY);
    ctx.closePath();

    ctx.fillStyle = emissiveMode ? glowCol : isGlowing ? glowCol : sclera;
    ctx.fill();
    ctx.clip();

    if (!emissiveMode) {
      if (iris !== sclera || isLightSclera) {
        const irisR = Math.max(18 * s, ry * 0.98 * irisScale);
        ctx.fillStyle = isGlowing ? glowCol : iris;
        ctx.beginPath();
        ctx.arc(irisDx, irisDy - 2 * s, irisR, 0, Math.PI * 2);
        ctx.fill();

        if (pupil !== iris && !isGlowing) {
          ctx.fillStyle = pupil;
          ctx.beginPath();
          ctx.arc(irisDx, irisDy - 2 * s, irisR * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isLightSclera) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(
            irisDx - irisR * 0.34,
            irisDy - irisR * 0.36,
            Math.max(4 * s, irisR * 0.22),
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      // Classic PS2 subtle upper-lid shading strip inside sclera
      if (isLightSclera && !isGlowing) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(-rx - 10, -ry * 1.4, (rx + 10) * 2, ry * 0.58);
      }

      if (eye.shape === 'half_lidded') {
        ctx.fillStyle = eye.eyelidColor || '#1e293b';
        ctx.fillRect(-rx - 10, -ry * 1.4, (rx + 10) * 2, ry * 0.85);
      }
    }
    ctx.restore();

    // Stylized upper lash & delicate lower lid line
    if (!emissiveMode && (isLightSclera || eye.eyelidStyle !== 'none')) {
      const lidCol = eye.eyelidColor || '#111827';
      ctx.fillStyle = lidCol;
      ctx.strokeStyle = lidCol;
      const upperPts = sampleQuadBezier(
        innerX * 1.04,
        innerY + 1 * s,
        0,
        -ry * 1.32,
        outerX * 1.09,
        outerY - 2 * s,
      );
      drawTaperedCurve(
        ctx,
        upperPts,
        (eye.eyelidStyle === 'thick_lash' ? 14 : 10) * s,
        true,
      );

      const lowerAlpha = eye.lowerLidOpacity ?? 0.55;
      if (lowerAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= lowerAlpha;
        ctx.lineWidth = 3.5 * s;
        ctx.beginPath();
        ctx.moveTo(innerX * 0.72, innerY + ry * 0.34);
        ctx.quadraticCurveTo(0, ry * 1.05, outerX * 0.9, outerY + ry * 0.28);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (eye.shape === 'anime') {
    const rx = 58 * s;
    const ry = 64 * s;
    ctx.fillStyle = emissiveMode ? glowCol : sclera;
    ctx.beginPath();
    ctx.ellipse(0, 4 * s, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!emissiveMode) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 4 * s, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = isGlowing ? glowCol : iris;
      ctx.beginPath();
      ctx.ellipse(irisDx, 6 * s + irisDy, 40 * s * irisScale, 48 * s * irisScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!isGlowing || pupil !== iris) {
        ctx.fillStyle = pupil;
        ctx.beginPath();
        ctx.ellipse(irisDx, 8 * s + irisDy, 19 * s * irisScale, 24 * s * irisScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(irisDx - 16 * s, irisDy - 14 * s, 11 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawLids(rx * 1.03, ry, 2 * s);
    }
  } else if (eye.shape === 'round') {
    const r = 52 * s;
    ctx.fillStyle = emissiveMode ? glowCol : sclera;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    if (!emissiveMode) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      if (iris !== sclera) {
        ctx.fillStyle = isGlowing ? glowCol : iris;
        ctx.beginPath();
        ctx.arc(irisDx, irisDy, 32 * s * irisScale, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pupil !== iris && !isGlowing) {
        ctx.fillStyle = pupil;
        ctx.beginPath();
        ctx.arc(irisDx, irisDy, 16 * s * irisScale, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isLightSclera) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(irisDx - 10 * s, irisDy - 10 * s, 7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      drawLids(r, r, 0);
    }
  } else {
    // Classic Roblox vertical pill eye
    ctx.fillStyle = emissiveMode ? glowCol : isGlowing ? glowCol : sclera;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32 * s, 54 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!emissiveMode) {
      if (iris !== sclera) {
        ctx.fillStyle = isGlowing ? glowCol : iris;
        ctx.beginPath();
        ctx.ellipse(irisDx * 0.5, irisDy * 0.5, 20 * s * irisScale, 30 * s * irisScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pupil !== iris && !isGlowing) {
        ctx.fillStyle = pupil;
        ctx.beginPath();
        ctx.ellipse(irisDx * 0.5, irisDy * 0.5, 10 * s * irisScale, 16 * s * irisScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      drawLids(32 * s, 54 * s, 0);
    }
  }

  ctx.restore();
}

function paintNose2DLayer(
  ctx: CanvasRenderingContext2D,
  face: FaceState,
  size = ATLAS_SIZE,
) {
  const n = face.nose;
  if (!n.visible || (n.style !== 'minimal_2d' && n.style !== 'line_2d')) return;
  const s = size / ATLAS_SIZE;
  const cx = size / 2;
  const cy = vyToPy(0.54 + n.offsetY, size);
  const sc = n.scale || 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.strokeStyle = n.color || 'rgba(65, 38, 22, 0.36)';
  ctx.fillStyle = n.color || 'rgba(65, 38, 22, 0.36)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (n.style === 'line_2d') {
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(4 * s, -28 * s);
    ctx.lineTo(-4 * s, 8 * s);
    ctx.lineTo(7 * s, 12 * s);
    ctx.stroke();
  } else {
    // Minimal crisp anime/PS2 nose tick
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, 6 * s);
    ctx.quadraticCurveTo(0, 12 * s, 8 * s, 5 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMouthLayer(
  ctx: CanvasRenderingContext2D,
  m: MouthFeatureState,
  size = ATLAS_SIZE,
) {
  if (!m.visible || m.style === 'none') return;
  const s = size / ATLAS_SIZE;
  const cx = size / 2 + (m.offsetX ?? 0) * (size * 0.28);
  const cy = vyToPy(0.35 + m.offsetY, size);

  const col = m.color || '#181c22';
  const sc = m.scale || 1;
  const wScale = (m.widthScale ?? 1) * sc;
  const lineW = Math.max(7, 15 * (m.thickness ?? 1)) * s;
  const tiltRad = ((m.tiltDeg ?? 0) * Math.PI) / 180;
  // side 'right' lifts viewer-right (+X) corner; side 'left' lifts viewer-left (-X) corner
  const smirkDir = m.side === 'left' ? -1 : 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);
  ctx.scale(wScale, sc);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (m.style === 'smile') {
    ctx.beginPath();
    ctx.arc(0, -52 * s, 76 * s, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();
  } else if (m.style === 'happy' || m.style === 'grin') {
    const rad = (m.style === 'grin' ? 84 : 72) * s;
    ctx.beginPath();
    ctx.arc(0, -34 * s, rad, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    if (m.teethVisible !== false) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-rad * 0.72, -31 * s, rad * 1.44, 20 * s);
    }
  } else if (m.style === 'neutral' || m.style === 'flat_line') {
    ctx.beginPath();
    ctx.moveTo(-70 * s, 0);
    ctx.lineTo(70 * s, 0);
    ctx.stroke();
  } else if (m.style === 'sad' || m.style === 'frown') {
    ctx.beginPath();
    ctx.arc(0, 56 * s, 66 * s, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  } else if (m.style === 'angry') {
    ctx.beginPath();
    ctx.moveTo(-72 * s, 16 * s);
    ctx.quadraticCurveTo(0, -28 * s, 72 * s, 16 * s);
    ctx.stroke();
  } else if (m.style === 'surprised') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 30 * s, 38 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (m.style === 'smirk' || m.style === 'wide_smirk' || m.style === 'tooth_smirk') {
    const span = (m.style === 'wide_smirk' ? 98 : 82) * s;
    const xStart = -span * smirkDir;
    const xEnd = span * smirkDir;
    const curveDip = (m.curve ?? 0.35) * 30 * s;

    if (m.style === 'tooth_smirk' || m.teethVisible) {
      ctx.beginPath();
      ctx.moveTo(xStart * 0.85, 8 * s);
      ctx.quadraticCurveTo(xEnd * 0.25, 16 * s + curveDip * 0.3, xEnd, -22 * s);
      ctx.quadraticCurveTo(xEnd * 0.3, -2 * s, xStart * 0.85, 8 * s);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(4 * s, lineW * 0.65);
      ctx.stroke();
    } else {
      const pts = sampleQuadBezier(
        xStart,
        8 * s,
        xEnd * 0.32,
        14 * s + curveDip,
        xEnd,
        -20 * s,
      );
      drawTaperedCurve(ctx, pts, lineW * 0.85, true);

      // Subtle lifted corner crease
      ctx.lineWidth = Math.max(2.5 * s, lineW * 0.38);
      ctx.beginPath();
      ctx.moveTo(xEnd - 4 * s * smirkDir, -24 * s);
      ctx.lineTo(xEnd + 6 * s * smirkDir, -14 * s);
      ctx.stroke();
    }
  } else if (m.style === 'open_talk') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 44 * s, 30 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Assigns frontal-focused cylindrical UV coordinates to classic & round heads,
 * mapping [-56°..+56°] horizontally into [0.10..0.90] and y=[0.06..1.12] into [0.10..0.90].
 * Back and seam vertices remain monotonically clamped inside pure-skin borders [0.03..0.08] / [0.92..0.97].
 */
export function applyHeadFaceUVs(geo: THREE.BufferGeometry, shape: HeadShapeKind) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;

  const MAX_ANGLE = THREE.MathUtils.degToRad(56);

  if (shape === 'blocky') {
    // Remap front face (+Z) of RoundedBoxGeometry into [0.10..0.90, 0.10..0.90]
    const nrm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const nz = nrm ? nrm.getZ(i) : 0;
      const pz = pos.getZ(i);
      if (nz > 0.5 && pz > 0.35) {
        const u = THREE.MathUtils.clamp(0.1 + ((pos.getX(i) + 0.62) / 1.24) * 0.8, 0.1, 0.9);
        const v = headYToAtlasV(pos.getY(i));
        uv.setXY(i, u, v);
      } else {
        uv.setXY(i, 0.03, 0.03);
      }
    }
    uv.needsUpdate = true;
    return;
  }

  // For LatheGeometry(48 segments, phiStart=-PI) or SphereGeometry(48x24, phiStart=-PI/2):
  // compute monotonic phi from vertex grid or atan2, preserving the back seam cleanly.
  if (shape === 'classic') {
    const radialSegs = 48;
    const ptsCount = Math.round(pos.count / (radialSegs + 1));
    if (ptsCount * (radialSegs + 1) === pos.count) {
      for (let i = 0; i <= radialSegs; i++) {
        const phi = -Math.PI + (i / radialSegs) * Math.PI * 2;
        let u: number;
        if (phi < -MAX_ANGLE) {
          u = 0.03 + 0.07 * Math.max(0, 1 + (phi + MAX_ANGLE) / 0.35);
        } else if (phi > MAX_ANGLE) {
          u = 0.97 - 0.07 * Math.max(0, 1 - (phi - MAX_ANGLE) / 0.35);
        } else {
          u = 0.5 + (phi / MAX_ANGLE) * 0.4;
        }
        for (let j = 0; j < ptsCount; j++) {
          const idx = i * ptsCount + j;
          const v = headYToAtlasV(pos.getY(idx));
          uv.setXY(idx, u, v);
        }
      }
      uv.needsUpdate = true;
      return;
    }
  }

  if (shape === 'round') {
    const wSegs = 48;
    const hSegs = 24;
    const cols = wSegs + 1;
    if (cols * (hSegs + 1) === pos.count) {
      for (let iy = 0; iy <= hSegs; iy++) {
        for (let ix = 0; ix <= wSegs; ix++) {
          const idx = iy * cols + ix;
          const phi = -Math.PI + (ix / wSegs) * Math.PI * 2;
          let u: number;
          if (phi < -MAX_ANGLE) {
            u = 0.03 + 0.07 * Math.max(0, 1 + (phi + MAX_ANGLE) / 0.35);
          } else if (phi > MAX_ANGLE) {
            u = 0.97 - 0.07 * Math.max(0, 1 - (phi - MAX_ANGLE) / 0.35);
          } else {
            u = 0.5 + (phi / MAX_ANGLE) * 0.4;
          }
          const v = headYToAtlasV(pos.getY(idx));
          uv.setXY(idx, u, v);
        }
      }
      uv.needsUpdate = true;
      return;
    }
  }

  // Fallback cylindrical frontal projection
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    if (vz <= 0) {
      uv.setXY(i, vx < 0 ? 0.03 : 0.97, 0.03);
    } else {
      const phi = Math.atan2(vx, vz);
      const u = THREE.MathUtils.clamp(0.5 + (phi / MAX_ANGLE) * 0.4, 0.03, 0.97);
      uv.setXY(i, u, headYToAtlasV(vy));
    }
  }
  uv.needsUpdate = true;
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();

/**
 * PS2-Style 2D Facial Texture + Modular Feature Layer Compositor.
 * - Maps a clean, de-lit 1024x1024 2D face texture directly onto the 3D head mesh via UVs.
 * - Preserves independent per-feature editing (eyes, eyebrows, mouth, facialLines, nose, skin color, eye glow).
 */
export function buildRobloxFace(
  initialFace: FaceState,
  maxAnisotropy: number,
  initialImages: Record<string, string>,
  onAsyncLoad?: () => void,
): BuiltRobloxFace {
  const group = new THREE.Group();
  group.name = 'ModularRobloxFace';

  // Primary 2D UV-mapped Face Atlas Canvas & Emissive Eye-Glow Canvas
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = ATLAS_SIZE;
  atlasCanvas.height = ATLAS_SIZE;
  const atlasCtx = atlasCanvas.getContext('2d')!;

  const atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = maxAnisotropy;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = EMISSIVE_SIZE;
  emissiveCanvas.height = EMISSIVE_SIZE;
  const emissiveCtx = emissiveCanvas.getContext('2d')!;

  const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;
  emissiveTex.anisotropy = maxAnisotropy;

  // Optional 3D nose (only visible when explicitly set to 'button' | 'pointed' | 'wide' or custom nose image)
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x5c6472,
    roughness: 0.6,
    metalness: 0.04,
  });
  const noseGroup = new THREE.Group();
  const noseButtonMesh = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.14, 0.14, 2, 0.04),
    noseMat,
  );
  noseButtonMesh.position.set(0, 0.57, 0.635);
  const noseImageGeo = new THREE.CylinderGeometry(
    0.636,
    0.636,
    0.28,
    12,
    1,
    true,
    -0.22,
    0.44,
  );
  const noseImageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const noseImageMesh = new THREE.Mesh(noseImageGeo, noseImageMat);
  noseImageMesh.position.set(0, 0.57, 0);
  noseGroup.add(noseButtonMesh, noseImageMesh);
  group.add(noseGroup);

  let targetFaceMat: THREE.MeshStandardMaterial | null = null;
  let currentSkinColor = '#727b8a';
  let currentFaceState: FaceState = initialFace;
  let currentImages: Record<string, string> = initialImages;
  let currentSig = '';
  let noseImgTex: THREE.Texture | null = null;

  // Cache for async custom dataURL feature images and computed trimmed bounds
  const loadedImgCache = new Map<string, HTMLImageElement>();
  const trimmedBoundsCache = new Map<string, FaceContentBounds>();
  const loadingImgSet = new Set<string>();

  const getAutoTrimmedBounds = (
    url: string,
    img: HTMLImageElement,
    removeBg: boolean,
  ): FaceContentBounds | undefined => {
    const cacheKey = `${url}::${removeBg ? 'keyed' : 'raw'}`;
    const existing = trimmedBoundsCache.get(cacheKey);
    if (existing) return existing;

    const nw = img.naturalWidth || 512;
    const nh = img.naturalHeight || 512;
    const probeW = Math.min(256, nw);
    const probeH = Math.min(256, Math.max(16, Math.round((nh / nw) * Math.min(256, nw))));
    const probe = document.createElement('canvas');
    probe.width = probeW;
    probe.height = probeH;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return undefined;
    pctx.drawImage(img, 0, 0, probeW, probeH);
    if (removeBg) {
      keyOuterLightBackground(pctx, probeW, probeH, { allowColoredBackdrop: true });
    }
    const data = pctx.getImageData(0, 0, probeW, probeH).data;
    const bounds = computeTrimmedFaceBounds(data, probeW, probeH);
    trimmedBoundsCache.set(cacheKey, bounds);
    return bounds;
  };

  const ensureImageLoaded = (
    url: string | undefined,
    onReady: () => void,
  ): HTMLImageElement | null => {
    if (!url) return null;
    const cached = loadedImgCache.get(url);
    if (cached && cached.complete && cached.naturalWidth > 0) return cached;
    if (!loadingImgSet.has(url)) {
      loadingImgSet.add(url);
      const img = new Image();
      img.onload = () => {
        loadingImgSet.delete(url);
        loadedImgCache.set(url, img);
        onReady();
      };
      img.onerror = () => {
        loadingImgSet.delete(url);
      };
      img.src = url;
    }
    return null;
  };

  const drawDirectFaceImage = (
    ctx: CanvasRenderingContext2D,
    url: string,
    img: HTMLImageElement,
    face: FaceState,
  ) => {
    const nw = img.naturalWidth || 512;
    const nh = img.naturalHeight || 512;
    const removeBg = face.fullFaceRemoveBackground !== false;
    const trimmedBounds = face.fullFaceCropRect
      ? undefined
      : getAutoTrimmedBounds(url, img, removeBg);

    const placement = computeAlignedFacePlacement({
      naturalWidth: nw,
      naturalHeight: nh,
      explicitCropRect: face.fullFaceCropRect,
      trimmedBounds,
      scale: face.fullFaceScale,
      widthScale: face.fullFaceWidthScale,
      heightScale: face.fullFaceHeightScale,
      offsetX: face.fullFaceOffsetX,
      offsetY: face.fullFaceOffsetY,
      rotationDeg: face.fullFaceRotationDeg,
      opacity: face.fullFaceOpacity,
    });

    const pxPerMeterX = (ATLAS_SIZE * 0.8) / 1.231;
    const pxPerMeterY = (ATLAS_SIZE * 0.8) / 1.06;
    const dw = Math.max(24, Math.round(placement.physW * pxPerMeterX));
    const dh = Math.max(24, Math.round(placement.physH * pxPerMeterY));

    const tmp = document.createElement('canvas');
    tmp.width = dw;
    tmp.height = dh;
    const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(
      img,
      placement.srcX,
      placement.srcY,
      placement.srcW,
      placement.srcH,
      0,
      0,
      dw,
      dh,
    );

    if (removeBg) {
      keyOuterLightBackground(tctx, dw, dh, { allowColoredBackdrop: true });
    }

    const cx = ATLAS_SIZE * 0.5 + placement.offsetX * (ATLAS_SIZE * 0.35);
    const cy = vyToPy(0.59 + placement.offsetY, ATLAS_SIZE);

    ctx.save();
    ctx.globalAlpha = placement.opacity;
    ctx.translate(cx, cy);
    if (Math.abs(placement.rotationDeg) > 0.01) {
      ctx.rotate((placement.rotationDeg * Math.PI) / 180);
    }
    ctx.drawImage(tmp, Math.round(-dw / 2), Math.round(-dh / 2), dw, dh);
    ctx.restore();
  };

  const drawCroppedLayer = (
    ctx: CanvasRenderingContext2D,
    url: string,
    img: HTMLImageElement,
    destX: number,
    destY: number,
    destW: number,
    destH: number,
    cropRect?: [number, number, number, number],
  ) => {
    const nw = img.naturalWidth || 512;
    const nh = img.naturalHeight || 512;
    const autoBounds = cropRect ? undefined : getAutoTrimmedBounds(url, img, true);
    const sx = cropRect
      ? Math.max(0, Math.min(1, cropRect[0])) * nw
      : (autoBounds?.minX ?? 0) * nw;
    const sy = cropRect
      ? Math.max(0, Math.min(1, cropRect[1])) * nh
      : (autoBounds?.minY ?? 0) * nh;
    const sw = cropRect
      ? Math.max(0.02, Math.min(1, cropRect[2])) * nw
      : (autoBounds?.spanX ?? 1) * nw;
    const sh = cropRect
      ? Math.max(0.02, Math.min(1, cropRect[3])) * nh
      : (autoBounds?.spanY ?? 1) * nh;

    const tmp = document.createElement('canvas');
    tmp.width = Math.max(64, Math.round(destW));
    tmp.height = Math.max(64, Math.round(destH));
    const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
    const scale = Math.min(tmp.width / sw, tmp.height / sh);
    const dw = Math.round(sw * scale);
    const dh = Math.round(sh * scale);
    const dx = Math.round((tmp.width - dw) / 2);
    const dy = Math.round((tmp.height - dh) / 2);
    tctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    keyOuterLightBackground(tctx, tmp.width, tmp.height);
    ctx.drawImage(tmp, destX, destY, destW, destH);
  };

  const renderAtlasAndEmissive = () => {
    const face = currentFaceState;
    const images = currentImages;

    // 1. Base flat skin color across entire atlas (zero lighting/shadows/perspective)
    atlasCtx.fillStyle = currentSkinColor || '#727b8a';
    atlasCtx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    emissiveCtx.fillStyle = '#000000';
    emissiveCtx.fillRect(0, 0, EMISSIVE_SIZE, EMISSIVE_SIZE);

    // 2. Direct literal Image-to-Face application (exact original design, aspect, & colors)
    const fullUrl = face.fullFaceImageId ? images[face.fullFaceImageId] : undefined;
    const isDirectReplace = Boolean(fullUrl) && face.fullFaceReplaceMode !== false;

    if (fullUrl) {
      const img = ensureImageLoaded(fullUrl, () => {
        renderAtlasAndEmissive();
        onAsyncLoad?.();
      });
      if (img) {
        drawDirectFaceImage(atlasCtx, fullUrl, img, face);
      }
    }

    if (!isDirectReplace) {
      // 3. Facial markings / lines layer
      paintFacialLinesLayer(atlasCtx, face.facialLines ?? [], ATLAS_SIZE);

      // 4. Eyebrows layer (custom image or crisp asymmetrical 2D PS2 layer)
      const browUrl = face.eyebrows.customImageId
        ? images[face.eyebrows.customImageId]
        : undefined;
      if (browUrl && face.eyebrows.visible) {
        const img = ensureImageLoaded(browUrl, () => {
          renderAtlasAndEmissive();
          onAsyncLoad?.();
        });
        if (img) {
          const by = vyToPy(0.87 + face.eyebrows.offsetY, ATLAS_SIZE) - 90;
          drawCroppedLayer(atlasCtx, browUrl, img, ATLAS_SIZE * 0.2, by, ATLAS_SIZE * 0.6, 180);
        }
      } else {
        paintEyebrowsLayer(atlasCtx, face.eyebrows, ATLAS_SIZE);
      }

      // 5. Left & Right Eye layers (independent)
      const paintEye = (side: 'left' | 'right', eye: EyeFeatureState) => {
        if (!eye.visible) return;
        const customUrl = eye.customImageId ? images[eye.customImageId] : undefined;
        if (customUrl) {
          const img = ensureImageLoaded(customUrl, () => {
            renderAtlasAndEmissive();
            onAsyncLoad?.();
          });
          if (img) {
            const sideSign = side === 'left' ? 1 : -1;
            const cx = ATLAS_SIZE * (0.5 + sideSign * 0.132) + eye.offsetX * (ATLAS_SIZE * 0.42);
            const cy = vyToPy(0.68 + eye.offsetY, ATLAS_SIZE);
            const sz = 180 * (eye.scale || 1);
            drawCroppedLayer(atlasCtx, customUrl, img, cx - sz / 2, cy - sz / 2, sz, sz);
          }
        } else {
          paintSingleEyeLayer(atlasCtx, eye, side, false, ATLAS_SIZE);
        }
        if (eye.glowIntensity > 0) {
          paintSingleEyeLayer(emissiveCtx, eye, side, true, EMISSIVE_SIZE);
        }
      };

      paintEye('left', face.leftEye);
      paintEye('right', face.rightEye);

      // 6. 2D Nose layer (if minimal_2d / line_2d)
      paintNose2DLayer(atlasCtx, face, ATLAS_SIZE);

      // 7. Mouth layer
      const mouthUrl = face.mouth.customImageId ? images[face.mouth.customImageId] : undefined;
      if (mouthUrl && face.mouth.visible) {
        const img = ensureImageLoaded(mouthUrl, () => {
          renderAtlasAndEmissive();
          onAsyncLoad?.();
        });
        if (img) {
          const cx = ATLAS_SIZE / 2 + (face.mouth.offsetX ?? 0) * (ATLAS_SIZE * 0.28);
          const cy = vyToPy(0.365 + face.mouth.offsetY, ATLAS_SIZE);
          const w = 260 * (face.mouth.scale || 1);
          const h = 130 * (face.mouth.scale || 1);
          drawCroppedLayer(atlasCtx, mouthUrl, img, cx - w / 2, cy - h / 2, w, h);
        }
      } else {
        paintMouthLayer(atlasCtx, face.mouth, ATLAS_SIZE);
      }
    }

    atlasTex.needsUpdate = true;
    emissiveTex.needsUpdate = true;

    if (targetFaceMat) {
      targetFaceMat.color.setHex(0xffffff);
      targetFaceMat.map = atlasTex;
      targetFaceMat.roughness = isDirectReplace ? 0.78 : 0.56;
      targetFaceMat.envMapIntensity = isDirectReplace ? 0.18 : 1.0;
      const maxGlow = isDirectReplace
        ? 0
        : Math.max(
            face.leftEye.visible ? face.leftEye.glowIntensity : 0,
            face.rightEye.visible ? face.rightEye.glowIntensity : 0,
          );
      if (maxGlow > 0) {
        targetFaceMat.emissive.setHex(0xffffff);
        targetFaceMat.emissiveMap = emissiveTex;
        targetFaceMat.emissiveIntensity = maxGlow;
      } else {
        targetFaceMat.emissive.setHex(0x000000);
        targetFaceMat.emissiveMap = null;
        targetFaceMat.emissiveIntensity = 0;
      }
      targetFaceMat.needsUpdate = true;
    }
  };

  const syncOptional3DNose = (face: FaceState, imageAssets: Record<string, string>) => {
    const fullUrl = face.fullFaceImageId ? imageAssets[face.fullFaceImageId] : undefined;
    if (fullUrl && face.fullFaceReplaceMode !== false) {
      noseGroup.visible = false;
      noseImgTex?.dispose();
      noseImgTex = null;
      return;
    }
    const nUrl = face.nose.customImageId ? imageAssets[face.nose.customImageId] : undefined;
    const is3DNose =
      face.nose.visible &&
      (Boolean(nUrl) ||
        face.nose.style === 'button' ||
        face.nose.style === 'pointed' ||
        face.nose.style === 'wide');

    noseGroup.visible = is3DNose;
    noseImgTex?.dispose();
    noseImgTex = null;

    if (!is3DNose) return;
    if (nUrl) {
      noseButtonMesh.visible = false;
      noseImageMesh.visible = true;
      noseImageMesh.position.y = 0.57 + face.nose.offsetY;
      noseImageMesh.scale.setScalar(face.nose.scale);
      noseImgTex = loadImageDataUrlTexture(nUrl, {
        maxAnisotropy,
        keyWhiteBackground: true,
        onLoad: () => onAsyncLoad?.(),
      }).texture;
      noseImageMat.map = noseImgTex;
      noseImageMat.needsUpdate = true;
    } else {
      noseImageMesh.visible = false;
      noseButtonMesh.visible = true;
      if (face.nose.color) noseMat.color.set(face.nose.color);
      const ns = face.nose.scale || 1;
      const sx = face.nose.style === 'wide' ? 1.45 : face.nose.style === 'pointed' ? 0.75 : 1;
      const sz = face.nose.style === 'pointed' ? 1.45 : 1;
      noseButtonMesh.scale.set(ns * sx, ns, ns * sz);
      noseButtonMesh.position.y = 0.57 + face.nose.offsetY;
    }
  };

  const bindHeadTarget = (
    faceMaterial: THREE.MeshStandardMaterial,
    _headShape: HeadShapeKind,
    skinColor: string,
  ) => {
    targetFaceMat = faceMaterial;
    currentSkinColor = skinColor;
    renderAtlasAndEmissive();
  };

  const applyFace = (
    face: FaceState,
    imageAssets: Record<string, string>,
    skinColor?: string,
  ) => {
    const nextSkin = skinColor ?? currentSkinColor;
    const customUrls = {
      l: face.leftEye.customImageId ? imageAssets[face.leftEye.customImageId] : undefined,
      r: face.rightEye.customImageId ? imageAssets[face.rightEye.customImageId] : undefined,
      b: face.eyebrows.customImageId ? imageAssets[face.eyebrows.customImageId] : undefined,
      n: face.nose.customImageId ? imageAssets[face.nose.customImageId] : undefined,
      m: face.mouth.customImageId ? imageAssets[face.mouth.customImageId] : undefined,
      full: face.fullFaceImageId ? imageAssets[face.fullFaceImageId] : undefined,
    };
    const sig = JSON.stringify({ face, customUrls, nextSkin });
    if (sig === currentSig) return;
    currentSig = sig;
    currentFaceState = face;
    currentImages = imageAssets;
    currentSkinColor = nextSkin;

    syncOptional3DNose(face, imageAssets);
    renderAtlasAndEmissive();
  };

  const update = (elapsed: number, opacity: number) => {
    if (targetFaceMat) {
      const lEye = currentFaceState.leftEye;
      const rEye = currentFaceState.rightEye;
      const maxGlow = Math.max(
        lEye.visible ? lEye.glowIntensity : 0,
        rEye.visible ? rEye.glowIntensity : 0,
      );
      if (maxGlow > 0) {
        const pulseEye =
          lEye.glowIntensity > 0 && lEye.glowPulseToColor && lEye.glowColor
            ? lEye
            : rEye.glowIntensity > 0 && rEye.glowPulseToColor && rEye.glowColor
              ? rEye
              : null;
        if (pulseEye && pulseEye.glowColor && pulseEye.glowPulseToColor) {
          const wave = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
          _cA.set(pulseEye.glowColor);
          _cB.set(pulseEye.glowPulseToColor);
          // Modulate intensity and slight emissive tint cleanly
          targetFaceMat.emissive.setHex(0xffffff).lerp(_cB, wave * 0.45);
          targetFaceMat.emissiveIntensity = maxGlow * (0.85 + wave * 0.45);
        } else {
          targetFaceMat.emissive.setHex(0xffffff);
          targetFaceMat.emissiveIntensity = maxGlow;
        }
      }
    }

    noseImageMat.opacity = opacity;
    noseMat.transparent = opacity < 0.99;
    noseMat.opacity = opacity;
  };

  applyFace(initialFace, initialImages);

  const dispose = () => {
    atlasTex.dispose();
    emissiveTex.dispose();
    noseImgTex?.dispose();
    noseImageGeo.dispose();
    noseButtonMesh.geometry.dispose();
    noseMat.dispose();
    noseImageMat.dispose();
  };

  return { group, bindHeadTarget, applyFace, update, dispose };
}
