import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PropState } from './sceneSchema';
import { loadImageDataUrlTexture } from './textureUtils';

export interface BuiltProp {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a composite 3-12 part procedural prop anchored at bottom-center (y=0).
 */
export function buildPropMesh(
  prop: PropState,
  imageAssets: Record<string, string> = {},
  maxAnisotropy = 4,
  onTextureLoad?: () => void,
): BuiltProp {
  const group = new THREE.Group();
  group.name = `prop_${prop.id}`;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const propTexUrl = prop.textureImageId ? imageAssets[prop.textureImageId] : undefined;
  let propTex: THREE.CanvasTexture | undefined;
  if (propTexUrl) {
    propTex = loadImageDataUrlTexture(propTexUrl, {
      maxAnisotropy,
      keyWhiteBackground: false,
      repeat: true,
      onLoad: () => onTextureLoad?.(),
    }).texture;
    textures.push(propTex);
  }

  const primaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: propTex ? 0xffffff : new THREE.Color(prop.color),
      map: propTex,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const secondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(prop.secondaryColor ?? prop.color),
      roughness: 0.52,
      metalness: 0.1,
    }),
  );

  switch (prop.kind) {
    case 'bush': {
      const darkMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(prop.secondaryColor ?? '#346633'),
          roughness: 0.85,
          metalness: 0.02,
        }),
      );
      const baseStem = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 0.35, 8)),
        trackMat(
          new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.9 }),
        ),
      );
      baseStem.position.y = 0.175;
      group.add(baseStem);

      const blobs: Array<[number, number, number, number, boolean]> = [
        [0, 0.62, 0, 0.72, false],
        [-0.45, 0.48, 0.22, 0.52, true],
        [0.46, 0.5, -0.18, 0.54, false],
        [0.12, 0.52, 0.42, 0.48, true],
        [-0.2, 0.88, -0.1, 0.46, false],
      ];
      for (const [x, y, z, r, dark] of blobs) {
        const mesh = new THREE.Mesh(
          trackGeo(new THREE.IcosahedronGeometry(r, 1)),
          dark ? darkMat : primaryMat,
        );
        mesh.position.set(x, y, z);
        mesh.scale.set(1.05, 0.88, 1.05);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      break;
    }

    case 'tree': {
      const trunkMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: prop.secondaryColor ?? '#6b4d36',
          roughness: 0.9,
        }),
      );
      const trunk = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 2.6, 10)),
        trunkMat,
      );
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      const branch1 = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 8)),
        trunkMat,
      );
      branch1.position.set(0.35, 2.0, 0);
      branch1.rotation.z = -0.65;
      group.add(branch1);

      const canopies: Array<[number, number, number, number]> = [
        [0, 3.25, 0, 1.35],
        [-0.75, 2.75, 0.4, 0.95],
        [0.78, 2.85, -0.35, 0.95],
        [0.1, 4.15, 0.1, 0.9],
      ];
      for (const [x, y, z, r] of canopies) {
        const foliage = new THREE.Mesh(
          trackGeo(new THREE.DodecahedronGeometry(r, 1)),
          primaryMat,
        );
        foliage.position.set(x, y, z);
        foliage.castShadow = true;
        foliage.receiveShadow = true;
        group.add(foliage);
      }
      break;
    }

    case 'rock': {
      const main = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(0.95, 0)),
        primaryMat,
      );
      main.position.y = 0.55;
      main.scale.set(1.2, 0.78, 1.0);
      main.castShadow = true;
      main.receiveShadow = true;

      const sub1 = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(0.55, 0)),
        secondaryMat,
      );
      sub1.position.set(0.68, 0.34, 0.32);
      sub1.scale.set(1.0, 0.72, 1.1);

      const sub2 = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(0.42, 0)),
        primaryMat,
      );
      sub2.position.set(-0.62, 0.28, -0.24);
      group.add(main, sub1, sub2);
      break;
    }

    case 'crate': {
      const body = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(1.5, 1.5, 1.5, 2, 0.04)),
        primaryMat,
      );
      body.position.y = 0.75;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const braceGeo = trackGeo(new RoundedBoxGeometry(1.56, 0.16, 1.56, 1, 0.02));
      const topBrace = new THREE.Mesh(braceGeo, secondaryMat);
      topBrace.position.y = 1.42;
      const botBrace = new THREE.Mesh(braceGeo, secondaryMat);
      botBrace.position.y = 0.08;
      const diag = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.54, 0.14, 1.95)),
        secondaryMat,
      );
      diag.position.y = 0.75;
      diag.rotation.x = Math.PI / 4;
      group.add(topBrace, botBrace, diag);
      break;
    }

    case 'pillar': {
      const base = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(1.4, 0.35, 1.4, 2, 0.04)),
        secondaryMat,
      );
      base.position.y = 0.175;
      const shaft = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.45, 0.5, 3.6, 16)),
        primaryMat,
      );
      shaft.position.y = 2.15;
      shaft.castShadow = true;
      const cap = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(1.35, 0.35, 1.35, 2, 0.04)),
        secondaryMat,
      );
      cap.position.y = 4.12;
      group.add(base, shaft, cap);
      break;
    }

    case 'building': {
      const roofMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: prop.secondaryColor ?? '#606d80',
          roughness: 0.48,
          metalness: 0.25,
        }),
      );
      const glassMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x93c5fd,
          roughness: 0.18,
          metalness: 0.7,
        }),
      );
      const plinth = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(6.4, 0.4, 5.4, 2, 0.04)),
        roofMat,
      );
      plinth.position.y = 0.2;
      const walls = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(6.0, 4.4, 5.0, 2, 0.05)),
        primaryMat,
      );
      walls.position.y = 2.6;
      walls.castShadow = true;
      walls.receiveShadow = true;
      const roof = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(6.5, 0.45, 5.5, 2, 0.05)),
        roofMat,
      );
      roof.position.y = 5.0;
      const door = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(1.2, 2.3, 0.16, 2, 0.03)),
        roofMat,
      );
      door.position.set(0, 1.55, 2.52);
      const winGeo = trackGeo(new THREE.BoxGeometry(1.1, 1.1, 0.12));
      const winL = new THREE.Mesh(winGeo, glassMat);
      winL.position.set(-1.7, 2.9, 2.51);
      const winR = new THREE.Mesh(winGeo, glassMat);
      winR.position.set(1.7, 2.9, 2.51);
      group.add(plinth, walls, roof, door, winL, winR);
      break;
    }

    case 'bench': {
      const seat = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(2.6, 0.14, 0.85, 2, 0.03)),
        primaryMat,
      );
      seat.position.y = 0.72;
      const back = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(2.6, 0.7, 0.12, 2, 0.03)),
        primaryMat,
      );
      back.position.set(0, 1.22, -0.36);
      back.rotation.x = -0.12;
      const legGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.72));
      const legL = new THREE.Mesh(legGeo, secondaryMat);
      legL.position.set(-1.05, 0.36, 0);
      const legR = new THREE.Mesh(legGeo, secondaryMat);
      legR.position.set(1.05, 0.36, 0);
      group.add(seat, back, legL, legR);
      break;
    }

    case 'lamp': {
      const base = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.28, 0.36, 0.35, 12)),
        primaryMat,
      );
      base.position.y = 0.175;
      const pole = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 10)),
        primaryMat,
      );
      pole.position.y = 2.55;
      const lanternMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: prop.secondaryColor ?? '#fde68a',
          emissive: new THREE.Color(prop.secondaryColor ?? '#fcd34d'),
          emissiveIntensity: 0.75,
          roughness: 0.25,
        }),
      );
      const bulb = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.32, 16, 12)),
        lanternMat,
      );
      bulb.position.y = 4.9;
      const cap = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.44, 0.28, 12)),
        primaryMat,
      );
      cap.position.y = 5.26;
      group.add(base, pole, bulb, cap);
      break;
    }

    case 'flower_patch': {
      const base = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.85, 0.95, 0.14, 10)),
        primaryMat,
      );
      base.position.y = 0.07;
      group.add(base);
      const stemMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x3b7d3b, roughness: 0.8 }),
      );
      const offsets: Array<[number, number]> = [
        [0, 0],
        [-0.4, 0.25],
        [0.42, 0.15],
        [-0.18, -0.4],
        [0.25, -0.35],
      ];
      for (const [ox, oz] of offsets) {
        const stem = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 6)),
          stemMat,
        );
        stem.position.set(ox, 0.25, oz);
        const blossom = new THREE.Mesh(
          trackGeo(new THREE.DodecahedronGeometry(0.14, 0)),
          secondaryMat,
        );
        blossom.position.set(ox, 0.45, oz);
        group.add(stem, blossom);
      }
      break;
    }

    case 'fence': {
      const postGeo = trackGeo(new RoundedBoxGeometry(0.22, 1.35, 0.22, 2, 0.03));
      const postL = new THREE.Mesh(postGeo, secondaryMat);
      postL.position.set(-1.1, 0.675, 0);
      const postR = new THREE.Mesh(postGeo, secondaryMat);
      postR.position.set(1.1, 0.675, 0);
      const railGeo = trackGeo(new RoundedBoxGeometry(2.4, 0.14, 0.09, 1, 0.02));
      const railTop = new THREE.Mesh(railGeo, primaryMat);
      railTop.position.set(0, 1.02, 0);
      const railBot = new THREE.Mesh(railGeo, primaryMat);
      railBot.position.set(0, 0.48, 0);
      group.add(postL, postR, railTop, railBot);
      break;
    }
  }

  group.position.set(prop.position[0], prop.position[1], prop.position[2]);
  group.rotation.y = THREE.MathUtils.degToRad(prop.rotationYDeg);
  group.scale.setScalar(prop.scale);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Generates an instanced field of grass blades across the ground plane when grassDensity > 0.
 */
export function buildGrassField(density: number): {
  mesh: THREE.InstancedMesh;
  dispose: () => void;
} {
  const count = Math.max(120, Math.floor(density * 1400));
  const bladeGeo = new THREE.ConeGeometry(0.11, 0.42, 4);
  bladeGeo.translate(0, 0.21, 0); // Pivot at bottom center

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });

  const mesh = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
  mesh.name = 'GrassField';

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Deterministic pseudo-random scatter so renders stay consistent
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 1.6 + Math.sqrt(rand()) * 26;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const s = 0.75 + rand() * 0.75;

    dummy.position.set(x, 0, z);
    dummy.rotation.set(
      (rand() - 0.5) * 0.25,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 0.25,
    );
    dummy.scale.set(s, s * (0.8 + rand() * 0.6), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.setHSL(0.29 + (rand() - 0.5) * 0.04, 0.56 + rand() * 0.14, 0.16 + rand() * 0.1);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();

  return {
    mesh,
    dispose: () => {
      bladeGeo.dispose();
      bladeMat.dispose();
    },
  };
}
