import * as THREE from 'three';
import type { HairState } from './sceneSchema';

export interface BuiltHair {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds stylized Roblox-inspired 3D geometric hair anchored cleanly to the head (y=0..1.18, r=0.63).
 * Never uses flat billboards/planes — every lock is real 3D geometry.
 */
export function buildRobloxHair(hair: HairState): BuiltHair {
  const group = new THREE.Group();
  group.name = `Hair_${hair.style}`;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  if (hair.style === 'none') {
    return { group, dispose: () => {} };
  }

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const mainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(hair.color),
      roughness: 0.58,
      metalness: 0.05,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(
        hair.highlightColor
          ? new THREE.Color(hair.color).lerp(new THREE.Color(hair.highlightColor), 0.14)
          : new THREE.Color(hair.color).offsetHSL(0, 0, 0.015),
      ),
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const rootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(
        hair.rootColor
          ? new THREE.Color(hair.color).lerp(new THREE.Color(hair.rootColor), 0.35)
          : new THREE.Color(hair.color).offsetHSL(0, 0, -0.04),
      ),
      roughness: 0.6,
      metalness: 0.03,
    }),
  );

  // Exact outward-offset shell hugging the classic Roblox head (r=0.63, top=1.18, bevel=0.22) with zero skin poke-through
  const buildSculptedCapGeo = (
    frontHairlineY = 0.985,
    sideTempleY = 0.68,
    napeY = 0.25,
    hairlineShape: HairState['hairlineShape'] = hair.hairlineShape,
    crownBoost = 0,
  ) => {
    const phiSegs = 56;
    const vSegs = 22;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const headSurfaceAt = (s: number, backBoost = 0, topLift = 0): { r: number; y: number } => {
      const crownSmooth = Math.max(0, 1 - Math.abs(s - 0.52) * 1.6);
      const offset = 0.046 + backBoost * (0.008 + 0.024 * crownSmooth);
      const yLift = s < 0.6 ? topLift * (1 - s / 0.6) : 0;
      if (s <= 0.35) {
        const u = s / 0.35;
        return { r: u * 0.41, y: 1.18 + offset + yLift };
      }
      if (s <= 0.65) {
        const u = (s - 0.35) / 0.3;
        const a = u * (Math.PI * 0.5);
        return {
          r: 0.41 + (0.22 + offset) * Math.sin(a),
          y: 0.96 + (0.22 + offset) * Math.cos(a) + yLift,
        };
      }
      const u = (s - 0.65) / 0.35;
      return {
        r: 0.63 + offset,
        y: THREE.MathUtils.lerp(0.96, 0.16, u),
      };
    };

    const sForY = (targetY: number): number => {
      if (targetY >= 1.18 + 0.046) return 0.35;
      if (targetY >= 0.96) {
        const cosA = THREE.MathUtils.clamp((targetY - 0.96) / (0.22 + 0.046), 0, 1);
        const a = Math.acos(cosA);
        return 0.35 + (a / (Math.PI * 0.5)) * 0.3;
      }
      const u = THREE.MathUtils.clamp((0.96 - targetY) / (0.96 - 0.16), 0, 1);
      return 0.65 + u * 0.35;
    };

    const effectiveFrontY =
      hairlineShape === 'high_forehead' ? Math.max(frontHairlineY, 1.03) : frontHairlineY;

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let ip = 0; ip <= phiSegs; ip++) {
        const u = ip / phiSegs;
        const phi = -Math.PI + u * Math.PI * 2;
        const cosP = Math.cos(phi);
        const tFront = (cosP + 1) * 0.5;
        const frontBias = Math.max(0, cosP);
        const backBias = Math.max(0, -cosP);
        const smoothFront = tFront * tFront * (3 - 2 * tFront);

        let hairlineDip = 0;
        if (hairlineShape === 'widows_peak') {
          hairlineDip = -Math.pow(frontBias, 4) * 0.065;
        } else if (hairlineShape === 'straight') {
          hairlineDip = 0;
        } else {
          hairlineDip = -frontBias * frontBias * 0.022 * Math.cos(phi * 2.0);
        }

        const edgeY =
          napeY +
          smoothFront * (effectiveFrontY - napeY) -
          Math.sin(phi) * Math.sin(phi) * (effectiveFrontY - sideTempleY) * 0.22 +
          hairlineDip;

        const sMax = sForY(edgeY);
        let rad: number;
        let vy: number;

        if (v <= 0.86) {
          const tv = v / 0.86;
          const pt = headSurfaceAt(tv * sMax, backBias, crownBoost);
          rad = pt.r;
          vy = pt.y;
        } else {
          const ti = (v - 0.86) / 0.14;
          const ptEdge = headSurfaceAt(sMax, backBias, crownBoost);
          rad = THREE.MathUtils.lerp(ptEdge.r, ptEdge.r - 0.075, Math.sin(ti * Math.PI * 0.5));
          vy = ptEdge.y + Math.sin(ti * Math.PI) * 0.015 + ti * 0.015;
        }

        positions.push(Math.sin(phi) * rad, vy, Math.cos(phi) * rad);
        uvs.push(u, v);
      }
    }

    const row = phiSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let ip = 0; ip < phiSegs; ip++) {
        const a = iv * row + ip;
        const b = a + 1;
        const c = (iv + 1) * row + ip;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  // Twist-free Bishop-frame 3D sculpted swept lock with cosine-spaced rounded capsule ends
  const makeSweptCurveLockGeo = (
    controlPts: Array<[number, number, number]>,
    widthStart: number,
    widthPeak: number,
    widthEnd: number,
    thickPeak: number,
    steps = 24,
    radialSegs = 14,
  ) => {
    const curve = new THREE.CatmullRomCurve3(
      controlPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const c0 = curve.getPoint(0);
    const t0 = curve.getTangent(0).normalize();
    let prevTan = t0.clone();
    const toOut0 = new THREE.Vector3(c0.x, c0.y - 0.72, c0.z);
    if (toOut0.lengthSq() < 1e-4) toOut0.set(0, 1, 0);
    toOut0.normalize();
    let side = new THREE.Vector3().crossVectors(toOut0, t0);
    if (side.lengthSq() < 1e-4) {
      side.set(1, 0, 0).addScaledVector(t0, -t0.x);
    }
    side.normalize();
    const rotQ = new THREE.Quaternion();

    for (let i = 0; i <= steps; i++) {
      const alpha = (i / steps) * Math.PI;
      const t = 0.5 * (1 - Math.cos(alpha));
      const capProfile = Math.sin(alpha);

      const center = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      if (i > 0) {
        rotQ.setFromUnitVectors(prevTan, tan);
        side.applyQuaternion(rotQ).normalize();
        prevTan.copy(tan);
      }
      const normalOut = new THREE.Vector3().crossVectors(tan, side).normalize();
      const toOut = new THREE.Vector3(center.x, center.y - 0.72, center.z);
      if (normalOut.dot(toOut) < 0) {
        normalOut.negate();
        side.negate();
      }

      const w =
        t < 0.42
          ? THREE.MathUtils.lerp(widthStart, widthPeak, t / 0.42)
          : THREE.MathUtils.lerp(widthPeak, widthEnd, (t - 0.42) / 0.58);
      const halfW = w * 0.5 * Math.max(0.001, Math.pow(capProfile, 0.45));
      const halfThick = thickPeak * 0.5 * Math.max(0.001, Math.pow(capProfile, 0.55));

      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const cx = Math.cos(theta);
        const cy = Math.sin(theta);
        const nScale = cy < 0 ? 0.28 : 0.86 + 0.22 * Math.cos(cx * Math.PI * 0.45);
        const px = center.x + side.x * (cx * halfW) + normalOut.x * (cy * halfThick * nScale);
        const py = center.y + side.y * (cx * halfW) + normalOut.y * (cy * halfThick * nScale);
        const pz = center.z + side.z * (cx * halfW) + normalOut.z * (cy * halfThick * nScale);
        positions.push(px, py, pz);
        uvs.push(j / radialSegs, t);
      }
    }

    const cols = radialSegs + 1;
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * cols + j;
        const b = a + 1;
        const c = (i + 1) * cols + j;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  interface SweptLockSpec {
    pts: Array<[number, number, number]>;
    w0: number;
    wPeak: number;
    wEnd: number;
    thick: number;
    mat?: THREE.Material;
    steps?: number;
    radialSegs?: number;
  }

  const addSweptLocks = (specs: SweptLockSpec[]) => {
    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      const mesh = new THREE.Mesh(
        makeSweptCurveLockGeo(
          spec.pts,
          spec.w0,
          spec.wPeak,
          spec.wEnd,
          spec.thick,
          spec.steps ?? 22,
          spec.radialSegs ?? 14,
        ),
        spec.mat ?? (i % 2 === 0 ? mainMat : accentMat),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  // Sculpted dome/cap shell hugging ONLY the upper crown & back of the head (so forehead & eyebrows stay cleanly framed)
  const addSkullCap = (
    extraHeight = 0.04,
    dropBack = 0.44,
    useRootColor = false,
    frontHairlineY = 0.985,
  ) => {
    const capMat = useRootColor ? rootMat : mainMat;
    const napeY = THREE.MathUtils.clamp(0.52 - dropBack * 0.62, 0.16, 0.56);
    const capMesh = new THREE.Mesh(
      buildSculptedCapGeo(frontHairlineY, 0.68, napeY, hair.hairlineShape, extraHeight * 0.45),
      capMat,
    );
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    group.add(capMesh);
  };

  const addSideBurns = (len = 0.36) => {
    const actualLen = hair.fadeSides ? Math.min(len, 0.18) : len;
    const width = hair.fadeSides ? 0.11 : 0.16;
    for (const side of [-1, 1] as const) {
      const sideLock = new THREE.Mesh(
        makeSweptCurveLockGeo(
          [
            [side * 0.61, 0.89, 0.08],
            [side * 0.62, 0.89 - actualLen * 0.48, 0.01],
            [side * 0.58, 0.89 - actualLen, -0.09],
          ],
          width,
          width * 1.06,
          width * 0.45,
          0.13,
          12,
          12,
        ),
        hair.fadeSides ? rootMat : mainMat,
      );
      sideLock.castShadow = true;
      group.add(sideLock);
    }
  };

  const vol = hair.volume || 1;
  const len = hair.length || 1;
  const spikiness = hair.spikiness ?? 0.55;
  const crownLift = hair.crownLift ?? 1;
  const partBias =
    hair.partSide === 'left' ? -0.14 : hair.partSide === 'right' ? 0.14 : 0;
  const sweepSign =
    hair.sweepDirection === 'left' ? -1 : hair.sweepDirection === 'right' ? 1 : partBias < 0 ? -1 : 1;

  // Sculpted Roblox accessory-style bangs using smooth curved spline ribbons
  const addOptionalBangs = (overrideStyle?: HairState['bangsStyle']) => {
    const bs = overrideStyle ?? hair.bangsStyle;
    if (!bs || bs === 'none' || bs === 'forehead_exposed' || bs === 'swept_up') {
      return;
    }
    if (bs === 'side') {
      addSweptLocks([
        {
          pts: [
            [-sweepSign * 0.38, 1.08, 0.41],
            [0.0, 1.01, 0.61],
            [sweepSign * 0.44, 0.89, 0.45],
            [sweepSign * 0.58, 0.74, 0.18],
          ],
          w0: 0.34,
          wPeak: 0.42,
          wEnd: 0.18,
          thick: 0.14,
          mat: accentMat,
        },
        {
          pts: [
            [-sweepSign * 0.24, 1.12, 0.36],
            [sweepSign * 0.12, 1.04, 0.58],
            [sweepSign * 0.48, 0.94, 0.38],
          ],
          w0: 0.28,
          wPeak: 0.34,
          wEnd: 0.16,
          thick: 0.12,
          mat: mainMat,
        },
      ]);
    } else if (bs === 'curtain') {
      const px = partBias * 0.35;
      addSweptLocks([
        {
          pts: [
            [px, 1.16, 0.36],
            [px - 0.24, 1.06, 0.56],
            [-0.48, 0.88, 0.44],
            [-0.59, 0.65, 0.16],
          ],
          w0: 0.34,
          wPeak: 0.42,
          wEnd: 0.2,
          thick: 0.135,
          mat: mainMat,
        },
        {
          pts: [
            [px, 1.16, 0.36],
            [px + 0.24, 1.06, 0.56],
            [0.48, 0.88, 0.44],
            [0.59, 0.65, 0.16],
          ],
          w0: 0.34,
          wPeak: 0.42,
          wEnd: 0.2,
          thick: 0.135,
          mat: accentMat,
        },
      ]);
    } else {
      // Straight / wispy feathered fringe curving around the Roblox forehead curvature
      addSweptLocks([
        {
          pts: [
            [0, 1.15, 0.36],
            [0, 1.04, 0.6],
            [0, 0.91, 0.64],
          ],
          w0: 0.48,
          wPeak: 0.54,
          wEnd: 0.44,
          thick: 0.13,
          mat: mainMat,
        },
        {
          pts: [
            [-0.24, 1.13, 0.34],
            [-0.28, 1.02, 0.54],
            [-0.3, 0.88, 0.56],
          ],
          w0: 0.34,
          wPeak: 0.38,
          wEnd: 0.28,
          thick: 0.125,
          mat: accentMat,
        },
        {
          pts: [
            [0.24, 1.13, 0.34],
            [0.28, 1.02, 0.54],
            [0.3, 0.88, 0.56],
          ],
          w0: 0.34,
          wPeak: 0.38,
          wEnd: 0.28,
          thick: 0.125,
          mat: accentMat,
        },
      ]);
    }
  };

  switch (hair.style) {
    case 'buzz': {
      addSkullCap(0.015, 0.26, true, 0.96);
      // Clean contoured close-cropped hairline band
      addSweptLocks([
        {
          pts: [
            [-0.56, 0.93, 0.24],
            [-0.32, 0.99, 0.52],
            [0, 1.01, 0.61],
            [0.32, 0.99, 0.52],
            [0.56, 0.93, 0.24],
          ],
          w0: 0.12,
          wPeak: 0.16,
          wEnd: 0.12,
          thick: 0.085,
          mat: mainMat,
        },
      ]);
      break;
    }

    case 'swept_up': {
      addSkullCap(0.03 * crownLift, 0.44 * len, false, 0.985);
      addSideBurns(0.26);

      const lift = (0.03 + Math.min(0.11, Math.max(0, (spikiness - 0.25) * 0.11))) * crownLift;

      addSweptLocks([
        {
          pts: [
            [sweepSign * 0.01, 0.99, 0.58],
            [sweepSign * 0.02, 1.2 + lift, 0.4],
            [sweepSign * 0.03, 1.26 + lift * 0.75, 0.02],
            [sweepSign * 0.02, 1.12, -0.45],
            [0, 0.76, -0.66],
            [0, 0.46, -0.54],
          ],
          w0: 0.56,
          wPeak: 0.72,
          wEnd: 0.36,
          thick: 0.16,
          mat: accentMat,
          steps: 24,
        },
        {
          pts: [
            [-0.27, 0.975, 0.51],
            [-0.31, 1.17 + lift * 0.8, 0.34],
            [-0.33, 1.22 + lift * 0.6, -0.04],
            [-0.3, 1.04, -0.47],
            [-0.22, 0.68, -0.64],
            [-0.16, 0.42, -0.52],
          ],
          w0: 0.48,
          wPeak: 0.64,
          wEnd: 0.34,
          thick: 0.145,
          mat: mainMat,
          steps: 24,
        },
        {
          pts: [
            [0.27, 0.975, 0.51],
            [0.31, 1.17 + lift * 0.8, 0.34],
            [0.33, 1.22 + lift * 0.6, -0.04],
            [0.3, 1.04, -0.47],
            [0.22, 0.68, -0.64],
            [0.16, 0.42, -0.52],
          ],
          w0: 0.48,
          wPeak: 0.64,
          wEnd: 0.34,
          thick: 0.145,
          mat: mainMat,
          steps: 24,
        },
        {
          pts: [
            [-0.47, 0.91, 0.35],
            [-0.57, 1.06 + lift * 0.35, 0.14],
            [-0.57, 1.08 + lift * 0.25, -0.2],
            [-0.45, 0.86, -0.5],
            [-0.28, 0.48, -0.54],
          ],
          w0: 0.36,
          wPeak: 0.46,
          wEnd: 0.28,
          thick: 0.13,
          mat: accentMat,
          steps: 22,
        },
        {
          pts: [
            [0.47, 0.91, 0.35],
            [0.57, 1.06 + lift * 0.35, 0.14],
            [0.57, 1.08 + lift * 0.25, -0.2],
            [0.45, 0.86, -0.5],
            [0.28, 0.48, -0.54],
          ],
          w0: 0.36,
          wPeak: 0.46,
          wEnd: 0.28,
          thick: 0.13,
          mat: accentMat,
          steps: 22,
        },
        {
          pts: [
            [-0.57, 0.78, 0.12],
            [-0.63, 0.81, -0.16],
            [-0.53, 0.68, -0.46],
            [-0.32, 0.42, -0.53],
          ],
          w0: 0.3,
          wPeak: 0.38,
          wEnd: 0.22,
          thick: 0.11,
          mat: mainMat,
          steps: 18,
        },
        {
          pts: [
            [0.57, 0.78, 0.12],
            [0.63, 0.81, -0.16],
            [0.53, 0.68, -0.46],
            [0.32, 0.42, -0.53],
          ],
          w0: 0.3,
          wPeak: 0.38,
          wEnd: 0.22,
          thick: 0.11,
          mat: mainMat,
          steps: 18,
        },
      ]);
      break;
    }

    case 'swept_back': {
      addSkullCap(0.03 * crownLift, 0.46 * len, false, 0.985);
      addSideBurns(0.28);

      addSweptLocks([
        {
          pts: [
            [0, 0.99, 0.58],
            [0, 1.18, 0.38],
            [0, 1.22, 0.0],
            [0, 1.09, -0.45],
            [0, 0.74, -0.66],
            [0, 0.45, -0.54],
          ],
          w0: 0.56,
          wPeak: 0.72,
          wEnd: 0.36,
          thick: 0.15,
          mat: accentMat,
        },
        {
          pts: [
            [-0.27, 0.975, 0.51],
            [-0.31, 1.15, 0.32],
            [-0.33, 1.18, -0.05],
            [-0.29, 1.01, -0.47],
            [-0.2, 0.62, -0.63],
            [-0.14, 0.4, -0.52],
          ],
          w0: 0.46,
          wPeak: 0.62,
          wEnd: 0.32,
          thick: 0.14,
          mat: mainMat,
        },
        {
          pts: [
            [0.27, 0.975, 0.51],
            [0.31, 1.15, 0.32],
            [0.33, 1.18, -0.05],
            [0.29, 1.01, -0.47],
            [0.2, 0.62, -0.63],
            [0.14, 0.4, -0.52],
          ],
          w0: 0.46,
          wPeak: 0.62,
          wEnd: 0.32,
          thick: 0.14,
          mat: mainMat,
        },
        {
          pts: [
            [-0.47, 0.91, 0.34],
            [-0.57, 1.04, 0.12],
            [-0.57, 1.06, -0.2],
            [-0.44, 0.84, -0.49],
            [-0.28, 0.46, -0.54],
          ],
          w0: 0.34,
          wPeak: 0.44,
          wEnd: 0.26,
          thick: 0.125,
          mat: accentMat,
        },
        {
          pts: [
            [0.47, 0.91, 0.34],
            [0.57, 1.04, 0.12],
            [0.57, 1.06, -0.2],
            [0.44, 0.84, -0.49],
            [0.28, 0.46, -0.54],
          ],
          w0: 0.34,
          wPeak: 0.44,
          wEnd: 0.26,
          thick: 0.125,
          mat: accentMat,
        },
      ]);
      break;
    }

    case 'pompadour': {
      addSkullCap(0.03, 0.38, true, 0.99);
      addSideBurns(0.32);
      const lift = 0.08 * crownLift;
      addSweptLocks([
        // Sculpted overhanging pompadour wave rolling up and back along the crown
        {
          pts: [
            [partBias * 0.2, 1.01, 0.56],
            [partBias * 0.22, 1.24 + lift, 0.64],
            [partBias * 0.2, 1.38 + lift, 0.3],
            [partBias * 0.15, 1.32 + lift * 0.6, -0.15],
            [0, 1.08, -0.52],
            [0, 0.64, -0.64],
          ],
          w0: 0.62,
          wPeak: 0.82,
          wEnd: 0.38,
          thick: 0.28,
          mat: mainMat,
        },
        {
          pts: [
            [-0.3, 0.99, 0.48],
            [-0.36, 1.2 + lift * 0.6, 0.42],
            [-0.38, 1.25 + lift * 0.4, 0.02],
            [-0.32, 0.96, -0.5],
          ],
          w0: 0.36,
          wPeak: 0.46,
          wEnd: 0.24,
          thick: 0.17,
          mat: accentMat,
        },
        {
          pts: [
            [0.3, 0.99, 0.48],
            [0.36, 1.2 + lift * 0.6, 0.42],
            [0.38, 1.25 + lift * 0.4, 0.02],
            [0.32, 0.96, -0.5],
          ],
          w0: 0.36,
          wPeak: 0.46,
          wEnd: 0.24,
          thick: 0.17,
          mat: accentMat,
        },
      ]);
      break;
    }

    case 'side_swept': {
      addSkullCap(0.04, 0.48 * len, false, 0.985);
      addSideBurns(0.42 * len);
      addSweptLocks([
        {
          pts: [
            [-sweepSign * 0.42, 1.06, 0.26],
            [-sweepSign * 0.1, 1.24, 0.32],
            [sweepSign * 0.32, 1.15, 0.34],
            [sweepSign * 0.56, 0.9, 0.18],
            [sweepSign * 0.58, 0.62, -0.18],
          ],
          w0: 0.52,
          wPeak: 0.68,
          wEnd: 0.3,
          thick: 0.18,
          mat: mainMat,
        },
        {
          pts: [
            [-sweepSign * 0.34, 1.03, 0.44],
            [0, 1.12, 0.52],
            [sweepSign * 0.42, 0.97, 0.4],
            [sweepSign * 0.56, 0.78, 0.12],
          ],
          w0: 0.36,
          wPeak: 0.44,
          wEnd: 0.22,
          thick: 0.14,
          mat: accentMat,
        },
        {
          pts: [
            [-sweepSign * 0.3, 1.16, -0.08],
            [0, 1.14, -0.44],
            [sweepSign * 0.22, 0.74, -0.64],
            [sweepSign * 0.16, 0.42, -0.54],
          ],
          w0: 0.48,
          wPeak: 0.58,
          wEnd: 0.3,
          thick: 0.14,
          mat: mainMat,
        },
      ]);
      addOptionalBangs();
      break;
    }

    case 'messy_spiky':
    case 'short_spiky': {
      addSkullCap(0.04, 0.44, false, 0.985);
      addSideBurns(0.36);
      const isMessy = hair.style === 'messy_spiky';
      const lift = (isMessy ? 0.12 : 0.08) * (0.65 + spikiness * 0.55) * crownLift;

      // Sculpted layered Roblox spiky locks curving organically (never cones or brick blocks)
      const specs: SweptLockSpec[] = [
        {
          pts: [
            [0, 1.04, 0.45],
            [sweepSign * 0.04, 1.24 + lift, 0.38],
            [sweepSign * 0.06, 1.29 + lift * 0.8, 0.08],
          ],
          w0: 0.44,
          wPeak: 0.48,
          wEnd: 0.12,
          thick: 0.16,
          mat: accentMat,
        },
        {
          pts: [
            [-0.28, 1.03, 0.4],
            [-0.36, 1.2 + lift * 0.85, 0.32],
            [-0.44, 1.22 + lift * 0.55, 0.02],
          ],
          w0: 0.38,
          wPeak: 0.42,
          wEnd: 0.11,
          thick: 0.14,
          mat: mainMat,
        },
        {
          pts: [
            [0.28, 1.03, 0.4],
            [0.36, 1.2 + lift * 0.85, 0.32],
            [0.44, 1.22 + lift * 0.55, 0.02],
          ],
          w0: 0.38,
          wPeak: 0.42,
          wEnd: 0.11,
          thick: 0.14,
          mat: mainMat,
        },
        {
          pts: [
            [-0.2, 1.12, 0.08],
            [-0.26, 1.26 + lift * 0.75, -0.18],
            [-0.22, 1.12, -0.52],
          ],
          w0: 0.38,
          wPeak: 0.44,
          wEnd: 0.14,
          thick: 0.14,
          mat: mainMat,
        },
        {
          pts: [
            [0.2, 1.12, 0.08],
            [0.26, 1.26 + lift * 0.75, -0.18],
            [0.22, 1.12, -0.52],
          ],
          w0: 0.38,
          wPeak: 0.44,
          wEnd: 0.14,
          thick: 0.14,
          mat: accentMat,
        },
        {
          pts: [
            [0, 1.08, -0.25],
            [0, 1.14 + lift * 0.45, -0.55],
            [0, 0.78, -0.68],
          ],
          w0: 0.46,
          wPeak: 0.52,
          wEnd: 0.18,
          thick: 0.15,
          mat: mainMat,
        },
      ];
      if (isMessy) {
        specs.push(
          {
            pts: [
              [-0.48, 0.94, 0.25],
              [-0.64, 1.02 + lift * 0.3, 0.05],
              [-0.66, 0.88, -0.24],
            ],
            w0: 0.3,
            wPeak: 0.34,
            wEnd: 0.1,
            thick: 0.12,
            mat: accentMat,
          },
          {
            pts: [
              [0.48, 0.94, 0.25],
              [0.64, 1.02 + lift * 0.3, 0.05],
              [0.66, 0.88, -0.24],
            ],
            w0: 0.3,
            wPeak: 0.34,
            wEnd: 0.1,
            thick: 0.12,
            mat: accentMat,
          },
        );
      }
      addSweptLocks(specs);
      addOptionalBangs();
      break;
    }

    case 'wolf_cut': {
      addSkullCap(0.05, 0.78 * len, false, 0.97);
      addSideBurns(0.56 * len);
      const tailY = 0.05 - 0.35 * (len - 1);
      addSweptLocks([
        // Shaggy layered crown waves
        {
          pts: [
            [0, 1.04, 0.4],
            [0, 1.24, 0.1],
            [0, 1.16, -0.34],
            [0, 0.76, -0.67],
            [0, tailY, -0.68],
          ],
          w0: 0.56,
          wPeak: 0.78,
          wEnd: 0.52,
          thick: 0.17,
          mat: mainMat,
        },
        // Left & right feathered wolf-cut rear mullet wings
        {
          pts: [
            [-0.34, 1.02, 0.15],
            [-0.5, 0.88, -0.34],
            [-0.56, 0.42, -0.6],
            [-0.48, tailY + 0.08, -0.64],
          ],
          w0: 0.42,
          wPeak: 0.56,
          wEnd: 0.24,
          thick: 0.15,
          mat: accentMat,
        },
        {
          pts: [
            [0.34, 1.02, 0.15],
            [0.5, 0.88, -0.34],
            [0.56, 0.42, -0.6],
            [0.48, tailY + 0.08, -0.64],
          ],
          w0: 0.42,
          wPeak: 0.56,
          wEnd: 0.24,
          thick: 0.15,
          mat: accentMat,
        },
        // Face-framing inward cheek tendrils
        {
          pts: [
            [-0.48, 0.94, 0.34],
            [-0.64, 0.68, 0.24],
            [-0.56, 0.36 - 0.18 * (len - 1), 0.28],
          ],
          w0: 0.24,
          wPeak: 0.28,
          wEnd: 0.1,
          thick: 0.12,
          mat: mainMat,
        },
        {
          pts: [
            [0.48, 0.94, 0.34],
            [0.64, 0.68, 0.24],
            [0.56, 0.36 - 0.18 * (len - 1), 0.28],
          ],
          w0: 0.24,
          wPeak: 0.28,
          wEnd: 0.1,
          thick: 0.12,
          mat: mainMat,
        },
      ]);
      addOptionalBangs(hair.bangsStyle ?? 'wispy');
      break;
    }

    case 'parted_curtains': {
      addSkullCap(0.05, 0.56 * len, false, 0.99);
      addSideBurns(0.5 * len);
      const px = partBias * 0.35;
      addSweptLocks([
        // Left parted curtain sweeping smoothly off the crown and framing the temple
        {
          pts: [
            [px, 1.22, 0.28],
            [px - 0.28, 1.15, 0.48],
            [-0.54, 0.92, 0.42],
            [-0.65, 0.64, 0.14],
            [-0.58, 0.42 - 0.15 * (len - 1), -0.18],
          ],
          w0: 0.4,
          wPeak: 0.52,
          wEnd: 0.24,
          thick: 0.16,
          mat: mainMat,
        },
        // Right parted curtain
        {
          pts: [
            [px, 1.22, 0.28],
            [px + 0.28, 1.15, 0.48],
            [0.54, 0.92, 0.42],
            [0.65, 0.64, 0.14],
            [0.58, 0.42 - 0.15 * (len - 1), -0.18],
          ],
          w0: 0.4,
          wPeak: 0.52,
          wEnd: 0.24,
          thick: 0.16,
          mat: accentMat,
        },
        // Full back crown drape
        {
          pts: [
            [0, 1.21, 0.04],
            [0, 1.08, -0.46],
            [0, 0.68, -0.66],
            [0, 0.36, -0.56],
          ],
          w0: 0.66,
          wPeak: 0.86,
          wEnd: 0.54,
          thick: 0.14,
          mat: mainMat,
        },
      ]);
      break;
    }

    case 'layered_bangs': {
      addSkullCap(0.04, 0.62 * len, false, 0.975);
      addSideBurns(0.55 * len);
      addOptionalBangs('straight');
      addSweptLocks([
        {
          pts: [
            [-0.46, 0.98, 0.32],
            [-0.64, 0.72, 0.18],
            [-0.6, 0.34 - 0.18 * (len - 1), 0.02],
          ],
          w0: 0.3,
          wPeak: 0.38,
          wEnd: 0.16,
          thick: 0.14,
          mat: accentMat,
        },
        {
          pts: [
            [0.46, 0.98, 0.32],
            [0.64, 0.72, 0.18],
            [0.6, 0.34 - 0.18 * (len - 1), 0.02],
          ],
          w0: 0.3,
          wPeak: 0.38,
          wEnd: 0.16,
          thick: 0.14,
          mat: accentMat,
        },
        {
          pts: [
            [0, 1.18, -0.1],
            [0, 0.86, -0.65],
            [0, 0.32 - 0.16 * (len - 1), -0.6],
          ],
          w0: 0.74,
          wPeak: 0.92,
          wEnd: 0.62,
          thick: 0.15,
          mat: mainMat,
        },
      ]);
      break;
    }

    case 'bob': {
      addSkullCap(0.04, 0.72 * len, false, 0.97);
      const hemY = 0.2 - 0.18 * (len - 1);
      addOptionalBangs(hair.bangsStyle ?? 'straight');
      addSweptLocks([
        // Left tucked cheek bob curve
        {
          pts: [
            [-0.48, 1.06, 0.24],
            [-0.68, 0.78, 0.08],
            [-0.68, 0.45, -0.02],
            [-0.56, hemY, -0.08],
          ],
          w0: 0.56,
          wPeak: 0.78,
          wEnd: 0.54,
          thick: 0.17,
          mat: mainMat,
        },
        // Right tucked cheek bob curve
        {
          pts: [
            [0.48, 1.06, 0.24],
            [0.68, 0.78, 0.08],
            [0.68, 0.45, -0.02],
            [0.56, hemY, -0.08],
          ],
          w0: 0.56,
          wPeak: 0.78,
          wEnd: 0.54,
          thick: 0.17,
          mat: mainMat,
        },
        // Back bob bell silhouette
        {
          pts: [
            [0, 1.2, -0.05],
            [0, 0.94, -0.64],
            [0, 0.52, -0.69],
            [0, hemY, -0.58],
          ],
          w0: 0.82,
          wPeak: 1.06,
          wEnd: 0.88,
          thick: 0.17,
          mat: accentMat,
        },
      ]);
      break;
    }

    case 'long_flowing': {
      addSkullCap(0.05, 0.68, false, 0.98);
      const dropY = -0.45 - 0.55 * (len - 1);
      addOptionalBangs(hair.bangsStyle ?? 'curtain');
      addSweptLocks([
        // Back flowing cascade
        {
          pts: [
            [0, 1.22, -0.05],
            [0, 0.92, -0.65],
            [0, 0.34, -0.7],
            [0, dropY, -0.64],
          ],
          w0: 0.86,
          wPeak: 1.18,
          wEnd: 0.96,
          thick: 0.2,
          mat: mainMat,
          steps: 26,
        },
        // Left long shoulder drape
        {
          pts: [
            [-0.48, 1.06, 0.2],
            [-0.68, 0.68, -0.02],
            [-0.68, 0.12, -0.18],
            [-0.58, dropY + 0.14, -0.32],
          ],
          w0: 0.44,
          wPeak: 0.54,
          wEnd: 0.34,
          thick: 0.16,
          mat: accentMat,
        },
        // Right long shoulder drape
        {
          pts: [
            [0.48, 1.06, 0.2],
            [0.68, 0.68, -0.02],
            [0.68, 0.12, -0.18],
            [0.58, dropY + 0.14, -0.32],
          ],
          w0: 0.44,
          wPeak: 0.54,
          wEnd: 0.34,
          thick: 0.16,
          mat: accentMat,
        },
      ]);
      break;
    }

    case 'ponytail': {
      addSkullCap(0.03, 0.42, false, 0.985);
      addSideBurns(0.32);
      // Sleek pulled-back crown ribbons converging at the hair tie
      addSweptLocks([
        {
          pts: [
            [0, 0.99, 0.55],
            [0, 1.2, 0.16],
            [0, 1.06, -0.46],
            [0, 0.86, -0.67],
          ],
          w0: 0.54,
          wPeak: 0.62,
          wEnd: 0.22,
          thick: 0.13,
          mat: mainMat,
        },
        {
          pts: [
            [-0.46, 0.9, 0.32],
            [-0.48, 0.98, -0.22],
            [-0.12, 0.88, -0.66],
          ],
          w0: 0.34,
          wPeak: 0.38,
          wEnd: 0.18,
          thick: 0.12,
          mat: accentMat,
        },
        {
          pts: [
            [0.46, 0.9, 0.32],
            [0.48, 0.98, -0.22],
            [0.12, 0.88, -0.66],
          ],
          w0: 0.34,
          wPeak: 0.38,
          wEnd: 0.18,
          thick: 0.12,
          mat: accentMat,
        },
      ]);

      const tie = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.16, 0.048, 10, 20)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48 })),
      );
      tie.position.set(0, 0.87, -0.67);
      group.add(tie);

      const tailBottomY = 0.02 - 0.42 * (len - 1);
      addSweptLocks([
        // Main curving sculpted ponytail plume
        {
          pts: [
            [0, 0.88, -0.67],
            [0, 0.96, -0.88],
            [0, 0.66, -0.98],
            [0, tailBottomY + 0.18, -0.94],
            [0, tailBottomY, -0.86],
          ],
          w0: 0.28,
          wPeak: 0.48,
          wEnd: 0.16,
          thick: 0.26,
          mat: mainMat,
          steps: 24,
        },
        {
          pts: [
            [0, 0.9, -0.7],
            [0.06, 0.98, -0.92],
            [0.08, 0.62, -1.04],
            [0.02, tailBottomY + 0.08, -0.96],
          ],
          w0: 0.22,
          wPeak: 0.34,
          wEnd: 0.12,
          thick: 0.18,
          mat: accentMat,
        },
      ]);
      addOptionalBangs();
      break;
    }

    case 'twin_tails': {
      addSkullCap(0.03, 0.46, false, 0.985);
      addSideBurns(0.28);
      addOptionalBangs(hair.bangsStyle ?? 'straight');

      const tieMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 }));
      const tailBottomY = -0.14 - 0.45 * (len - 1);

      for (const side of [-1, 1] as const) {
        const tie = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.13, 0.044, 10, 18)),
          tieMat,
        );
        tie.position.set(side * 0.69, 0.87, -0.14);
        tie.rotation.y = Math.PI / 2;
        group.add(tie);

        addSweptLocks([
          {
            pts: [
              [side * 0.69, 0.88, -0.14],
              [side * 0.88, 0.9, -0.18],
              [side * 0.96, 0.56, -0.22],
              [side * 0.9, 0.15, -0.24],
              [side * 0.82, tailBottomY, -0.22],
            ],
            w0: 0.24,
            wPeak: 0.42,
            wEnd: 0.14,
            thick: 0.22,
            mat: mainMat,
            steps: 22,
          },
          {
            pts: [
              [side * 0.72, 0.88, -0.14],
              [side * 0.94, 0.85, -0.1],
              [side * 1.0, 0.48, -0.16],
              [side * 0.88, tailBottomY + 0.12, -0.18],
            ],
            w0: 0.18,
            wPeak: 0.3,
            wEnd: 0.1,
            thick: 0.15,
            mat: accentMat,
          },
        ]);
      }
      break;
    }

    case 'curly_afro': {
      // Cohesive sculpted rounded-cloud afro halo using fitted base + overlapping sculpted curl crests (no polyhedral icosahedrons)
      addSkullCap(0.08, 0.56, true, 0.985);
      const curlSpecs: SweptLockSpec[] = [];
      const ringCount = 8;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const rIn = 0.24;
        const rMid = 0.62;
        const rOut = 0.82;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // Keep front face slightly lifted so eyes remain clearly visible
        const frontLift = Math.max(0, ca) * 0.18;
        curlSpecs.push({
          pts: [
            [sa * rIn, 1.24 + frontLift * 0.5, ca * rIn],
            [sa * rMid, 1.18 + frontLift, ca * rMid],
            [sa * rOut, 0.94 + frontLift * 1.1, ca * rOut],
            [sa * (rOut - 0.14), 0.74 + frontLift * 1.2, ca * (rOut - 0.14)],
          ],
          w0: 0.58,
          wPeak: 0.72,
          wEnd: 0.52,
          thick: 0.32,
          mat: i % 2 === 0 ? mainMat : accentMat,
          steps: 18,
        });
      }
      // Crown dome curls
      curlSpecs.push({
        pts: [
          [-0.25, 1.26, 0.18],
          [0, 1.44 * crownLift, 0.02],
          [0.25, 1.26, -0.18],
        ],
        w0: 0.72,
        wPeak: 0.92,
        wEnd: 0.72,
        thick: 0.36,
        mat: mainMat,
        steps: 16,
      });
      addSweptLocks(curlSpecs);
      break;
    }

    case 'mohawk': {
      addSkullCap(0.015, 0.32, true, 0.985);
      const lift = 0.18 * crownLift;
      addSweptLocks([
        {
          pts: [
            [0, 0.98, 0.54],
            [0, 1.28 + lift, 0.44],
            [0, 1.4 + lift, 0.08],
            [0, 1.32 + lift * 0.7, -0.34],
            [0, 1.04, -0.68],
            [0, 0.56, -0.66],
          ],
          w0: 0.24,
          wPeak: 0.34,
          wEnd: 0.2,
          thick: 0.32,
          mat: mainMat,
          steps: 24,
        },
        {
          pts: [
            [0, 1.04, 0.5],
            [0, 1.34 + lift, 0.38],
            [0, 1.44 + lift, 0.06],
            [0, 1.28 + lift * 0.6, -0.36],
          ],
          w0: 0.16,
          wPeak: 0.22,
          wEnd: 0.12,
          thick: 0.24,
          mat: accentMat,
        },
      ]);
      break;
    }
  }

  group.scale.set(vol, 1, vol);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
