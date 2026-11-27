import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {
  AccessoryKind,
  CharacterState,
  FaceState,
  HairState,
  HeadShapeKind,
  LowerGarmentState,
  ShoesState,
  UpperGarmentState,
} from './sceneSchema';
import type { RigPose } from './rigKinematics';
import {
  applyHeadFaceUVs,
  buildRobloxFace,
  type BuiltRobloxFace,
} from './robloxFace';
import { buildRobloxHair, type BuiltHair } from './robloxHair';
import { buildCapePhysics, type BuiltCapePhysics } from './secondaryPhysics';
import {
  buildSleeveFaceMaterials,
  buildTorsoFaceMaterials,
  buildTrouserFaceMaterials,
  enableRoundedBoxFaceGroups,
  hasDetailedLowerGraphics,
  hasDetailedUpperGraphics,
} from './garmentCompositor';
import {
  createPatternTexture,
  loadImageDataUrlTexture,
} from './textureUtils';

function createRobloxHeadGeometry(shape: HeadShapeKind): THREE.BufferGeometry {
  if (shape === 'blocky') {
    const geo = new RoundedBoxGeometry(1.24, 1.18, 1.24, 3, 0.14);
    geo.translate(0, 0.59, 0);
    enableRoundedBoxFaceGroups(geo);
    applyHeadFaceUVs(geo, 'blocky');
    return geo;
  }
  if (shape === 'round') {
    // phiStart = -PI/2 puts UV seam on -Z (back of head) and +Z cleanly at u=0.5
    const geo = new THREE.SphereGeometry(0.64, 48, 24, -Math.PI / 2, Math.PI * 2);
    geo.scale(1.0, 0.96, 1.0);
    geo.translate(0, 0.6, 0);
    geo.computeVertexNormals();
    applyHeadFaceUVs(geo, 'round');
    return geo;
  }

  // Classic Roblox rounded-cylinder head: radius 0.63, height 1.18
  const r = 0.63;
  const h = 1.18;
  const bevel = 0.22;
  const pts: THREE.Vector2[] = [];

  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(r - bevel, 0));
  const steps = 7;
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push(
      new THREE.Vector2(
        r - bevel + Math.sin(a) * bevel,
        bevel - Math.cos(a) * bevel,
      ),
    );
  }
  pts.push(new THREE.Vector2(r, h - bevel));
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push(
      new THREE.Vector2(
        r - bevel + Math.cos(a) * bevel,
        h - bevel + Math.sin(a) * bevel,
      ),
    );
  }
  pts.push(new THREE.Vector2(0, h));

  // phiStart = -PI puts UV seam cleanly on the back (-Z) and front (+Z) at u=0.5
  const geo = new THREE.LatheGeometry(pts, 48, -Math.PI, Math.PI * 2);
  geo.computeVertexNormals();
  applyHeadFaceUVs(geo, 'classic');
  return geo;
}

function buildAccessoryGroup(kind: AccessoryKind): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'none') return group;

  if (kind === 'cap') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xd14343,
      roughness: 0.65,
      metalness: 0.05,
    });
    const brimMat = new THREE.MeshStandardMaterial({
      color: 0x2a313d,
      roughness: 0.5,
      metalness: 0.1,
    });
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.64, 0.36, 24),
      crownMat,
    );
    crown.position.y = 1.04;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      crownMat,
    );
    dome.position.y = 1.22;
    const brim = new THREE.Mesh(
      new RoundedBoxGeometry(1.16, 0.09, 0.85, 2, 0.03),
      brimMat,
    );
    brim.position.set(0, 0.9, 0.45);
    const button = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12),
      brimMat,
    );
    button.position.y = 1.54;
    group.add(crown, dome, brim, button);
  } else if (kind === 'beanie') {
    const knitMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.88,
      metalness: 0.02,
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
      metalness: 0.02,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.655, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      knitMat,
    );
    dome.position.y = 0.86;
    dome.scale.set(1.01, 0.82, 1.01);
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.665, 0.665, 0.22, 24),
      cuffMat,
    );
    cuff.position.y = 0.96;
    const pom = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.16, 1),
      cuffMat,
    );
    pom.position.y = 1.44;
    group.add(dome, cuff, pom);
  } else if (kind === 'blindfold') {
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.78,
      metalness: 0.04,
    });
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.655, 0.655, 0.34, 28),
      bandMat,
    );
    wrap.position.y = 0.7;
    const knot = new THREE.Mesh(
      new RoundedBoxGeometry(0.28, 0.16, 0.18, 2, 0.04),
      bandMat,
    );
    knot.position.set(0, 0.7, -0.66);
    group.add(wrap, knot);
  } else if (kind === 'headband') {
    const clothMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
    });
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.75,
    });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.18, 28),
      clothMat,
    );
    band.position.y = 0.92;
    const plate = new THREE.Mesh(
      new RoundedBoxGeometry(0.56, 0.14, 0.08, 2, 0.02),
      plateMat,
    );
    plate.position.set(0, 0.92, 0.64);
    group.add(band, plate);
  } else if (kind === 'tophat') {
    const hatMat = new THREE.MeshStandardMaterial({
      color: 0x22262e,
      roughness: 0.55,
      metalness: 0.1,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xc93b3b,
      roughness: 0.45,
      metalness: 0.1,
    });
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.92, 0.08, 28),
      hatMat,
    );
    brim.position.y = 1.12;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.18, 28),
      bandMat,
    );
    band.position.y = 1.25;
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.55, 0.68, 28),
      hatMat,
    );
    tube.position.y = 1.66;
    group.add(brim, band, tube);
  } else if (kind === 'visor') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x262b35,
      roughness: 0.35,
      metalness: 0.6,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.18,
    });
    const lens = new THREE.Mesh(
      new RoundedBoxGeometry(1.16, 0.32, 0.28, 2, 0.05),
      lensMat,
    );
    lens.position.set(0, 0.66, 0.5);
    const strap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.61, 0.61, 0.16, 24),
      frameMat,
    );
    strap.position.set(0, 0.66, 0);
    const bridge = new THREE.Mesh(
      new RoundedBoxGeometry(1.22, 0.08, 0.34, 2, 0.02),
      frameMat,
    );
    bridge.position.set(0, 0.81, 0.49);
    group.add(strap, lens, bridge);
  } else if (kind === 'glasses') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.32,
      metalness: 0.55,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.5,
    });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(
        new RoundedBoxGeometry(0.38, 0.24, 0.06, 2, 0.03),
        frameMat,
      );
      rim.position.set(side * 0.23, 0.69, 0.625);
      const lens = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.17),
        lensMat,
      );
      lens.position.set(side * 0.23, 0.69, 0.658);
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.05, 0.72),
        frameMat,
      );
      arm.position.set(side * 0.46, 0.71, 0.3);
      group.add(rim, lens, arm);
    }
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.045, 0.06),
      frameMat,
    );
    bridge.position.set(0, 0.71, 0.625);
    group.add(bridge);
  } else if (kind === 'backpack') {
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x3b6ea5,
      roughness: 0.68,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x263142,
      roughness: 0.45,
      metalness: 0.25,
    });
    const mainBag = new THREE.Mesh(
      new RoundedBoxGeometry(1.38, 1.48, 0.62, 3, 0.08),
      packMat,
    );
    mainBag.position.set(0, 1.05, -0.78);
    const pocket = new THREE.Mesh(
      new RoundedBoxGeometry(1.06, 0.64, 0.24, 2, 0.06),
      trimMat,
    );
    pocket.position.set(0, 0.72, -1.1);
    const handle = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.14, 0.18, 2, 0.04),
      trimMat,
    );
    handle.position.set(0, 1.84, -0.76);
    group.add(mainBag, pocket, handle);
    group.userData.attachToTorso = true;
  }

  return group;
}

function disposeGroupResources(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && typeof m === 'object') {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          m.dispose();
        }
      }
    }
  });
}

function applyOpacityToGroup(group: THREE.Object3D, opacity: number) {
  const isTrans = opacity < 0.99;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && typeof m === 'object' && 'opacity' in m) {
          const mat = m as THREE.MeshStandardMaterial;
          if (mat.userData.baseOpacity === undefined) {
            mat.userData.baseOpacity = mat.opacity;
            mat.userData.baseTransparent = mat.transparent;
          }
          mat.transparent = mat.userData.baseTransparent || isTrans;
          mat.opacity = (mat.userData.baseOpacity as number) * opacity;
        }
      }
    }
  });
}

export interface RobloxCharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torsoPivot: THREE.Group;
  neckPivot: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  updatePose: (pose: RigPose) => void;
  updateDynamicEffects: (
    delta: number,
    elapsed: number,
    velX: number,
    velY: number,
    velZ: number,
    yawRad: number,
    windDirDeg: number,
    windIntensity: number,
  ) => void;
  applyState: (state: CharacterState, imageAssets?: Record<string, string>) => void;
  dispose: () => void;
}

export function createRobloxCharacterRig(
  initialState: CharacterState,
  maxAnisotropy: number,
  initialImageAssets: Record<string, string> = {},
  onAsyncTextureLoad?: () => void,
): RobloxCharacterRig {
  const root = new THREE.Group();
  root.name = `character_${initialState.id}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const makeMat = (hex: string, roughness = 0.62) => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness,
      metalness: 0.04,
    });
    materials.push(mat);
    return mat;
  };

  const headSkinMat = makeMat(initialState.colors.head, 0.56);
  // Keep headFaceMat white so UV-mapped 2D face atlas skin color is never double-multiplied
  const headFaceMat = makeMat('#ffffff', 0.56);
  const torsoMat = makeMat(initialState.colors.torso, 0.64);
  const leftArmMat = makeMat(initialState.colors.leftArm, 0.62);
  const rightArmMat = makeMat(initialState.colors.rightArm, 0.62);
  const leftHandMat = makeMat(initialState.colors.leftHand, 0.58);
  const rightHandMat = makeMat(initialState.colors.rightHand, 0.58);
  const leftLegMat = makeMat(initialState.colors.leftLeg, 0.66);
  const rightLegMat = makeMat(initialState.colors.rightLeg, 0.66);
  const leftFootMat = makeMat(initialState.colors.leftFoot, 0.64);
  const rightFootMat = makeMat(initialState.colors.rightFoot, 0.64);

  // Contact shadow disc under character
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(30, 35, 45, 0.28)');
  grad.addColorStop(0.6, 'rgba(30, 35, 45, 0.1)');
  grad.addColorStop(1, 'rgba(30, 35, 45, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(shadowTex);

  const shadowGeo = new THREE.CircleGeometry(1.75, 32);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // Hips / Pelvis root at y = 2.0
  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.y = 2.0;
  root.add(hips);

  // Torso (2.0 x 2.0 x 1.0)
  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'Torso';
  hips.add(torsoPivot);

  const torsoBodyGroup = new THREE.Group();
  torsoPivot.add(torsoBodyGroup);

  const torsoGeo = new RoundedBoxGeometry(2.0, 2.0, 1.0, 3, 0.055);
  geometries.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.position.y = 1.0;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoBodyGroup.add(torsoMesh);

  // Neck + Head
  const neckPivot = new THREE.Group();
  neckPivot.name = 'Head';
  neckPivot.position.y = 2.01;
  torsoPivot.add(neckPivot);

  let currentHeadShape: HeadShapeKind = initialState.headShape;
  let headGeo = createRobloxHeadGeometry(currentHeadShape);
  const blockyHeadMats: THREE.Material[] = [
    headSkinMat,
    headSkinMat,
    headSkinMat,
    headSkinMat,
    headFaceMat,
    headSkinMat,
  ];
  const headMesh = new THREE.Mesh(
    headGeo,
    currentHeadShape === 'blocky' ? blockyHeadMats : headFaceMat,
  );
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  neckPivot.add(headMesh);

  // Modular PS2-style UV-mapped 2D facial texture compositor + optional 3D nose
  const builtFace: BuiltRobloxFace = buildRobloxFace(
    initialState.face,
    maxAnisotropy,
    initialImageAssets,
    onAsyncTextureLoad,
  );
  builtFace.bindHeadTarget(headFaceMat, currentHeadShape, initialState.colors.head);
  neckPivot.add(builtFace.group);

  // Shared limb segment geometry + distinct hand & foot cap segments
  const upperArmGeo = new RoundedBoxGeometry(0.96, 1.0, 0.96, 3, 0.05);
  const lowerArmGeo = new RoundedBoxGeometry(0.96, 0.78, 0.96, 3, 0.05);
  const handGeo = new RoundedBoxGeometry(0.94, 0.24, 0.94, 3, 0.045);
  const upperLegGeo = new RoundedBoxGeometry(0.96, 1.0, 0.96, 3, 0.05);
  const lowerLegGeo = new RoundedBoxGeometry(0.96, 0.8, 0.96, 3, 0.05);
  const footGeo = new RoundedBoxGeometry(0.96, 0.22, 0.98, 3, 0.04);
  const jointCapGeo = new THREE.SphereGeometry(0.22, 12, 10);
  geometries.push(
    upperArmGeo,
    lowerArmGeo,
    handGeo,
    upperLegGeo,
    lowerLegGeo,
    footGeo,
    jointCapGeo,
  );

  const buildArm = (
    name: string,
    xPos: number,
    armMat: THREE.MeshStandardMaterial,
    handMat: THREE.MeshStandardMaterial,
  ) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = `${name}Shoulder`;
    shoulderPivot.position.set(xPos, 1.75, 0);
    torsoPivot.add(shoulderPivot);

    const shoulderCap = new THREE.Mesh(jointCapGeo, armMat);
    shoulderPivot.add(shoulderCap);

    const upperArm = new THREE.Mesh(upperArmGeo, armMat);
    upperArm.name = `${name}UpperArm`;
    upperArm.position.y = -0.25;
    upperArm.castShadow = true;
    upperArm.receiveShadow = true;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.name = `${name}Elbow`;
    elbowPivot.position.y = -0.75;
    shoulderPivot.add(elbowPivot);

    const elbowCap = new THREE.Mesh(jointCapGeo, armMat);
    elbowPivot.add(elbowCap);

    const lowerArm = new THREE.Mesh(lowerArmGeo, armMat);
    lowerArm.name = `${name}LowerArm`;
    lowerArm.position.y = -0.39;
    lowerArm.castShadow = true;
    lowerArm.receiveShadow = true;
    elbowPivot.add(lowerArm);

    const handMesh = new THREE.Mesh(handGeo, handMat);
    handMesh.name = `${name}Hand`;
    handMesh.position.y = -0.88;
    handMesh.castShadow = true;
    handMesh.receiveShadow = true;
    elbowPivot.add(handMesh);

    return { shoulderPivot, elbowPivot, handMesh };
  };

  const buildLeg = (
    name: string,
    xPos: number,
    legMat: THREE.MeshStandardMaterial,
    footMat: THREE.MeshStandardMaterial,
  ) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = `${name}Hip`;
    hipPivot.position.set(xPos, 0, 0);
    hips.add(hipPivot);

    const hipCap = new THREE.Mesh(jointCapGeo, legMat);
    hipPivot.add(hipCap);

    const upperLeg = new THREE.Mesh(upperLegGeo, legMat);
    upperLeg.name = `${name}UpperLeg`;
    upperLeg.position.y = -0.5;
    upperLeg.castShadow = true;
    upperLeg.receiveShadow = true;
    hipPivot.add(upperLeg);

    const kneePivot = new THREE.Group();
    kneePivot.name = `${name}Knee`;
    kneePivot.position.y = -1.0;
    hipPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(jointCapGeo, legMat);
    kneePivot.add(kneeCap);

    const lowerLeg = new THREE.Mesh(lowerLegGeo, legMat);
    lowerLeg.name = `${name}LowerLeg`;
    lowerLeg.position.y = -0.4;
    lowerLeg.castShadow = true;
    lowerLeg.receiveShadow = true;
    kneePivot.add(lowerLeg);

    const footMesh = new THREE.Mesh(footGeo, footMat);
    footMesh.name = `${name}Foot`;
    footMesh.position.y = -0.89;
    footMesh.castShadow = true;
    footMesh.receiveShadow = true;
    kneePivot.add(footMesh);

    return { hipPivot, kneePivot, footMesh };
  };

  const leftArm = buildArm('Left', 1.52, leftArmMat, leftHandMat);
  const rightArm = buildArm('Right', -1.52, rightArmMat, rightHandMat);
  const leftLeg = buildLeg('Left', 0.52, leftLegMat, leftFootMat);
  const rightLeg = buildLeg('Right', -0.52, rightLegMat, rightFootMat);

  // Modular garment, hair & cape mounts
  let currentAccessoryKind: AccessoryKind = 'none';
  let accessoryGroup: THREE.Group | null = null;

  let currentHairSig = '';
  let builtHair: BuiltHair | null = null;

  const builtCape: BuiltCapePhysics = buildCapePhysics(initialState.cape);
  torsoPivot.add(builtCape.group);

  let currentUpperSig = '';
  const upperTorsoGroup = new THREE.Group();
  const upperLeftShoulderGroup = new THREE.Group();
  const upperLeftElbowGroup = new THREE.Group();
  const upperRightShoulderGroup = new THREE.Group();
  const upperRightElbowGroup = new THREE.Group();
  torsoBodyGroup.add(upperTorsoGroup);
  leftArm.shoulderPivot.add(upperLeftShoulderGroup);
  leftArm.elbowPivot.add(upperLeftElbowGroup);
  rightArm.shoulderPivot.add(upperRightShoulderGroup);
  rightArm.elbowPivot.add(upperRightElbowGroup);

  let currentLowerSig = '';
  const lowerHipsGroup = new THREE.Group();
  const lowerLeftHipGroup = new THREE.Group();
  const lowerLeftKneeGroup = new THREE.Group();
  const lowerRightHipGroup = new THREE.Group();
  const lowerRightKneeGroup = new THREE.Group();
  hips.add(lowerHipsGroup);
  leftLeg.hipPivot.add(lowerLeftHipGroup);
  leftLeg.kneePivot.add(lowerLeftKneeGroup);
  rightLeg.hipPivot.add(lowerRightHipGroup);
  rightLeg.kneePivot.add(lowerRightKneeGroup);

  let currentShoesSig = '';
  const shoesLeftGroup = new THREE.Group();
  const shoesRightGroup = new THREE.Group();
  leftLeg.kneePivot.add(shoesLeftGroup);
  rightLeg.kneePivot.add(shoesRightGroup);

  const clearGroup = (grp: THREE.Group) => {
    disposeGroupResources(grp);
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  };

  const setAccessory = (kind: AccessoryKind) => {
    if (kind === currentAccessoryKind) return;
    if (accessoryGroup) {
      accessoryGroup.parent?.remove(accessoryGroup);
      disposeGroupResources(accessoryGroup);
      accessoryGroup = null;
    }
    currentAccessoryKind = kind;
    if (kind !== 'none') {
      accessoryGroup = buildAccessoryGroup(kind);
      if (accessoryGroup.userData.attachToTorso) {
        torsoBodyGroup.add(accessoryGroup);
      } else {
        neckPivot.add(accessoryGroup);
      }
    }
  };

  const setHair = (hair: HairState) => {
    const sig = JSON.stringify(hair);
    if (sig === currentHairSig) return;
    currentHairSig = sig;
    if (builtHair) {
      builtHair.group.parent?.remove(builtHair.group);
      builtHair.dispose();
      builtHair = null;
    }
    if (hair.style !== 'none') {
      builtHair = buildRobloxHair(hair);
      neckPivot.add(builtHair.group);
    }
  };

  const makeGarmentMaterial = (
    colorHex: string,
    secondaryHex: string | undefined,
    pattern: UpperGarmentState['pattern'],
    textureImageId: string | undefined,
    imageAssets: Record<string, string>,
  ): THREE.MeshStandardMaterial => {
    const texUrl = textureImageId ? imageAssets[textureImageId] : undefined;
    if (texUrl) {
      const loaded = loadImageDataUrlTexture(texUrl, {
        maxAnisotropy,
        keyWhiteBackground: false,
        repeat: true,
        onLoad: () => onAsyncTextureLoad?.(),
      });
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: loaded.texture,
        roughness: 0.72,
        metalness: 0.03,
      });
    }
    const patternTex = createPatternTexture(
      pattern,
      colorHex,
      secondaryHex,
      maxAnisotropy,
    );
    if (patternTex) {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: patternTex,
        roughness: pattern === 'denim' ? 0.86 : 0.72,
        metalness: 0.02,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.74,
      metalness: 0.03,
    });
  };

  const setUpperGarment = (
    upper: UpperGarmentState,
    imageAssets: Record<string, string>,
  ) => {
    const frontUrl = upper.frontGraphicImageId
      ? imageAssets[upper.frontGraphicImageId]
      : undefined;
    const backUrl = upper.backGraphicImageId
      ? imageAssets[upper.backGraphicImageId]
      : undefined;
    const texUrl = upper.textureImageId
      ? imageAssets[upper.textureImageId]
      : undefined;
    const patchUrls = (upper.patches ?? []).map((p) =>
      p.imageId ? imageAssets[p.imageId] : undefined,
    );
    const sig = JSON.stringify({ upper, frontUrl, backUrl, texUrl, patchUrls });
    if (sig === currentUpperSig) return;
    currentUpperSig = sig;

    clearGroup(upperTorsoGroup);
    clearGroup(upperLeftShoulderGroup);
    clearGroup(upperLeftElbowGroup);
    clearGroup(upperRightShoulderGroup);
    clearGroup(upperRightElbowGroup);

    if (upper.kind === 'none') return;

    const mainMat = makeGarmentMaterial(
      upper.color,
      upper.secondaryColor,
      upper.pattern,
      upper.textureImageId,
      imageAssets,
    );
    const trimColor =
      upper.trimColor ||
      upper.secondaryColor ||
      new THREE.Color(upper.color).offsetHSL(0, 0, -0.07).getStyle();
    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(trimColor),
      roughness: 0.76,
      metalness: 0.03,
    });

    const useDetailedTorso = hasDetailedUpperGraphics(upper);
    const isOpenFront =
      upper.closure === 'open_front' ||
      (upper.kind === 'jacket' &&
        !upper.closure &&
        !useDetailedTorso &&
        !upper.collarStyle);

    if (isOpenFront) {
      const innerMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(upper.secondaryColor || '#f1f5f9'),
        roughness: 0.74,
        metalness: 0.02,
      });
      const innerPanel = new THREE.Mesh(
        new RoundedBoxGeometry(1.98, 2.0, 1.03, 3, 0.04),
        innerMat,
      );
      innerPanel.position.y = 1.0;
      upperTorsoGroup.add(innerPanel);

      const panelGeo = new RoundedBoxGeometry(0.7, 2.02, 1.07, 3, 0.04);
      const leftPanel = new THREE.Mesh(panelGeo, mainMat);
      leftPanel.position.set(0.68, 1.0, 0);
      leftPanel.castShadow = true;
      const rightPanel = new THREE.Mesh(panelGeo.clone(), mainMat.clone());
      rightPanel.position.set(-0.68, 1.0, 0);
      rightPanel.castShadow = true;

      const backPanel = new THREE.Mesh(
        new RoundedBoxGeometry(2.06, 2.02, 0.54, 3, 0.04),
        mainMat.clone(),
      );
      backPanel.position.set(0, 1.0, -0.265);
      upperTorsoGroup.add(leftPanel, rightPanel, backPanel);
    } else {
      const shellW = upper.fit === 'standard' ? 2.08 : 2.055;
      const shellD = upper.fit === 'standard' ? 1.08 : 1.055;
      const torsoGeo = new RoundedBoxGeometry(shellW, 2.015, shellD, 3, 0.045);

      let torsoMaterial: THREE.Material | THREE.Material[] = mainMat;
      if (useDetailedTorso) {
        enableRoundedBoxFaceGroups(torsoGeo);
        torsoMaterial = buildTorsoFaceMaterials(
          upper,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
      }

      const torsoShell = new THREE.Mesh(torsoGeo, torsoMaterial);
      torsoShell.position.y = 1.0;
      torsoShell.castShadow = true;
      torsoShell.receiveShadow = true;
      upperTorsoGroup.add(torsoShell);

      if (!useDetailedTorso) {
        const hem = new THREE.Mesh(
          new RoundedBoxGeometry(shellW + 0.015, 0.095, shellD + 0.015, 2, 0.025),
          trimMat,
        );
        hem.position.y = 0.05;
        upperTorsoGroup.add(hem);
      }
    }

    // Collar construction
    const effectiveCollar =
      upper.collarStyle ||
      (upper.kind === 'hoodie'
        ? 'hood'
        : upper.kind === 'tracksuit_jacket' || upper.kind === 'varsity_jacket'
          ? 'stand_collar'
          : upper.kind === 'shirt' || upper.kind === 'coat'
            ? 'fold_collar'
            : 'crew');

    if (effectiveCollar === 'stand_collar') {
      const standMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(upper.color),
        roughness: 0.72,
        metalness: 0.03,
      });
      const standCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.585, 0.22, 24),
        standMat,
      );
      standCollar.position.y = 2.065;
      standCollar.castShadow = true;
      upperTorsoGroup.add(standCollar);

      if (upper.trimColor) {
        const edgeRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.545, 0.024, 8, 24),
          trimMat.clone(),
        );
        edgeRing.rotation.x = Math.PI / 2;
        edgeRing.position.y = 2.17;
        upperTorsoGroup.add(edgeRing);
      }
      if (upper.closure === 'zipper') {
        const zipPull = new THREE.Mesh(
          new RoundedBoxGeometry(0.055, 0.19, 0.06, 2, 0.015),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(upper.zipperColor || upper.trimColor || '#e2e8f0'),
            roughness: 0.45,
            metalness: 0.2,
          }),
        );
        zipPull.position.set(0, 2.06, 0.56);
        upperTorsoGroup.add(zipPull);
      }
    } else if (effectiveCollar === 'fold_collar') {
      const collarRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.045, 10, 24),
        trimMat.clone(),
      );
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.y = 2.005;
      upperTorsoGroup.add(collarRing);

      const lapelGeo = new RoundedBoxGeometry(0.28, 0.14, 0.08, 2, 0.025);
      for (const side of [-1, 1]) {
        const lapel = new THREE.Mesh(lapelGeo.clone(), mainMat.clone());
        lapel.position.set(side * 0.24, 1.98, 0.525);
        lapel.rotation.z = side * -0.35;
        upperTorsoGroup.add(lapel);
      }
      lapelGeo.dispose();
    } else if (effectiveCollar === 'vneck') {
      const barGeo = new RoundedBoxGeometry(0.32, 0.06, 0.05, 2, 0.015);
      for (const side of [-1, 1]) {
        const bar = new THREE.Mesh(barGeo.clone(), trimMat.clone());
        bar.position.set(side * 0.13, 1.88, 0.525);
        bar.rotation.z = side * 0.65;
        upperTorsoGroup.add(bar);
      }
      barGeo.dispose();
    } else if (effectiveCollar !== 'none') {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.045, 10, 24),
        trimMat.clone(),
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 2.005;
      upperTorsoGroup.add(collar);
    }

    if (upper.kind === 'hoodie' || effectiveCollar === 'hood') {
      const hood = new THREE.Mesh(
        new RoundedBoxGeometry(1.16, 0.24, 0.42, 3, 0.08),
        mainMat.clone(),
      );
      hood.position.set(0, 1.94, -0.44);
      hood.rotation.x = 0.22;
      upperTorsoGroup.add(hood);

      const cordMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.6,
      });
      const cordGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.46, 8);
      for (const side of [-1, 1]) {
        const cord = new THREE.Mesh(cordGeo.clone(), cordMat.clone());
        cord.position.set(side * 0.2, 1.66, 0.545);
        upperTorsoGroup.add(cord);
      }
      cordGeo.dispose();
      cordMat.dispose();
    }

    const addSleevePair = (
      side: 'left' | 'right',
      shoulderGrp: THREE.Group,
      elbowGrp: THREE.Group,
    ) => {
      if (upper.sleeveLength === 'sleeveless') return;
      if (upper.sleeveLength === 'short') {
        const shortGeo = new RoundedBoxGeometry(1.015, 0.78, 1.015, 3, 0.045);
        let shortMat: THREE.Material | THREE.Material[] = mainMat.clone();
        if (useDetailedTorso) {
          enableRoundedBoxFaceGroups(shortGeo);
          shortMat = buildSleeveFaceMaterials(
            side,
            'short',
            upper,
            mainMat,
            imageAssets,
            maxAnisotropy,
            onAsyncTextureLoad,
          );
        }
        const shortSleeve = new THREE.Mesh(shortGeo, shortMat);
        shortSleeve.position.y = -0.14;
        shortSleeve.castShadow = true;
        shoulderGrp.add(shortSleeve);
      } else {
        const upGeo = new RoundedBoxGeometry(1.015, 1.01, 1.015, 3, 0.045);
        const lowGeo = new RoundedBoxGeometry(1.015, 0.8, 1.015, 3, 0.045);
        let upMat: THREE.Material | THREE.Material[] = mainMat.clone();
        let lowMat: THREE.Material | THREE.Material[] = mainMat.clone();

        if (useDetailedTorso) {
          enableRoundedBoxFaceGroups(upGeo);
          enableRoundedBoxFaceGroups(lowGeo);
          upMat = buildSleeveFaceMaterials(
            side,
            'upper',
            upper,
            mainMat,
            imageAssets,
            maxAnisotropy,
            onAsyncTextureLoad,
          );
          lowMat = buildSleeveFaceMaterials(
            side,
            'lower',
            upper,
            mainMat,
            imageAssets,
            maxAnisotropy,
            onAsyncTextureLoad,
          );
        }

        const upperSleeve = new THREE.Mesh(upGeo, upMat);
        upperSleeve.position.y = -0.25;
        upperSleeve.castShadow = true;

        const lowerSleeve = new THREE.Mesh(lowGeo, lowMat);
        lowerSleeve.position.y = -0.39;
        lowerSleeve.castShadow = true;

        shoulderGrp.add(upperSleeve);
        elbowGrp.add(lowerSleeve);

        if (!useDetailedTorso) {
          const cuff = new THREE.Mesh(
            new RoundedBoxGeometry(1.03, 0.095, 1.03, 2, 0.025),
            trimMat.clone(),
          );
          cuff.position.y = -0.77;
          elbowGrp.add(cuff);
        }
      }
    };

    addSleevePair('left', upperLeftShoulderGroup, upperLeftElbowGroup);
    addSleevePair('right', upperRightShoulderGroup, upperRightElbowGroup);

    const mountGraphicDecal = (
      url: string,
      zOffset: number,
      rotY: number,
    ) => {
      const baseSize = 1.44 * (upper.graphicScale || 0.72);
      const planeGeo = new THREE.PlaneGeometry(baseSize, baseSize);
      const decalMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        roughness: 0.72,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(planeGeo, decalMat);
      mesh.position.set(0, 1.14, zOffset);
      mesh.rotation.y = rotY;

      const loaded = loadImageDataUrlTexture(url, {
        maxAnisotropy,
        keyWhiteBackground: true,
        repeat: false,
        cropRect: upper.frontGraphicCropRect,
        onLoad: (aspect) => {
          if (aspect > 1) {
            mesh.scale.set(1, 1 / aspect, 1);
          } else if (aspect > 0) {
            mesh.scale.set(aspect, 1, 1);
          }
          onAsyncTextureLoad?.();
        },
      });
      decalMat.map = loaded.texture;
      decalMat.needsUpdate = true;
      upperTorsoGroup.add(mesh);
    };

    const frontZ = isOpenFront
      ? 0.522
      : upper.fit === 'standard'
        ? 0.545
        : 0.533;
    const backZ = upper.fit === 'standard' ? -0.545 : -0.533;
    if (frontUrl && (!useDetailedTorso || isOpenFront)) {
      mountGraphicDecal(frontUrl, frontZ, 0);
    }
    if (backUrl && !useDetailedTorso) {
      mountGraphicDecal(backUrl, backZ, Math.PI);
    }
  };

  const setLowerGarment = (
    lower: LowerGarmentState,
    imageAssets: Record<string, string>,
  ) => {
    const texUrl = lower.textureImageId
      ? imageAssets[lower.textureImageId]
      : undefined;
    const patchUrls = (lower.patches ?? []).map((p) =>
      p.imageId ? imageAssets[p.imageId] : undefined,
    );
    const sig = JSON.stringify({ lower, texUrl, patchUrls });
    if (sig === currentLowerSig) return;
    currentLowerSig = sig;

    clearGroup(lowerHipsGroup);
    clearGroup(lowerLeftHipGroup);
    clearGroup(lowerLeftKneeGroup);
    clearGroup(lowerRightHipGroup);
    clearGroup(lowerRightKneeGroup);

    if (lower.kind === 'none') return;

    const mainMat = makeGarmentMaterial(
      lower.color,
      lower.secondaryColor,
      lower.pattern,
      lower.textureImageId,
      imageAssets,
    );
    const bandColor =
      lower.waistbandColor ||
      lower.trimColor ||
      lower.secondaryColor ||
      new THREE.Color(lower.color).offsetHSL(0, 0, -0.09).getStyle();
    const bandMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bandColor),
      roughness: 0.72,
      metalness: 0.06,
    });

    const waistband = new THREE.Mesh(
      new RoundedBoxGeometry(2.04, 0.22, 1.04, 2, 0.04),
      bandMat,
    );
    waistband.position.y = -0.05;
    lowerHipsGroup.add(waistband);

    if (lower.kind === 'skirt') {
      const skirtGeo = new THREE.CylinderGeometry(1.03, 1.24, 0.94, 24);
      const skirtMesh = new THREE.Mesh(skirtGeo, mainMat);
      skirtMesh.position.y = -0.46;
      skirtMesh.scale.set(1.0, 1.0, 0.56);
      skirtMesh.castShadow = true;
      skirtMesh.receiveShadow = true;
      lowerHipsGroup.add(skirtMesh);
      return;
    }

    const w =
      lower.fit === 'slim' ? 0.99 : lower.fit === 'fitted' ? 1.015 : 1.04;
    const useDetailedLower = hasDetailedLowerGraphics(lower);

    if (lower.kind === 'shorts') {
      const lShortGeo = new RoundedBoxGeometry(w, 0.78, w, 3, 0.045);
      const rShortGeo = lShortGeo.clone();
      let lMat: THREE.Material | THREE.Material[] = mainMat;
      let rMat: THREE.Material | THREE.Material[] = mainMat.clone();
      if (useDetailedLower) {
        enableRoundedBoxFaceGroups(lShortGeo);
        enableRoundedBoxFaceGroups(rShortGeo);
        lMat = buildTrouserFaceMaterials(
          'left',
          'short',
          lower,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
        rMat = buildTrouserFaceMaterials(
          'right',
          'short',
          lower,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
      }
      const lShort = new THREE.Mesh(lShortGeo, lMat);
      lShort.position.y = -0.39;
      lShort.castShadow = true;
      const rShort = new THREE.Mesh(rShortGeo, rMat);
      rShort.position.y = -0.39;
      rShort.castShadow = true;
      lowerLeftHipGroup.add(lShort);
      lowerRightHipGroup.add(rShort);
    } else {
      const lUpperGeo = new RoundedBoxGeometry(w, 1.01, w, 3, 0.045);
      const rUpperGeo = lUpperGeo.clone();
      const lLowerGeo = new RoundedBoxGeometry(w, 0.88, w, 3, 0.045);
      const rLowerGeo = lLowerGeo.clone();

      let lUpMat: THREE.Material | THREE.Material[] = mainMat;
      let rUpMat: THREE.Material | THREE.Material[] = mainMat.clone();
      let lLowMat: THREE.Material | THREE.Material[] = mainMat.clone();
      let rLowMat: THREE.Material | THREE.Material[] = mainMat.clone();

      if (useDetailedLower) {
        enableRoundedBoxFaceGroups(lUpperGeo);
        enableRoundedBoxFaceGroups(rUpperGeo);
        enableRoundedBoxFaceGroups(lLowerGeo);
        enableRoundedBoxFaceGroups(rLowerGeo);
        lUpMat = buildTrouserFaceMaterials(
          'left',
          'upper',
          lower,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
        rUpMat = buildTrouserFaceMaterials(
          'right',
          'upper',
          lower,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
        lLowMat = buildTrouserFaceMaterials(
          'left',
          'lower',
          lower,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
        rLowMat = buildTrouserFaceMaterials(
          'right',
          'lower',
          lower,
          mainMat,
          imageAssets,
          maxAnisotropy,
          onAsyncTextureLoad,
        );
      }

      const lUp = new THREE.Mesh(lUpperGeo, lUpMat);
      lUp.position.y = -0.5;
      lUp.castShadow = true;
      const rUp = new THREE.Mesh(rUpperGeo, rUpMat);
      rUp.position.y = -0.5;
      rUp.castShadow = true;

      const lLow = new THREE.Mesh(lLowerGeo, lLowMat);
      lLow.position.y = -0.44;
      lLow.castShadow = true;
      const rLow = new THREE.Mesh(rLowerGeo, rLowMat);
      rLow.position.y = -0.44;
      rLow.castShadow = true;

      lowerLeftHipGroup.add(lUp);
      lowerRightHipGroup.add(rUp);
      lowerLeftKneeGroup.add(lLow);
      lowerRightKneeGroup.add(rLow);
    }
  };

  const setShoes = (shoes: ShoesState) => {
    const sig = JSON.stringify(shoes);
    if (sig === currentShoesSig) return;
    currentShoesSig = sig;

    clearGroup(shoesLeftGroup);
    clearGroup(shoesRightGroup);

    if (shoes.kind === 'none') return;

    const buildOneShoe = (target: THREE.Group) => {
      const upperMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(shoes.color),
        roughness: shoes.kind === 'loafers' ? 0.42 : 0.62,
        metalness: 0.06,
      });
      const soleMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(shoes.soleColor),
        roughness: 0.72,
        metalness: 0.02,
      });

      if (shoes.kind === 'boots') {
        const shaft = new THREE.Mesh(
          new RoundedBoxGeometry(1.03, 0.44, 1.12, 3, 0.045),
          upperMat,
        );
        shaft.position.set(0, -0.73, 0.06);
        shaft.castShadow = true;
        const sole = new THREE.Mesh(
          new RoundedBoxGeometry(1.06, 0.12, 1.18, 2, 0.03),
          soleMat,
        );
        sole.position.set(0, -0.94, 0.08);
        target.add(shaft, sole);
      } else if (shoes.kind === 'loafers') {
        const upper = new THREE.Mesh(
          new RoundedBoxGeometry(1.01, 0.2, 1.14, 3, 0.04),
          upperMat,
        );
        upper.position.set(0, -0.86, 0.07);
        upper.castShadow = true;
        const sole = new THREE.Mesh(
          new RoundedBoxGeometry(1.03, 0.07, 1.16, 2, 0.02),
          soleMat,
        );
        sole.position.set(0, -0.965, 0.075);
        target.add(upper, sole);
      } else {
        const upper = new THREE.Mesh(
          new RoundedBoxGeometry(1.02, 0.26, 1.16, 3, 0.045),
          upperMat,
        );
        upper.position.set(0, -0.82, 0.08);
        upper.castShadow = true;
        const sole = new THREE.Mesh(
          new RoundedBoxGeometry(1.04, 0.1, 1.18, 2, 0.025),
          soleMat,
        );
        sole.position.set(0, -0.95, 0.08);
        const accentMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(shoes.accentColor || shoes.soleColor),
          roughness: 0.55,
        });
        const toeCap = new THREE.Mesh(
          new RoundedBoxGeometry(0.92, 0.12, 0.26, 2, 0.03),
          accentMat,
        );
        toeCap.position.set(0, -0.87, 0.58);
        target.add(upper, sole, toeCap);
      }
    };

    buildOneShoe(shoesLeftGroup);
    buildOneShoe(shoesRightGroup);
  };

  let lastOpacity = 1;
  let activeImageAssets = initialImageAssets;
  let lastState: CharacterState = initialState;

  const applyState = (
    state: CharacterState,
    imageAssets: Record<string, string> = activeImageAssets,
  ) => {
    activeImageAssets = imageAssets;
    lastState = state;

    root.position.set(state.position[0], state.position[1], state.position[2]);
    root.rotation.y = THREE.MathUtils.degToRad(state.rotationYDeg);
    root.scale.setScalar(state.scale);

    // Proportions & Head shape
    if (state.headShape !== currentHeadShape) {
      currentHeadShape = state.headShape;
      const oldHeadGeo = headGeo;
      headGeo = createRobloxHeadGeometry(currentHeadShape);
      headMesh.geometry = headGeo;
      headMesh.material =
        currentHeadShape === 'blocky' ? blockyHeadMats : headFaceMat;
      oldHeadGeo.dispose();
      builtFace.bindHeadTarget(headFaceMat, currentHeadShape, state.colors.head);
    }

    const p = state.proportions;
    neckPivot.scale.set(p.headScale[0], p.headScale[1], p.headScale[2]);
    torsoBodyGroup.scale.set(p.torsoScale[0], p.torsoScale[1], p.torsoScale[2]);
    neckPivot.position.y = 2.01 * p.torsoScale[1];
    leftArm.shoulderPivot.position.set(
      1.02 * p.torsoScale[0] + 0.5 * p.armScale[0],
      1.75 * p.torsoScale[1],
      0,
    );
    rightArm.shoulderPivot.position.set(
      -(1.02 * p.torsoScale[0] + 0.5 * p.armScale[0]),
      1.75 * p.torsoScale[1],
      0,
    );
    leftArm.shoulderPivot.scale.set(p.armScale[0], p.armScale[1], p.armScale[2]);
    rightArm.shoulderPivot.scale.set(p.armScale[0], p.armScale[1], p.armScale[2]);
    leftArm.handMesh.scale.setScalar(p.handScale);
    rightArm.handMesh.scale.setScalar(p.handScale);

    leftLeg.hipPivot.scale.set(p.legScale[0], p.legScale[1], p.legScale[2]);
    rightLeg.hipPivot.scale.set(p.legScale[0], p.legScale[1], p.legScale[2]);
    hips.position.y = 2.0 * p.legScale[1];
    leftLeg.footMesh.scale.set(p.footScale, 1, p.footScale);
    rightLeg.footMesh.scale.set(p.footScale, 1, p.footScale);

    // Individual body colors (head skin color is painted cleanly into the face atlas texture)
    headSkinMat.color.set(state.colors.head);
    torsoMat.color.set(state.colors.torso);
    leftArmMat.color.set(state.colors.leftArm);
    rightArmMat.color.set(state.colors.rightArm);
    leftHandMat.color.set(state.colors.leftHand);
    rightHandMat.color.set(state.colors.rightHand);
    leftLegMat.color.set(state.colors.leftLeg);
    rightLegMat.color.set(state.colors.rightLeg);
    leftFootMat.color.set(state.colors.leftFoot);
    rightFootMat.color.set(state.colors.rightFoot);

    builtFace.applyFace(state.face, imageAssets, state.colors.head);
    setAccessory(state.accessory);
    setHair(state.hair);
    setUpperGarment(state.upperGarment, imageAssets);
    setLowerGarment(state.lowerGarment, imageAssets);
    setShoes(state.shoes);
    builtCape.applyCape(state.cape);

    lastOpacity = state.opacity;
    applyOpacityToGroup(root, lastOpacity);
    shadowMat.opacity = lastOpacity;
  };

  const updatePose = (pose: RigPose) => {
    const legScaleY = lastState.proportions.legScale[1] || 1;
    hips.position.y = 2.0 * legScaleY + pose.rootY;
    contactShadow.position.y = 0.015 - pose.rootY;
    const shadowScale = Math.max(0.5, 1 - pose.rootY * 0.25);
    contactShadow.scale.setScalar(shadowScale);

    torsoPivot.position.y = pose.torsoPosY;
    torsoPivot.rotation.set(pose.torsoRot.x, pose.torsoRot.y, pose.torsoRot.z);

    neckPivot.rotation.set(pose.headRot.x, pose.headRot.y, pose.headRot.z);

    leftArm.shoulderPivot.rotation.set(
      pose.leftShoulderRot.x,
      pose.leftShoulderRot.y,
      pose.leftShoulderRot.z,
    );
    leftArm.elbowPivot.rotation.set(
      pose.leftElbowRot.x,
      pose.leftElbowRot.y,
      pose.leftElbowRot.z,
    );

    rightArm.shoulderPivot.rotation.set(
      pose.rightShoulderRot.x,
      pose.rightShoulderRot.y,
      pose.rightShoulderRot.z,
    );
    rightArm.elbowPivot.rotation.set(
      pose.rightElbowRot.x,
      pose.rightElbowRot.y,
      pose.rightElbowRot.z,
    );

    leftLeg.hipPivot.rotation.set(
      pose.leftHipRot.x,
      pose.leftHipRot.y,
      pose.leftHipRot.z,
    );
    leftLeg.kneePivot.rotation.set(
      pose.leftKneeRot.x,
      pose.leftKneeRot.y,
      pose.leftKneeRot.z,
    );

    rightLeg.hipPivot.rotation.set(
      pose.rightHipRot.x,
      pose.rightHipRot.y,
      pose.rightHipRot.z,
    );
    rightLeg.kneePivot.rotation.set(
      pose.rightKneeRot.x,
      pose.rightKneeRot.y,
      pose.rightKneeRot.z,
    );
  };

  const updateDynamicEffects = (
    delta: number,
    elapsed: number,
    velX: number,
    velY: number,
    velZ: number,
    yawRad: number,
    windDirDeg: number,
    windIntensity: number,
  ) => {
    builtFace.update(elapsed, lastOpacity);
    builtCape.update(
      delta,
      elapsed,
      velX,
      velY,
      velZ,
      yawRad,
      windDirDeg,
      windIntensity,
      lastOpacity,
    );
    // Subtle hair secondary sway when wind or high-speed movement is active
    if (builtHair) {
      const speed = Math.hypot(velX, velZ);
      const swayAmt = Math.min(0.14, speed * 0.008 + windIntensity * 0.045);
      builtHair.group.rotation.x = swayAmt * 0.6 + Math.sin(elapsed * 4.5) * swayAmt * 0.4;
      builtHair.group.rotation.z = Math.cos(elapsed * 3.7) * swayAmt * 0.35;
    }
  };

  applyState(initialState, initialImageAssets);

  const dispose = () => {
    setAccessory('none');
    if (builtHair) {
      builtHair.group.parent?.remove(builtHair.group);
      builtHair.dispose();
      builtHair = null;
    }
    builtFace.dispose();
    builtCape.dispose();
    headGeo.dispose();
    clearGroup(upperTorsoGroup);
    clearGroup(upperLeftShoulderGroup);
    clearGroup(upperLeftElbowGroup);
    clearGroup(upperRightShoulderGroup);
    clearGroup(upperRightElbowGroup);
    clearGroup(lowerHipsGroup);
    clearGroup(lowerLeftHipGroup);
    clearGroup(lowerLeftKneeGroup);
    clearGroup(lowerRightHipGroup);
    clearGroup(lowerRightKneeGroup);
    clearGroup(shoesLeftGroup);
    clearGroup(shoesRightGroup);

    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    hips,
    torsoPivot,
    neckPivot,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    leftHipPivot: leftLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightHipPivot: rightLeg.hipPivot,
    rightKneePivot: rightLeg.kneePivot,
    updatePose,
    updateDynamicEffects,
    applyState,
    dispose,
  };
}
