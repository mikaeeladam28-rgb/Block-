import type {
  AnimationName,
  CameraMovementMode,
  CameraShot,
  FaceExpression,
  TimelineSequence,
  TimelineStep,
} from './sceneSchema';

export interface EvaluatedCharacterOverride {
  position: [number, number, number];
  rotationYDeg: number;
  animation: AnimationName;
  animationSpeed: number;
  opacity?: number;
  faceExpression?: FaceExpression;
  activeAbility?: TimelineStep['ability'];
  abilityColor?: string;
  stepProgress: number;
  stepId: string;
}

export interface EvaluatedCameraOverride {
  shot?: CameraShot;
  movementMode?: CameraMovementMode;
  panDelta?: [number, number];
  dollyOffset?: [number, number, number];
  orbitDeg?: number;
  zoomFactor?: number;
  distance?: number;
  heightOffset?: number;
  handheldIntensity?: number;
  tracking?: boolean;
  frontTracking?: boolean;
  progress: number;
}

export interface EvaluatedTimelineFrame {
  finished: boolean;
  elapsed: number;
  timeScale: number;
  characters: Record<string, EvaluatedCharacterOverride>;
  camera?: EvaluatedCameraOverride;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothStep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes yaw angle in degrees facing along vector (dx, dz) where +Z is 0 deg.
 */
function yawFromDelta(dx: number, dz: number, fallbackDeg: number): number {
  if (Math.hypot(dx, dz) < 0.05) return fallbackDeg;
  return (Math.atan2(dx, dz) * 180) / Math.PI;
}

/**
 * Deterministically evaluates a multi-step character, ability, and camera choreography
 * timeline at elapsed time `rawElapsed` relative to `baseCharacters`.
 */
export function evaluateTimeline(
  timeline: TimelineSequence,
  rawElapsed: number,
  baseCharacters: Array<{
    id: string;
    position: [number, number, number];
    rotationYDeg: number;
    animation: AnimationName;
    animationSpeed: number;
    opacity: number;
  }>,
): EvaluatedTimelineFrame {
  const total = Math.max(0.1, timeline.totalDuration);
  const finished = !timeline.loop && rawElapsed >= total;
  const elapsed = timeline.loop
    ? rawElapsed % total
    : Math.max(0, Math.min(total, rawElapsed));

  // Track cumulative positions per character up to `elapsed`
  const cursorMap = new Map<
    string,
    {
      pos: [number, number, number];
      rotDeg: number;
      anim: AnimationName;
      speed: number;
      opacity?: number;
      faceExpression?: FaceExpression;
      activeAbility?: TimelineStep['ability'];
      abilityColor?: string;
      stepProgress: number;
      stepId: string;
    }
  >();

  for (const ch of baseCharacters) {
    cursorMap.set(ch.id, {
      pos: [...ch.position] as [number, number, number],
      rotDeg: ch.rotationYDeg,
      anim: ch.animation,
      speed: ch.animationSpeed,
      opacity: ch.opacity,
      stepProgress: 0,
      stepId: '',
    });
  }

  const ordered = [...timeline.steps].sort((a, b) => a.startTime - b.startTime);
  let activeTimeScale = 1;
  let cameraOverride: EvaluatedCameraOverride | undefined;

  for (const step of ordered) {
    const targetId = step.targetId || baseCharacters[0]?.id || 'main';
    const cur = cursorMap.get(targetId);

    const endTime = step.startTime + step.duration;
    if (elapsed < step.startTime) {
      continue;
    }

    const rawP = step.duration > 0 ? (elapsed - step.startTime) / step.duration : 1;
    const p = Math.max(0, Math.min(1, rawP));
    const easedP = step.ability === 'flash_step' || step.ability === 'teleport'
      ? Math.pow(p, 0.45)
      : smoothStep(p);
    const isCurrentlyActive = elapsed >= step.startTime && elapsed <= endTime + 0.0001;

    if (cur) {
      const startPos: [number, number, number] = [...cur.pos];
      let endPos: [number, number, number] = startPos;

      if (step.moveTo) {
        endPos = [step.moveTo[0], step.moveTo[1], step.moveTo[2]];
      } else if (step.deltaPosition) {
        endPos = [
          startPos[0] + step.deltaPosition[0],
          Math.max(0, startPos[1] + step.deltaPosition[1]),
          startPos[2] + step.deltaPosition[2],
        ];
      }

      const dx = endPos[0] - startPos[0];
      const dz = endPos[2] - startPos[2];

      const arcOffset =
        step.jumpArcHeight && step.jumpArcHeight > 0
          ? 4 * step.jumpArcHeight * p * (1 - p)
          : 0;

      cur.pos = [
        lerp(startPos[0], endPos[0], easedP),
        Math.max(0, lerp(startPos[1], endPos[1], easedP) + arcOffset),
        lerp(startPos[2], endPos[2], easedP),
      ];

      if (typeof step.rotationYDeg === 'number') {
        cur.rotDeg = step.rotationYDeg;
      } else if (Math.hypot(dx, dz) > 0.08) {
        cur.rotDeg = yawFromDelta(dx, dz, cur.rotDeg);
      }

      if (step.animation) cur.anim = step.animation;
      if (typeof step.animationSpeed === 'number') cur.speed = step.animationSpeed;
      if (typeof step.opacity === 'number') cur.opacity = step.opacity;
      if (step.faceExpression) cur.faceExpression = step.faceExpression;

      if (isCurrentlyActive) {
        cur.activeAbility = step.ability;
        cur.abilityColor = step.abilityColor;
        cur.stepProgress = p;
        cur.stepId = step.id;
        if (typeof step.timeScale === 'number') activeTimeScale = step.timeScale;
      } else if (p >= 1) {
        cur.activeAbility = undefined;
      }
    }

    if (step.camera && (isCurrentlyActive || p >= 1)) {
      cameraOverride = {
        shot: step.camera.shot,
        movementMode: step.camera.movementMode,
        panDelta: step.camera.panDelta,
        dollyOffset: step.camera.dollyOffset,
        orbitDeg: step.camera.orbitDeg,
        zoomFactor: step.camera.zoomFactor,
        distance: step.camera.distance,
        heightOffset: step.camera.heightOffset,
        handheldIntensity: step.camera.handheldIntensity,
        tracking: step.camera.tracking,
        frontTracking: step.camera.frontTracking,
        progress: easedP,
      };
    }
  }

  const characters: Record<string, EvaluatedCharacterOverride> = {};
  for (const [id, v] of cursorMap.entries()) {
    characters[id] = {
      position: v.pos,
      rotationYDeg: v.rotDeg,
      animation: v.anim,
      animationSpeed: v.speed,
      opacity: v.opacity,
      faceExpression: v.faceExpression,
      activeAbility: v.activeAbility,
      abilityColor: v.abilityColor,
      stepProgress: v.stepProgress,
      stepId: v.stepId,
    };
  }

  return {
    finished,
    elapsed,
    timeScale: activeTimeScale,
    characters,
    camera: cameraOverride,
  };
}
