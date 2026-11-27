import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AbilityKind, CharacterAuraState } from './sceneSchema';

interface AfterimageGhost {
  mesh: THREE.Group;
  age: number;
  maxAge: number;
  materials: THREE.MeshBasicMaterial[];
}

interface BlastProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  mat: THREE.MeshBasicMaterial;
}

export class SceneVfxSystem {
  private root = new THREE.Group();
  private ghosts: AfterimageGhost[] = [];
  private blasts: BlastProjectile[] = [];
  private characterAuras = new Map<
    string,
    {
      group: THREE.Group;
      shieldMesh: THREE.Mesh;
      ringMesh: THREE.Mesh;
      orbs: THREE.Mesh[];
      shieldMat: THREE.MeshStandardMaterial;
      ringMat: THREE.MeshBasicMaterial;
      orbMat: THREE.MeshBasicMaterial;
    }
  >();

  private ghostTorsoGeo = new RoundedBoxGeometry(2.0, 2.0, 1.0, 2, 0.05);
  private ghostHeadGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.15, 16);
  private ghostLimbGeo = new RoundedBoxGeometry(0.94, 1.95, 0.94, 2, 0.05);
  private orbGeo = new THREE.SphereGeometry(0.16, 10, 8);
  private blastGeo = new THREE.SphereGeometry(0.55, 16, 12);
  private shieldGeo = new THREE.IcosahedronGeometry(3.2, 1);
  private ringGeo = new THREE.RingGeometry(1.5, 2.2, 32);

  constructor(scene: THREE.Scene) {
    this.root.name = 'SceneVfxRoot';
    scene.add(this.root);
  }

  public spawnAfterimage(
    pos: [number, number, number],
    rotYDeg: number,
    colorHex: string,
  ) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = THREE.MathUtils.degToRad(rotYDeg);

    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    const torso = new THREE.Mesh(this.ghostTorsoGeo, mat);
    torso.position.y = 3.0;
    const head = new THREE.Mesh(this.ghostHeadGeo, mat);
    head.position.y = 4.6;
    const armL = new THREE.Mesh(this.ghostLimbGeo, mat);
    armL.position.set(1.5, 3.0, 0);
    const armR = new THREE.Mesh(this.ghostLimbGeo, mat);
    armR.position.set(-1.5, 3.0, 0);
    const legL = new THREE.Mesh(this.ghostLimbGeo, mat);
    legL.position.set(0.52, 1.0, 0);
    const legR = new THREE.Mesh(this.ghostLimbGeo, mat);
    legR.position.set(-0.52, 1.0, 0);

    g.add(torso, head, armL, armR, legL, legR);
    this.root.add(g);
    this.ghosts.push({ mesh: g, age: 0, maxAge: 0.55, materials: [mat] });
  }

  public spawnEnergyBlast(
    origin: [number, number, number],
    yawDeg: number,
    colorHex: string,
  ) {
    const yawRad = THREE.MathUtils.degToRad(yawDeg);
    const dir = new THREE.Vector3(Math.sin(yawRad), 0, Math.cos(yawRad));
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.blastGeo, mat);
    mesh.position.set(
      origin[0] + dir.x * 1.4,
      origin[1] + 3.0,
      origin[2] + dir.z * 1.4,
    );
    this.root.add(mesh);
    this.blasts.push({
      mesh,
      vel: dir.multiplyScalar(28),
      age: 0,
      maxAge: 1.4,
      mat,
    });
  }

  public syncCharacterAura(
    charId: string,
    pos: [number, number, number],
    aura: CharacterAuraState,
    activeAbility: AbilityKind | undefined,
    abilityColor: string | undefined,
    elapsed: number,
  ) {
    const effectiveEnabled =
      aura.enabled ||
      activeAbility === 'energy_charge' ||
      activeAbility === 'shield' ||
      activeAbility === 'levitate' ||
      activeAbility === 'super_jump';

    let entry = this.characterAuras.get(charId);
    if (!effectiveEnabled) {
      if (entry) entry.group.visible = false;
      return;
    }

    if (!entry) {
      const group = new THREE.Group();
      const shieldMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.24,
        roughness: 0.15,
        metalness: 0.1,
        wireframe: false,
        depthWrite: false,
      });
      const shieldMesh = new THREE.Mesh(this.shieldGeo, shieldMat);
      shieldMesh.position.y = 2.7;

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(this.ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.06;

      const orbMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
      });
      const orbs: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const orb = new THREE.Mesh(this.orbGeo, orbMat);
        group.add(orb);
        orbs.push(orb);
      }

      group.add(shieldMesh, ringMesh);
      this.root.add(group);
      entry = {
        group,
        shieldMesh,
        ringMesh,
        orbs,
        shieldMat,
        ringMat,
        orbMat,
      };
      this.characterAuras.set(charId, entry);
    }

    const col = abilityColor || aura.color || '#38bdf8';
    const isShield = activeAbility === 'shield' || aura.kind === 'shield';

    entry.group.visible = true;
    entry.group.position.set(pos[0], pos[1], pos[2]);

    entry.shieldMesh.visible = isShield;
    entry.shieldMat.color.set(col);
    entry.shieldMat.emissive.set(col);
    entry.shieldMat.opacity = 0.22 + Math.sin(elapsed * 4) * 0.04;

    entry.ringMat.color.set(col);
    const ringPulse = 1 + Math.sin(elapsed * 6) * 0.12;
    entry.ringMesh.scale.setScalar(ringPulse);

    entry.orbMat.color.set(col);
    entry.orbs.forEach((orb, idx) => {
      const a = elapsed * 4.2 + (idx / entry!.orbs.length) * Math.PI * 2;
      const r = 1.65 + Math.sin(elapsed * 3 + idx) * 0.25;
      const y = ((elapsed * 2.2 + idx * 0.65) % 4.6) + 0.4;
      orb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const s = 0.7 + Math.sin(elapsed * 7 + idx) * 0.35;
      orb.scale.setScalar(s);
    });
  }

  public update(delta: number) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.age += delta;
      if (g.age >= g.maxAge) {
        this.root.remove(g.mesh);
        g.materials.forEach((m) => m.dispose());
        this.ghosts.splice(i, 1);
      } else {
        const alpha = 0.45 * (1 - g.age / g.maxAge);
        g.materials.forEach((m) => {
          m.opacity = alpha;
        });
      }
    }

    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.age += delta;
      b.mesh.position.addScaledVector(b.vel, delta);
      if (b.age >= b.maxAge) {
        this.root.remove(b.mesh);
        b.mat.dispose();
        this.blasts.splice(i, 1);
      } else {
        b.mat.opacity = Math.max(0, 1 - b.age / b.maxAge);
      }
    }
  }

  public dispose() {
    for (const g of this.ghosts) {
      this.root.remove(g.mesh);
      g.materials.forEach((m) => m.dispose());
    }
    for (const b of this.blasts) {
      this.root.remove(b.mesh);
      b.mat.dispose();
    }
    for (const entry of this.characterAuras.values()) {
      this.root.remove(entry.group);
      entry.shieldMat.dispose();
      entry.ringMat.dispose();
      entry.orbMat.dispose();
    }
    this.characterAuras.clear();
    this.ghostTorsoGeo.dispose();
    this.ghostHeadGeo.dispose();
    this.ghostLimbGeo.dispose();
    this.orbGeo.dispose();
    this.blastGeo.dispose();
    this.shieldGeo.dispose();
    this.ringGeo.dispose();
  }
}
