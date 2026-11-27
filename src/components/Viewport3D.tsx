import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildGrassField,
  buildPropMesh,
  type BuiltProp,
} from '../engine/propBuilders';
import {
  blendRigPose,
  computeRigPose,
  type RigPose,
} from '../engine/rigKinematics';
import {
  createRobloxCharacterRig,
  type RobloxCharacterRig,
} from '../engine/robloxCharacter';
import type {
  AnimationName,
  CameraShot,
  LightMood,
  SceneState,
} from '../engine/sceneSchema';
import { evaluateTimeline } from '../engine/timelinePlayer';
import { SceneVfxSystem } from '../engine/vfxSystem';

export interface ViewportCameraHandle {
  nudgeFreeMove: (forward: number, right: number, up: number) => void;
  nudgeFreeLook: (dYawDeg: number, dPitchDeg: number) => void;
  nudgeFreeZoom: (delta: number) => void;
  getCameraPose: () => {
    position: [number, number, number];
    target: [number, number, number];
    mode: 'target' | 'free';
  };
}

interface Viewport3DProps {
  sceneState: SceneState;
  imageAssets: Record<string, string>;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  onTimelineComplete?: () => void;
}

const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _camCurOff = new THREE.Vector3();
const _camDesOff = new THREE.Vector3();
const _camSphCur = new THREE.Spherical();
const _camSphDes = new THREE.Spherical();
const _freeForward = new THREE.Vector3();
const _freeRight = new THREE.Vector3();
const _freeUp = new THREE.Vector3(0, 1, 0);

function getCameraOffsetForShot(
  shot: CameraShot,
  charPos: [number, number, number],
  charRotDeg: number,
  orbitYawDeg?: number,
  orbitPitchDeg?: number,
  zoomFactor?: number,
  distance?: number,
  heightOffset?: number,
  frontTracking?: boolean,
): { camPos: THREE.Vector3; target: THREE.Vector3 } {
  const cx = charPos[0];
  const cy = charPos[1];
  const cz = charPos[2];
  const yawRad = THREE.MathUtils.degToRad(charRotDeg);
  const fwdX = Math.sin(yawRad);
  const fwdZ = Math.cos(yawRad);
  const rightX = Math.cos(yawRad);
  const rightZ = -Math.sin(yawRad);

  const offset = new THREE.Vector3(3.4, 3.3, 8.2);
  const target = new THREE.Vector3(cx, cy + 2.35, cz);
  let relativeY = false;

  if (frontTracking) {
    const frontDist =
      typeof distance === 'number' && Number.isFinite(distance) ? distance : 7.4;
    offset.set(fwdX * frontDist, 2.75, fwdZ * frontDist);
    target.set(cx, cy + 2.45, cz);
    relativeY = true;
  } else {
    switch (shot) {
      case 'extreme_wide':
        offset.set(0, 8.5, 24.0);
        target.set(cx, cy + 2.0, cz);
        break;
      case 'wide':
        offset.set(0, 5.2, 15.5);
        target.set(cx, cy + 2.2, cz);
        break;
      case 'medium':
        offset.set(2.0, 3.0, 5.8);
        target.set(cx, cy + 2.5, cz);
        break;
      case 'close_up':
        offset.set(fwdX * 3.0 + rightX * 0.45, 4.65, fwdZ * 3.0 + rightZ * 0.45);
        target.set(cx, cy + 4.45, cz);
        relativeY = true;
        break;
      case 'extreme_close_up':
        offset.set(fwdX * 1.9 + rightX * 0.15, 4.72, fwdZ * 1.9 + rightZ * 0.15);
        target.set(cx, cy + 4.66, cz);
        relativeY = true;
        break;
      case 'over_shoulder':
        offset.set(
          -fwdX * 3.2 + rightX * 1.45,
          4.6,
          -fwdZ * 3.2 + rightZ * 1.45,
        );
        target.set(cx + fwdX * 3.0, cy + 3.2, cz + fwdZ * 3.0);
        relativeY = true;
        break;
      case 'low_angle':
        offset.set(fwdX * 10.2 + rightX * 3.8, 1.45, fwdZ * 10.2 + rightZ * 3.8);
        target.set(cx, cy + 2.85, cz);
        relativeY = true;
        break;
      case 'high_angle':
        offset.set(2.8, 7.6, 6.4);
        target.set(cx, cy + 2.2, cz);
        break;
      case 'birds_eye':
      case 'top_down':
        offset.set(0.01, 18.0, 2.2);
        target.set(cx, cy + 1.0, cz);
        break;
      case 'first_person':
        offset.set(fwdX * 0.72, 4.75, fwdZ * 0.72);
        target.set(cx + fwdX * 8.0, cy + 4.5, cz + fwdZ * 8.0);
        relativeY = true;
        break;
      case 'third_person':
        offset.set(-fwdX * 6.5, 4.1, -fwdZ * 6.5);
        target.set(cx + fwdX * 2.0, cy + 3.1, cz + fwdZ * 2.0);
        relativeY = true;
        break;
      case 'default':
      default:
        offset.set(3.4, 3.3, 8.2);
        target.set(cx, cy + 2.35, cz);
        break;
    }
  }

  if (typeof orbitYawDeg === 'number' && Number.isFinite(orbitYawDeg)) {
    const angle = THREE.MathUtils.degToRad(orbitYawDeg);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const nx = offset.x * cos - offset.z * sin;
    const nz = offset.x * sin + offset.z * cos;
    offset.x = nx;
    offset.z = nz;
  }

  if (typeof orbitPitchDeg === 'number' && Number.isFinite(orbitPitchDeg)) {
    offset.y = Math.max(0.5, offset.y + orbitPitchDeg * 0.12);
  }

  if (
    typeof distance === 'number' &&
    Number.isFinite(distance) &&
    distance > 0 &&
    shot !== 'first_person'
  ) {
    const clampedDist = THREE.MathUtils.clamp(distance, 1.2, 45);
    const curHoriz = Math.hypot(offset.x, offset.z);
    if (curHoriz > 0.05) {
      const targetScale = clampedDist / curHoriz;
      offset.x *= targetScale;
      offset.z *= targetScale;
    } else {
      offset.z = clampedDist;
    }
  }

  if (
    typeof zoomFactor === 'number' &&
    Number.isFinite(zoomFactor) &&
    zoomFactor > 0
  ) {
    const zf = THREE.MathUtils.clamp(zoomFactor, 0.25, 3.0);
    if (relativeY) {
      const targetRelY = target.y - cy;
      offset.x *= zf;
      offset.z *= zf;
      offset.y = targetRelY + (offset.y - targetRelY) * zf;
      if (shot === 'close_up' || shot === 'extreme_close_up') {
        const horiz = Math.hypot(offset.x, offset.z);
        if (horiz > 0 && horiz < 1.95) {
          const push = 1.95 / horiz;
          offset.x *= push;
          offset.z *= push;
        }
      }
    } else {
      offset.multiplyScalar(zf);
    }
  }

  if (typeof heightOffset === 'number' && Number.isFinite(heightOffset)) {
    offset.y = Math.max(0.45, offset.y + heightOffset);
  }

  const camPos = relativeY
    ? new THREE.Vector3(cx + offset.x, Math.max(0.45, cy + offset.y), cz + offset.z)
    : new THREE.Vector3(cx + offset.x, Math.max(0.45, offset.y), cz + offset.z);

  return { camPos, target };
}

function getLightingValues(mood: LightMood): {
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  keyColor: number;
  keyInt: number;
  fillInt: number;
  shadows: boolean;
} {
  switch (mood) {
    case 'warm_day':
      return {
        hemiSky: 0xdbeafe,
        hemiGround: 0x8d8270,
        hemiInt: 1.05,
        keyColor: 0xfff5e4,
        keyInt: 1.35,
        fillInt: 0.4,
        shadows: true,
      };
    case 'sunset':
      return {
        hemiSky: 0xfdba74,
        hemiGround: 0x4b4453,
        hemiInt: 0.85,
        keyColor: 0xff9f68,
        keyInt: 1.45,
        fillInt: 0.35,
        shadows: true,
      };
    case 'night':
      return {
        hemiSky: 0x3b4d7a,
        hemiGround: 0x1a1e2a,
        hemiInt: 0.6,
        keyColor: 0x93c5fd,
        keyInt: 0.85,
        fillInt: 0.25,
        shadows: true,
      };
    case 'studio':
      return {
        hemiSky: 0xf8fafc,
        hemiGround: 0xb8bec7,
        hemiInt: 1.15,
        keyColor: 0xffffff,
        keyInt: 1.1,
        fillInt: 0.5,
        shadows: true,
      };
    case 'neutral':
    default:
      return {
        hemiSky: 0xf4f6f9,
        hemiGround: 0xc2c8d1,
        hemiInt: 1.12,
        keyColor: 0xffffff,
        keyInt: 0.72,
        fillInt: 0.45,
        shadows: false,
      };
  }
}

const Viewport3D = forwardRef<ViewportCameraHandle, Viewport3DProps>(
  function Viewport3D(
    { sceneState, imageAssets, onCanvasReady, onTimelineComplete },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const stateRef = useRef<SceneState>(sceneState);
    stateRef.current = sceneState;
    const imageAssetsRef = useRef<Record<string, string>>(imageAssets);
    imageAssetsRef.current = imageAssets;
    const onCanvasReadyRef = useRef(onCanvasReady);
    onCanvasReadyRef.current = onCanvasReady;
    const onTimelineCompleteRef = useRef(onTimelineComplete);
    onTimelineCompleteRef.current = onTimelineComplete;

    const syncSceneRef = useRef<((state: SceneState) => void) | null>(null);
    const cameraHandleImplRef = useRef<ViewportCameraHandle | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        nudgeFreeMove: (forward, right, up) => {
          cameraHandleImplRef.current?.nudgeFreeMove(forward, right, up);
        },
        nudgeFreeLook: (dYawDeg, dPitchDeg) => {
          cameraHandleImplRef.current?.nudgeFreeLook(dYawDeg, dPitchDeg);
        },
        nudgeFreeZoom: (delta) => {
          cameraHandleImplRef.current?.nudgeFreeZoom(delta);
        },
        getCameraPose: () =>
          cameraHandleImplRef.current?.getCameraPose() ?? {
            position: [0, 3.3, 9.2],
            target: [0, 2.25, 0],
            mode: 'target',
          },
      }),
      [],
    );

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        try {
          const probe = document.createElement('canvas');
          const gl = probe.getContext('webgl2') || probe.getContext('webgl');
          if (!gl) return true;
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param));
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return true;
        }
      })();

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
      );
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.setAttribute('data-testid', 'studio-canvas');
      container.appendChild(renderer.domElement);
      onCanvasReadyRef.current?.(renderer.domElement);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(stateRef.current.environment.skyColor);
      scene.fog = new THREE.FogExp2(
        stateRef.current.environment.skyColor,
        stateRef.current.environment.fogDensity,
      );

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(
        new RoomEnvironment(),
        0.04,
      ).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      const initialAspect = width / height;
      const computeResponsiveFov = (asp: number) =>
        asp < 0.85 ? THREE.MathUtils.clamp(42 / Math.pow(asp, 0.72), 42, 72) : 42;

      const camera = new THREE.PerspectiveCamera(
        computeResponsiveFov(initialAspect),
        initialAspect,
        0.1,
        450,
      );
      camera.position.set(3.4, 3.3, 9.2);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 2.25, 0);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      controls.minPolarAngle = 0.08;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      controls.minDistance = 1.1;
      controls.maxDistance = 85;
      controls.update();

      const hemiLight = new THREE.HemisphereLight(0xf4f6f9, 0xc2c8d1, 1.0);
      hemiLight.position.set(0, 40, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, 0.65);
      keyLight.position.set(8, 16, 10);
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 16;
      keyLight.shadow.camera.bottom = -16;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 50;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xeef2f8, 0.4);
      fillLight.position.set(-10, 8, -8);
      scene.add(fillLight);

      const groundGeo = new THREE.CircleGeometry(240, 64);
      const groundMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#8c929c'),
        roughness: 1.0,
        metalness: 0.0,
        envMapIntensity: 0,
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = 0;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);

      const gridHelper = new THREE.GridHelper(80, 80, 0x6b7280, 0x8a919c);
      gridHelper.position.y = 0.01;
      gridHelper.visible = false;
      scene.add(gridHelper);

      const vfxSystem = new SceneVfxSystem(scene);
      const charactersMap = new Map<string, RobloxCharacterRig>();
      const charBlendState = new Map<
        string,
        {
          lastAnim: AnimationName;
          prevPose: RigPose;
          blendAlpha: number;
          lastPos: [number, number, number];
          afterimageCooldown: number;
          firedStepIds: Set<string>;
        }
      >();
      const propsMap = new Map<string, BuiltProp>();
      let grassInstance: { mesh: THREE.InstancedMesh; dispose: () => void } | null = null;
      let currentGrassDensity = 0;
      let lastCameraNonce = stateRef.current.camera.nonce;
      let lastTimelineNonce = stateRef.current.timeline.nonce;
      let lastCameraModeType: 'target' | 'free' =
        stateRef.current.camera.mode === 'free' ? 'free' : 'target';
      let timelineStartElapsed = 0;
      let timelineFinishedNotified = false;
      let camTransitionActive = false;

      // Free Camera runtime state
      const freeCamPos = camera.position.clone();
      let freeYawRad = 0;
      let freePitchRad = -0.1;
      let freeTargetPos: THREE.Vector3 | null = null;
      let freeTargetYawRad: number | null = null;
      let freeTargetPitchRad: number | null = null;
      const heldKeys = new Set<string>();
      let isFreeDragging = false;
      let lastDragX = 0;
      let lastDragY = 0;
      let lastDomCamPosUpdate = 0;

      const syncFreeAnglesFromCamera = () => {
        freeCamPos.copy(camera.position);
        const dir = controls.target.clone().sub(camera.position);
        if (dir.lengthSq() < 1e-6) {
          dir.set(0, -0.1, -1);
        }
        dir.normalize();
        freeYawRad = Math.atan2(dir.x, dir.z);
        freePitchRad = THREE.MathUtils.clamp(
          Math.asin(THREE.MathUtils.clamp(dir.y, -0.98, 0.98)),
          -1.38,
          1.38,
        );
      };
      syncFreeAnglesFromCamera();

      const clampAndCollideFreeCam = (pos: THREE.Vector3) => {
        pos.y = THREE.MathUtils.clamp(pos.y, 0.45, 95);
        pos.x = THREE.MathUtils.clamp(pos.x, -140, 140);
        pos.z = THREE.MathUtils.clamp(pos.z, -140, 140);

        const s = stateRef.current;
        for (const ch of s.characters) {
          const rig = charactersMap.get(ch.id);
          const cx = rig ? rig.root.position.x : ch.position[0];
          const cy = rig ? rig.root.position.y : ch.position[1];
          const cz = rig ? rig.root.position.z : ch.position[2];
          const minY = cy - 0.2;
          const maxY = cy + 5.5 * (ch.scale || 1);
          if (pos.y >= minY && pos.y <= maxY) {
            const dx = pos.x - cx;
            const dz = pos.z - cz;
            const dist = Math.hypot(dx, dz);
            const minR = 1.45 * (ch.scale || 1);
            if (dist < minR) {
              if (dist > 1e-4) {
                const push = minR / dist;
                pos.x = cx + dx * push;
                pos.z = cz + dz * push;
              } else {
                pos.z = cz + minR;
              }
            }
          }
        }

        for (const prop of s.props) {
          const px = prop.position[0];
          const py = prop.position[1] + 1.2 * (prop.scale || 1);
          const pz = prop.position[2];
          const minR = 1.55 * (prop.scale || 1);
          const dx = pos.x - px;
          const dy = pos.y - py;
          const dz = pos.z - pz;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < minR && dist > 1e-4) {
            const push = minR / dist;
            pos.x = px + dx * push;
            pos.y = Math.max(0.45, py + dy * push);
            pos.z = pz + dz * push;
          }
        }
      };

      const applyFreeCameraToThree = () => {
        const cosP = Math.cos(freePitchRad);
        _freeForward.set(
          Math.sin(freeYawRad) * cosP,
          Math.sin(freePitchRad),
          Math.cos(freeYawRad) * cosP,
        );
        camera.position.copy(freeCamPos);
        controls.target.copy(freeCamPos).addScaledVector(_freeForward, 4.0);
        camera.lookAt(controls.target);
      };

      const publishCameraDomTelemetry = (force = false) => {
        const now = performance.now();
        if (!force && now - lastDomCamPosUpdate < 140) return;
        lastDomCamPosUpdate = now;
        container.setAttribute(
          'data-camera-pos',
          `${camera.position.x.toFixed(2)},${camera.position.y.toFixed(2)},${camera.position.z.toFixed(2)}`,
        );
      };

      const startTimeMs = performance.now();
      let lastTickMs = startTimeMs;
      const sampleTime = () => {
        const now = performance.now();
        const delta = Math.min(0.1, (now - lastTickMs) / 1000);
        lastTickMs = now;
        const elapsed = (now - startTimeMs) / 1000;
        return { delta, elapsed };
      };
      let frameId = 0;
      let loopActive = false;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

      const isFreeMode = () => stateRef.current.camera.mode === 'free';

      const hasActiveFreeKeys = (): boolean => {
        if (!isFreeMode()) return false;
        return heldKeys.size > 0 || freeTargetPos !== null;
      };

      const hasContinuousVisualEffects = (): boolean => {
        const s = stateRef.current;
        if (s.timeline.active && s.timeline.steps.length > 0) return true;
        if (s.environment.windIntensity > 0.02) return true;
        if (
          s.camera.mode !== 'free' &&
          s.camera.movementMode !== 'static' &&
          s.camera.movementMode !== undefined
        ) {
          return true;
        }
        if (s.camera.mode !== 'free' && s.camera.tracking) return true;
        return s.characters.some(
          (c) =>
            c.animation !== 'idle' ||
            c.aura.enabled ||
            c.cape.enabled ||
            Boolean(c.face.leftEye.glowPulseToColor) ||
            Boolean(c.face.rightEye.glowPulseToColor),
        );
      };

      const needsContinuousLoop = (): boolean =>
        hasContinuousVisualEffects() || camTransitionActive || hasActiveFreeKeys();

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function stepScene(delta: number, elapsed: number) {
        const s = stateRef.current;
        const tl = s.timeline;
        const timeScale = s.environment.timeScale || 1;

        let tlFrame: ReturnType<typeof evaluateTimeline> | null = null;
        if (tl.active && tl.steps.length > 0) {
          const tlElapsed = Math.max(0, (elapsed - timelineStartElapsed) * timeScale);
          tlFrame = evaluateTimeline(tl, tlElapsed, s.characters);
          if (tlFrame.finished && !timelineFinishedNotified) {
            timelineFinishedNotified = true;
            onTimelineCompleteRef.current?.();
          }
        }

        const activeTimeScale = tlFrame?.timeScale ?? timeScale;
        const animElapsed = elapsed * activeTimeScale;
        const animDelta = Math.max(0.001, delta * activeTimeScale);

        // Update articulated character rigs with smooth pose blending & secondary physics
        for (const charState of s.characters) {
          const rig = charactersMap.get(charState.id);
          if (!rig) continue;

          let blend = charBlendState.get(charState.id);
          if (!blend) {
            blend = {
              lastAnim: charState.animation,
              prevPose: computeRigPose(
                charState.animation,
                animElapsed,
                charState.animationSpeed,
              ),
              blendAlpha: 1,
              lastPos: [...charState.position] as [number, number, number],
              afterimageCooldown: 0,
              firedStepIds: new Set(),
            };
            charBlendState.set(charState.id, blend);
          }

          const override = tlFrame?.characters[charState.id];
          const effAnim = override?.animation ?? charState.animation;
          const effSpeed = override?.animationSpeed ?? charState.animationSpeed;
          const effPos = override?.position ?? charState.position;
          const effRotDeg = override?.rotationYDeg ?? charState.rotationYDeg;

          if (override) {
            rig.root.position.set(effPos[0], effPos[1], effPos[2]);
            rig.root.rotation.y = THREE.MathUtils.degToRad(effRotDeg);
          }

          const targetPose = computeRigPose(effAnim, animElapsed, effSpeed);
          if (effAnim !== blend.lastAnim) {
            blend.prevPose = computeRigPose(blend.lastAnim, animElapsed, effSpeed);
            blend.lastAnim = effAnim;
            blend.blendAlpha = 0;
          }
          blend.blendAlpha = Math.min(1, blend.blendAlpha + animDelta * 7.5);
          const finalPose =
            blend.blendAlpha < 0.999
              ? blendRigPose(blend.prevPose, targetPose, blend.blendAlpha)
              : targetPose;
          rig.updatePose(finalPose);

          const vx = (effPos[0] - blend.lastPos[0]) / animDelta;
          const vy = (effPos[1] - blend.lastPos[1]) / animDelta;
          const vz = (effPos[2] - blend.lastPos[2]) / animDelta;
          blend.lastPos = [effPos[0], effPos[1], effPos[2]];

          rig.updateDynamicEffects(
            animDelta,
            animElapsed,
            vx,
            vy,
            vz,
            THREE.MathUtils.degToRad(effRotDeg),
            s.environment.windDirectionDeg,
            s.environment.windIntensity,
          );

          const ability = override?.activeAbility;
          const abColor = override?.abilityColor || charState.aura.color || '#38bdf8';
          blend.afterimageCooldown -= animDelta;
          if (
            (ability === 'flash_step' ||
              ability === 'teleport' ||
              effAnim === 'dash') &&
            blend.afterimageCooldown <= 0
          ) {
            vfxSystem.spawnAfterimage(effPos, effRotDeg, abColor);
            blend.afterimageCooldown = 0.08;
          }
          if (
            ability === 'energy_blast' &&
            override?.stepId &&
            !blend.firedStepIds.has(override.stepId)
          ) {
            blend.firedStepIds.add(override.stepId);
            vfxSystem.spawnEnergyBlast(effPos, effRotDeg, abColor);
          }

          vfxSystem.syncCharacterAura(
            charState.id,
            effPos,
            charState.aura,
            ability,
            abColor,
            animElapsed,
          );
        }

        vfxSystem.update(animDelta);

        const camCfg = s.camera;
        const targetChar =
          s.characters.find((c) => c.id === camCfg.targetId) ?? s.characters[0];
        const charPos =
          (targetChar && tlFrame?.characters[targetChar.id]?.position) ||
          targetChar?.position ||
          [0, 0, 0];
        const charRot =
          (targetChar && tlFrame?.characters[targetChar.id]?.rotationYDeg) ??
          targetChar?.rotationYDeg ??
          0;

        if (tlFrame?.camera && camCfg.mode !== 'free') {
          const tc = tlFrame.camera;
          const { camPos, target } = getCameraOffsetForShot(
            tc.shot || camCfg.shot,
            charPos,
            charRot,
            tc.orbitDeg ? tc.orbitDeg * tc.progress : undefined,
            undefined,
            tc.zoomFactor,
            tc.distance ?? camCfg.distance,
            tc.heightOffset ?? camCfg.heightOffset,
            tc.frontTracking ?? camCfg.frontTracking,
          );
          if (tc.panDelta) {
            camPos.x += tc.panDelta[0] * tc.progress;
            camPos.y = Math.max(0.5, camPos.y + tc.panDelta[1] * tc.progress);
            target.x += tc.panDelta[0] * tc.progress;
            target.y = Math.max(0.5, target.y + tc.panDelta[1] * tc.progress);
          }
          if (tc.dollyOffset) {
            if (tc.frontTracking) {
              const yawR = THREE.MathUtils.degToRad(charRot);
              const fwdX = Math.sin(yawR);
              const fwdZ = Math.cos(yawR);
              const pullBack = Math.abs(tc.dollyOffset[2]);
              camPos.x += fwdX * pullBack * tc.progress;
              camPos.y = Math.max(0.45, camPos.y + tc.dollyOffset[1] * tc.progress);
              camPos.z += fwdZ * pullBack * tc.progress;
            } else {
              camPos.x += tc.dollyOffset[0] * tc.progress;
              camPos.y = Math.max(0.45, camPos.y + tc.dollyOffset[1] * tc.progress);
              camPos.z += tc.dollyOffset[2] * tc.progress;
            }
          }
          if (tc.movementMode === 'handheld' || (tc.handheldIntensity ?? 0) > 0) {
            const amp = tc.handheldIntensity ?? 0.14;
            camPos.x += Math.sin(elapsed * 4.3) * amp;
            camPos.y += Math.cos(elapsed * 5.7) * amp * 0.7;
            target.x += Math.sin(elapsed * 3.1) * amp * 0.4;
          }
          const dampT = Math.min(1, 1 - Math.exp(-6.5 * Math.min(delta, 0.1)));
          camera.position.lerp(camPos, dampT);
          controls.target.lerp(target, dampT);
          controls.update();
        } else if (camCfg.mode === 'free') {
          controls.enabled = false;
          const moveSpeed = 10.5 * Math.min(delta, 0.08);
          const cosP = Math.cos(freePitchRad);
          _freeForward.set(
            Math.sin(freeYawRad) * cosP,
            Math.sin(freePitchRad),
            Math.cos(freeYawRad) * cosP,
          ).normalize();
          _freeRight.crossVectors(_freeForward, _freeUp).normalize();

          let fwdInput = 0;
          let rightInput = 0;
          let upInput = 0;
          if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) fwdInput += 1;
          if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) fwdInput -= 1;
          if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) rightInput += 1;
          if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) rightInput -= 1;
          if (heldKeys.has('Space') || heldKeys.has('KeyE')) upInput += 1;
          if (
            heldKeys.has('ShiftLeft') ||
            heldKeys.has('ShiftRight') ||
            heldKeys.has('KeyQ')
          ) {
            upInput -= 1;
          }

          if (fwdInput !== 0 || rightInput !== 0 || upInput !== 0) {
            freeTargetPos = null;
            freeTargetYawRad = null;
            freeTargetPitchRad = null;
            freeCamPos.addScaledVector(_freeForward, fwdInput * moveSpeed);
            freeCamPos.addScaledVector(_freeRight, rightInput * moveSpeed);
            freeCamPos.y += upInput * moveSpeed;
            clampAndCollideFreeCam(freeCamPos);
          } else if (freeTargetPos) {
            const t = Math.min(1, 1 - Math.exp(-7.0 * Math.min(delta, 0.1)));
            freeCamPos.lerp(freeTargetPos, t);
            clampAndCollideFreeCam(freeCamPos);
            if (freeTargetYawRad !== null) {
              let dy = freeTargetYawRad - freeYawRad;
              while (dy > Math.PI) dy -= Math.PI * 2;
              while (dy < -Math.PI) dy += Math.PI * 2;
              freeYawRad += dy * t;
            }
            if (freeTargetPitchRad !== null) {
              freePitchRad = THREE.MathUtils.lerp(
                freePitchRad,
                freeTargetPitchRad,
                t,
              );
            }
            if (freeCamPos.distanceTo(freeTargetPos) < 0.04) {
              freeCamPos.copy(freeTargetPos);
              freeTargetPos = null;
              freeTargetYawRad = null;
              freeTargetPitchRad = null;
            }
          }

          applyFreeCameraToThree();
        } else {
          controls.enabled = true;
          if (
            (camCfg.movementMode === 'follow' ||
              camCfg.tracking ||
              camCfg.frontTracking) &&
            targetChar
          ) {
            camTransitionActive = false;
            const { camPos, target } = getCameraOffsetForShot(
              camCfg.shot,
              charPos,
              charRot,
              camCfg.orbitYawDeg,
              camCfg.orbitPitchDeg,
              camCfg.zoomFactor,
              camCfg.distance,
              camCfg.heightOffset,
              camCfg.frontTracking,
            );
            const followDamp = 1 - Math.exp(-10.0 * Math.min(delta, 0.1));
            camera.position.lerp(camPos, followDamp);
            controls.target.lerp(target, followDamp);
          } else if (camTransitionActive) {
            const dampLambda = 6.5;
            const t = Math.min(
              1,
              1 - Math.exp(-dampLambda * Math.min(delta, 0.1)),
            );
            _camCurOff.copy(camera.position).sub(controls.target);
            _camDesOff.copy(_desiredCamPos).sub(_desiredTarget);
            if (_camCurOff.lengthSq() > 1e-6 && _camDesOff.lengthSq() > 1e-6) {
              _camSphCur.setFromVector3(_camCurOff);
              _camSphDes.setFromVector3(_camDesOff);
              let dTheta = _camSphDes.theta - _camSphCur.theta;
              while (dTheta > Math.PI) dTheta -= Math.PI * 2;
              while (dTheta < -Math.PI) dTheta += Math.PI * 2;
              if (Math.abs(Math.abs(dTheta) - Math.PI) < 0.01) dTheta = Math.PI;
              _camSphCur.theta += dTheta * t;
              _camSphCur.phi = THREE.MathUtils.lerp(
                _camSphCur.phi,
                _camSphDes.phi,
                t,
              );
              _camSphCur.radius = THREE.MathUtils.lerp(
                _camSphCur.radius,
                _camSphDes.radius,
                t,
              );
              _camCurOff.setFromSpherical(_camSphCur);
              controls.target.lerp(_desiredTarget, t);
              camera.position.copy(controls.target).add(_camCurOff);
            } else {
              camera.position.lerp(_desiredCamPos, t);
              controls.target.lerp(_desiredTarget, t);
            }
            if (
              camera.position.distanceTo(_desiredCamPos) < 0.03 &&
              controls.target.distanceTo(_desiredTarget) < 0.03
            ) {
              camera.position.copy(_desiredCamPos);
              controls.target.copy(_desiredTarget);
              camTransitionActive = false;
            }
          } else {
            if (camCfg.movementMode === 'orbit') {
              const speedRad = THREE.MathUtils.degToRad(
                camCfg.orbitSpeedDeg ?? 26,
              );
              const relX = camera.position.x - controls.target.x;
              const relZ = camera.position.z - controls.target.z;
              const cos = Math.cos(speedRad * delta);
              const sin = Math.sin(speedRad * delta);
              camera.position.x = controls.target.x + relX * cos - relZ * sin;
              camera.position.z = controls.target.z + relX * sin + relZ * cos;
            } else if (camCfg.movementMode === 'pan' && camCfg.panDelta) {
              camera.position.x += camCfg.panDelta[0] * delta * 0.6;
              controls.target.x += camCfg.panDelta[0] * delta * 0.6;
            } else if (camCfg.movementMode === 'handheld') {
              const amp = camCfg.handheldIntensity ?? 0.08;
              camera.position.x += Math.sin(elapsed * 4.5) * amp * delta * 3.5;
              camera.position.y += Math.cos(elapsed * 5.8) * amp * delta * 2.5;
            }
          }

          controls.update();
        }

        publishCameraDomTelemetry();
      }

      function tick() {
        if (disposed) return;
        if (!needsContinuousLoop()) {
          loopActive = false;
          publishCameraDomTelemetry(true);
          return;
        }
        const { delta, elapsed } = sampleTime();
        stepScene(delta, elapsed);
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      function ensureLoopRunning() {
        if (disposed) return;
        if (!loopActive && needsContinuousLoop()) {
          loopActive = true;
          lastTickMs = performance.now();
          tick();
        }
      }

      function requestRender() {
        if (disposed || loopActive) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const { delta, elapsed } = sampleTime();
          stepScene(delta, elapsed);
          renderer.render(scene, camera);
          publishCameraDomTelemetry(true);
          const done = () => {
            renderBusy = false;
            if (renderDirty && !disposed) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      cameraHandleImplRef.current = {
        nudgeFreeMove: (forward, right, up) => {
          if (stateRef.current.camera.mode !== 'free') return;
          freeTargetPos = null;
          const cosP = Math.cos(freePitchRad);
          _freeForward.set(
            Math.sin(freeYawRad) * cosP,
            Math.sin(freePitchRad),
            Math.cos(freeYawRad) * cosP,
          ).normalize();
          _freeRight.crossVectors(_freeForward, _freeUp).normalize();
          freeCamPos.addScaledVector(_freeForward, forward);
          freeCamPos.addScaledVector(_freeRight, right);
          freeCamPos.y += up;
          clampAndCollideFreeCam(freeCamPos);
          applyFreeCameraToThree();
          publishCameraDomTelemetry(true);
          requestRender();
        },
        nudgeFreeLook: (dYawDeg, dPitchDeg) => {
          if (stateRef.current.camera.mode !== 'free') return;
          freeYawRad += THREE.MathUtils.degToRad(dYawDeg);
          freePitchRad = THREE.MathUtils.clamp(
            freePitchRad + THREE.MathUtils.degToRad(dPitchDeg),
            -1.38,
            1.38,
          );
          applyFreeCameraToThree();
          requestRender();
        },
        nudgeFreeZoom: (delta) => {
          if (stateRef.current.camera.mode !== 'free') return;
          const cosP = Math.cos(freePitchRad);
          _freeForward.set(
            Math.sin(freeYawRad) * cosP,
            Math.sin(freePitchRad),
            Math.cos(freeYawRad) * cosP,
          ).normalize();
          freeCamPos.addScaledVector(_freeForward, delta);
          clampAndCollideFreeCam(freeCamPos);
          applyFreeCameraToThree();
          publishCameraDomTelemetry(true);
          requestRender();
        },
        getCameraPose: () => ({
          position: [
            Number(camera.position.x.toFixed(3)),
            Number(camera.position.y.toFixed(3)),
            Number(camera.position.z.toFixed(3)),
          ],
          target: [
            Number(controls.target.x.toFixed(3)),
            Number(controls.target.y.toFixed(3)),
            Number(controls.target.z.toFixed(3)),
          ],
          mode: stateRef.current.camera.mode === 'free' ? 'free' : 'target',
        }),
      };

      const isTypingElement = (el: Element | null) => {
        if (!el) return false;
        const tag = el.tagName;
        return (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          (el as HTMLElement).isContentEditable
        );
      };

      const FREE_KEYS = new Set([
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyE',
        'KeyQ',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'ShiftLeft',
        'ShiftRight',
      ]);

      const onWindowKeyDown = (e: KeyboardEvent) => {
        if (!isFreeMode()) return;
        if (isTypingElement(document.activeElement)) return;
        if (FREE_KEYS.has(e.code)) {
          if (e.code === 'Space' || e.code.startsWith('Arrow')) {
            e.preventDefault();
          }
          heldKeys.add(e.code);
          ensureLoopRunning();
        }
      };

      const onWindowKeyUp = (e: KeyboardEvent) => {
        if (heldKeys.has(e.code)) {
          heldKeys.delete(e.code);
        }
      };

      const onWindowBlur = () => {
        heldKeys.clear();
        isFreeDragging = false;
      };

      const onFreePointerDown = (e: PointerEvent) => {
        if (!isFreeMode()) return;
        if (e.button !== 0 && e.button !== 2) return;
        isFreeDragging = true;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        freeTargetYawRad = null;
        freeTargetPitchRad = null;
      };

      const onFreePointerMove = (e: PointerEvent) => {
        if (!isFreeMode() || !isFreeDragging) return;
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        freeYawRad -= dx * 0.0055;
        freePitchRad = THREE.MathUtils.clamp(
          freePitchRad - dy * 0.0045,
          -1.38,
          1.38,
        );
        applyFreeCameraToThree();
        if (!loopActive) requestRender();
      };

      const onFreePointerUp = () => {
        isFreeDragging = false;
      };

      const onFreeWheel = (e: WheelEvent) => {
        if (!isFreeMode()) return;
        e.preventDefault();
        const step = -Math.sign(e.deltaY) * 1.15;
        cameraHandleImplRef.current?.nudgeFreeZoom(step);
      };

      window.addEventListener('keydown', onWindowKeyDown);
      window.addEventListener('keyup', onWindowKeyUp);
      window.addEventListener('blur', onWindowBlur);
      renderer.domElement.addEventListener('pointerdown', onFreePointerDown);
      window.addEventListener('pointermove', onFreePointerMove);
      window.addEventListener('pointerup', onFreePointerUp);
      renderer.domElement.addEventListener('wheel', onFreeWheel, { passive: false });

      const onControlsChange = () => {
        if (!loopActive && !isFreeMode()) requestRender();
      };
      const onControlsStart = () => {
        camTransitionActive = false;
      };
      controls.addEventListener('change', onControlsChange);
      controls.addEventListener('start', onControlsStart);

      const syncScene = (nextState: SceneState) => {
        const env = nextState.environment;
        const skyColor = new THREE.Color(env.skyColor);
        scene.background = skyColor;
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(skyColor);
          scene.fog.density = env.fogDensity;
        }

        if (env.groundMode === 'flat_gray' && env.lightMood === 'neutral') {
          groundMat.color.set('#828892');
          groundMat.envMapIntensity = 0;
        } else {
          groundMat.color.set(env.groundColor);
          groundMat.envMapIntensity = 0.35;
        }
        gridHelper.visible = env.groundMode === 'grid';

        const lightCfg = getLightingValues(env.lightMood);
        hemiLight.color.setHex(lightCfg.hemiSky);
        hemiLight.groundColor.setHex(lightCfg.hemiGround);
        hemiLight.intensity = lightCfg.hemiInt;
        keyLight.color.setHex(lightCfg.keyColor);
        keyLight.intensity = lightCfg.keyInt;
        fillLight.intensity = lightCfg.fillInt;
        const enableShadows =
          !isSoftwareGl && (lightCfg.shadows || nextState.props.length > 0);
        renderer.shadowMap.enabled = enableShadows;
        keyLight.castShadow = enableShadows;

        if (Math.abs(env.grassDensity - currentGrassDensity) > 0.01) {
          if (grassInstance) {
            scene.remove(grassInstance.mesh);
            grassInstance.dispose();
            grassInstance = null;
          }
          currentGrassDensity = env.grassDensity;
          if (currentGrassDensity > 0.02) {
            grassInstance = buildGrassField(currentGrassDensity);
            scene.add(grassInstance.mesh);
          }
        }

        const nextCharIds = new Set(nextState.characters.map((c) => c.id));
        for (const [id, rig] of charactersMap.entries()) {
          if (!nextCharIds.has(id)) {
            scene.remove(rig.root);
            rig.dispose();
            charactersMap.delete(id);
            charBlendState.delete(id);
          }
        }
        for (const ch of nextState.characters) {
          let rig = charactersMap.get(ch.id);
          if (!rig) {
            rig = createRobloxCharacterRig(
              ch,
              maxAnisotropy,
              imageAssetsRef.current,
              requestRender,
            );
            scene.add(rig.root);
            charactersMap.set(ch.id, rig);
          } else {
            rig.applyState(ch, imageAssetsRef.current);
          }
        }

        const nextPropIds = new Set(nextState.props.map((p) => p.id));
        for (const [id, built] of propsMap.entries()) {
          if (!nextPropIds.has(id)) {
            scene.remove(built.group);
            built.dispose();
            propsMap.delete(id);
          }
        }
        for (const prop of nextState.props) {
          const existing = propsMap.get(prop.id);
          if (existing) {
            scene.remove(existing.group);
            existing.dispose();
          }
          const built = buildPropMesh(
            prop,
            imageAssetsRef.current,
            maxAnisotropy,
            requestRender,
          );
          scene.add(built.group);
          propsMap.set(prop.id, built);
        }

        if (nextState.timeline.nonce !== lastTimelineNonce) {
          lastTimelineNonce = nextState.timeline.nonce;
          timelineStartElapsed = (performance.now() - startTimeMs) / 1000;
          timelineFinishedNotified = false;
          for (const blend of charBlendState.values()) {
            blend.firedStepIds.clear();
          }
        }

        const nextModeType: 'target' | 'free' =
          nextState.camera.mode === 'free' ? 'free' : 'target';

        if (nextModeType !== lastCameraModeType) {
          lastCameraModeType = nextModeType;
          if (nextModeType === 'free') {
            // Preserve exact camera pose on switch into Free Camera (zero jump)
            syncFreeAnglesFromCamera();
            camTransitionActive = false;
            controls.enabled = false;
            heldKeys.clear();
          } else {
            controls.enabled = true;
            heldKeys.clear();
            freeTargetPos = null;
          }
        }

        if (nextState.camera.nonce !== lastCameraNonce) {
          lastCameraNonce = nextState.camera.nonce;
          if (nextModeType === 'free') {
            controls.enabled = false;
            if (nextState.camera.freePosition) {
              freeTargetPos = new THREE.Vector3(
                nextState.camera.freePosition[0],
                Math.max(0.45, nextState.camera.freePosition[1]),
                nextState.camera.freePosition[2],
              );
            }
            if (typeof nextState.camera.freeYawDeg === 'number') {
              freeTargetYawRad = THREE.MathUtils.degToRad(
                nextState.camera.freeYawDeg,
              );
            }
            if (typeof nextState.camera.freePitchDeg === 'number') {
              freeTargetPitchRad = THREE.MathUtils.clamp(
                THREE.MathUtils.degToRad(nextState.camera.freePitchDeg),
                -1.38,
                1.38,
              );
            }
          } else {
            const targetChar =
              nextState.characters.find(
                (c) => c.id === nextState.camera.targetId,
              ) ?? nextState.characters[0];
            if (targetChar) {
              const { camPos, target } = getCameraOffsetForShot(
                nextState.camera.shot,
                targetChar.position,
                targetChar.rotationYDeg,
                nextState.camera.orbitYawDeg,
                nextState.camera.orbitPitchDeg,
                nextState.camera.zoomFactor,
                nextState.camera.distance,
                nextState.camera.heightOffset,
                nextState.camera.frontTracking,
              );
              if (nextState.camera.panDelta) {
                camPos.x += nextState.camera.panDelta[0];
                camPos.y = Math.max(0.5, camPos.y + nextState.camera.panDelta[1]);
                target.x += nextState.camera.panDelta[0];
                target.y = Math.max(0.5, target.y + nextState.camera.panDelta[1]);
              }
              if (nextState.camera.dollyOffset) {
                camPos.x += nextState.camera.dollyOffset[0];
                camPos.y = Math.max(0.45, camPos.y + nextState.camera.dollyOffset[1]);
                camPos.z += nextState.camera.dollyOffset[2];
              }
              _desiredCamPos.copy(camPos);
              _desiredTarget.copy(target);
              camTransitionActive = true;
            }
          }
        }

        if (needsContinuousLoop()) {
          ensureLoopRunning();
        } else {
          requestRender();
        }
      };

      syncSceneRef.current = syncScene;
      syncScene(stateRef.current);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const onResize = () => {
        if (!container || disposed) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const asp = w / h;
        camera.fov = computeResponsiveFov(asp);
        camera.aspect = asp;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (!loopActive) requestRender();
      };
      window.addEventListener('resize', onResize);

      return () => {
        disposed = true;
        cameraHandleImplRef.current = null;
        onCanvasReadyRef.current?.(null);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('keydown', onWindowKeyDown);
        window.removeEventListener('keyup', onWindowKeyUp);
        window.removeEventListener('blur', onWindowBlur);
        renderer.domElement.removeEventListener('pointerdown', onFreePointerDown);
        window.removeEventListener('pointermove', onFreePointerMove);
        window.removeEventListener('pointerup', onFreePointerUp);
        renderer.domElement.removeEventListener('wheel', onFreeWheel);
        renderer.domElement.removeEventListener(
          'webglcontextlost',
          handleContextLost,
        );
        controls.removeEventListener('change', onControlsChange);
        controls.removeEventListener('start', onControlsStart);
        controls.dispose();

        vfxSystem.dispose();
        for (const rig of charactersMap.values()) rig.dispose();
        charactersMap.clear();
        for (const built of propsMap.values()) built.dispose();
        propsMap.clear();
        if (grassInstance) grassInstance.dispose();

        groundGeo.dispose();
        groundMat.dispose();
        gridHelper.dispose();
        envTexture.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    useEffect(() => {
      syncSceneRef.current?.(sceneState);
    }, [sceneState, imageAssets]);

    const mainChar = sceneState.characters[0];

    return (
      <div
        ref={mountRef}
        className="relative h-full w-full select-none overflow-hidden"
        data-testid="viewport-3d"
        data-char-count={sceneState.characters.length}
        data-prop-count={sceneState.props.length}
        data-ground-mode={sceneState.environment.groundMode}
        data-animation={mainChar?.animation ?? 'idle'}
        data-char-pos={mainChar ? mainChar.position.join(',') : '0,0,0'}
        data-camera-mode-type={sceneState.camera.mode ?? 'target'}
        data-camera-target-id={sceneState.camera.targetId ?? 'main'}
        data-camera-distance={sceneState.camera.distance ?? ''}
        data-camera-height={sceneState.camera.heightOffset ?? ''}
        data-camera-shot={sceneState.camera.shot}
        data-camera-mode={sceneState.camera.movementMode}
        data-hair-style={mainChar?.hair.style ?? 'none'}
        data-upper-garment={mainChar?.upperGarment.kind ?? 'none'}
        data-lower-garment={mainChar?.lowerGarment.kind ?? 'none'}
        data-shoes={mainChar?.shoes.kind ?? 'none'}
        data-cape-enabled={mainChar?.cape.enabled ? 'true' : 'false'}
        data-eye-left-color={mainChar?.face.leftEye.irisColor ?? ''}
        data-eye-glow={mainChar?.face.leftEye.glowIntensity ?? 0}
        data-mouth-visible={mainChar?.face.mouth.visible ? 'true' : 'false'}
        data-face-image-id={mainChar?.face.fullFaceImageId ?? ''}
        data-face-image-scale={mainChar?.face.fullFaceScale ?? 1}
        data-face-image-offset-x={mainChar?.face.fullFaceOffsetX ?? 0}
        data-face-image-offset-y={mainChar?.face.fullFaceOffsetY ?? 0}
        data-face-rotation={mainChar?.face.fullFaceRotationDeg ?? 0}
        data-face-opacity={mainChar?.face.fullFaceOpacity ?? 1}
        data-timeline-active={sceneState.timeline.active ? 'true' : 'false'}
      />
    );
  },
);

export default Viewport3D;
