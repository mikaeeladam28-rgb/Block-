import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CapeState } from './sceneSchema';

export interface BuiltCapePhysics {
  group: THREE.Group;
  applyCape: (cape: CapeState) => void;
  update: (
    delta: number,
    elapsed: number,
    worldVelX: number,
    worldVelY: number,
    worldVelZ: number,
    charYawRad: number,
    windDirDeg: number,
    windIntensity: number,
    opacity: number,
  ) => void;
  dispose: () => void;
}

/**
 * Multi-segment articulated 3D cape with damped spring-chain secondary motion,
 * responding to movement velocity, gravity, flight, and wind without torso clipping.
 */
export function buildCapePhysics(initial: CapeState): BuiltCapePhysics {
  const group = new THREE.Group();
  group.name = 'CharacterCape';
  // Mount behind upper torso back (y=1.96, z=-0.55)
  group.position.set(0, 1.96, -0.55);

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initial.color),
    roughness: 0.72,
    metalness: 0.04,
    transparent: false,
    opacity: 1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initial.secondaryColor || initial.color),
    roughness: 0.65,
    metalness: 0.06,
    transparent: false,
    opacity: 1,
  });

  // 4 articulated cape segments for realistic wave propagation
  const segCount = 4;
  const segHeight = 0.62;
  const pivots: THREE.Group[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const angles: number[] = [0.1, 0.06, 0.04, 0.02];
  const angVels: number[] = [0, 0, 0, 0];

  let parentObj: THREE.Object3D = group;
  for (let i = 0; i < segCount; i++) {
    const pivot = new THREE.Group();
    pivot.position.y = i === 0 ? 0 : -segHeight + 0.03;
    parentObj.add(pivot);
    pivots.push(pivot);

    const w = 1.9 + i * 0.14;
    const geo = new RoundedBoxGeometry(w, segHeight, 0.08, 2, 0.02);
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, i === segCount - 1 && initial.secondaryColor ? trimMat : mat);
    mesh.position.y = -segHeight / 2;
    mesh.castShadow = true;
    pivot.add(mesh);

    parentObj = pivot;
  }

  // Collar clasps
  const claspGeo = new RoundedBoxGeometry(0.24, 0.14, 0.16, 2, 0.03);
  geometries.push(claspGeo);
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(claspGeo, trimMat);
    clasp.position.set(side * 0.78, 0.02, 0.05);
    group.add(clasp);
  }

  const applyCape = (cape: CapeState) => {
    group.visible = cape.enabled;
    group.scale.set(1, cape.length || 1, 1);
    mat.color.set(cape.color);
    trimMat.color.set(cape.secondaryColor || cape.color);
  };

  const update = (
    delta: number,
    elapsed: number,
    worldVelX: number,
    worldVelY: number,
    worldVelZ: number,
    charYawRad: number,
    windDirDeg: number,
    windIntensity: number,
    opacity: number,
  ) => {
    if (!group.visible) return;
    const dt = Math.min(0.05, Math.max(0.001, delta));

    const isTrans = opacity < 0.99;
    mat.transparent = isTrans;
    mat.opacity = opacity;
    trimMat.transparent = isTrans;
    trimMat.opacity = opacity;

    // Project character velocity onto character's forward (+Z local) direction
    const fwdX = Math.sin(charYawRad);
    const fwdZ = Math.cos(charYawRad);
    const forwardSpeed = worldVelX * fwdX + worldVelZ * fwdZ;

    // Project wind vector onto character backward (-Z) so wind pushes cape back/sideways
    const windRad = THREE.MathUtils.degToRad(windDirDeg);
    const windX = Math.sin(windRad) * windIntensity;
    const windZ = Math.cos(windRad) * windIntensity;
    const windTrail = -(windX * fwdX + windZ * fwdZ);
    const windSide = windX * fwdZ - windZ * fwdX;

    const baseLift = Math.max(
      0.08,
      Math.min(
        1.25,
        0.1 +
          Math.max(0, forwardSpeed) * 0.095 +
          Math.max(0, -worldVelY) * 0.08 +
          Math.max(0, windTrail) * 0.35 +
          windIntensity * 0.14,
      ),
    );

    const sideSway = THREE.MathUtils.clamp(windSide * 0.18 + Math.sin(elapsed * 2.2) * 0.03 * (1 + windIntensity), -0.35, 0.35);

    const stiffness = 34;
    const damping = 7.5;

    for (let i = 0; i < segCount; i++) {
      const wave =
        Math.sin(elapsed * (3.8 + windIntensity * 2.5) - i * 0.9) *
        (0.04 + windIntensity * 0.08 + Math.min(0.16, Math.abs(forwardSpeed) * 0.015));

      const targetAngle =
        i === 0
          ? Math.max(0.08, baseLift + wave)
          : Math.max(-0.18, baseLift * 0.25 + wave);

      const force = (targetAngle - angles[i]) * stiffness - angVels[i] * damping;
      angVels[i] += force * dt;
      angles[i] += angVels[i] * dt;
      // Prevent back-clipping through torso
      if (i === 0 && angles[i] < 0.06) {
        angles[i] = 0.06;
        angVels[i] = Math.max(0, angVels[i]);
      }
      pivots[i].rotation.x = angles[i];
      pivots[i].rotation.z = sideSway * (i === 0 ? 0.45 : 0.25);
    }
  };

  applyCape(initial);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    mat.dispose();
    trimMat.dispose();
  };

  return { group, applyCape, update, dispose };
}
