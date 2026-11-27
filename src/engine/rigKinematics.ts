import type { AnimationName } from './sceneSchema';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface RigPose {
  rootY: number;
  torsoPosY: number;
  torsoRot: Vec3Tuple;
  headRot: Vec3Tuple;
  leftShoulderRot: Vec3Tuple;
  leftElbowRot: Vec3Tuple;
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  leftHipRot: Vec3Tuple;
  leftKneeRot: Vec3Tuple;
  rightHipRot: Vec3Tuple;
  rightKneeRot: Vec3Tuple;
}

function zero(): Vec3Tuple {
  return { x: 0, y: 0, z: 0 };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

/**
 * Smoothly blends two articulated rig poses without joint snapping.
 */
export function blendRigPose(from: RigPose, to: RigPose, alpha: number): RigPose {
  const t = Math.max(0, Math.min(1, alpha));
  return {
    rootY: lerp(from.rootY, to.rootY, t),
    torsoPosY: lerp(from.torsoPosY, to.torsoPosY, t),
    torsoRot: lerpVec3(from.torsoRot, to.torsoRot, t),
    headRot: lerpVec3(from.headRot, to.headRot, t),
    leftShoulderRot: lerpVec3(from.leftShoulderRot, to.leftShoulderRot, t),
    leftElbowRot: lerpVec3(from.leftElbowRot, to.leftElbowRot, t),
    rightShoulderRot: lerpVec3(from.rightShoulderRot, to.rightShoulderRot, t),
    rightElbowRot: lerpVec3(from.rightElbowRot, to.rightElbowRot, t),
    leftHipRot: lerpVec3(from.leftHipRot, to.leftHipRot, t),
    leftKneeRot: lerpVec3(from.leftKneeRot, to.leftKneeRot, t),
    rightHipRot: lerpVec3(from.rightHipRot, to.rightHipRot, t),
    rightKneeRot: lerpVec3(from.rightKneeRot, to.rightKneeRot, t),
  };
}

/**
 * Computes articulated R15-style Roblox humanoid joint rotations (in radians)
 * for a given animation state and elapsed time.
 */
export function computeRigPose(
  animation: AnimationName,
  timeSeconds: number,
  speed = 1,
): RigPose {
  const t = timeSeconds * speed;

  if (animation === 'idle') {
    return {
      rootY: 0,
      torsoPosY: 0,
      torsoRot: zero(),
      headRot: zero(),
      leftShoulderRot: zero(),
      leftElbowRot: zero(),
      rightShoulderRot: zero(),
      rightElbowRot: zero(),
      leftHipRot: zero(),
      leftKneeRot: zero(),
      rightHipRot: zero(),
      rightKneeRot: zero(),
    };
  }

  if (animation === 'walk') {
    const cycle = t * 6.2;
    const swing = Math.sin(cycle);
    const bounce = Math.abs(Math.sin(cycle)) * 0.06;

    const leftHipX = -swing * 0.62;
    const rightHipX = swing * 0.62;
    const leftKneeX = Math.max(0, Math.sin(cycle + 0.5)) * 0.55;
    const rightKneeX = Math.max(0, -Math.sin(cycle + 0.5)) * 0.55;

    const leftShoulderX = swing * 0.52;
    const rightShoulderX = -swing * 0.52;
    const leftElbowX = -0.18 - Math.max(0, -swing) * 0.25;
    const rightElbowX = -0.18 - Math.max(0, swing) * 0.25;

    return {
      rootY: 0,
      torsoPosY: bounce,
      torsoRot: { x: 0.04, y: swing * 0.06, z: Math.cos(cycle) * 0.025 },
      headRot: { x: -0.02, y: -swing * 0.03, z: 0 },
      leftShoulderRot: { x: leftShoulderX, y: 0, z: -0.05 },
      leftElbowRot: { x: leftElbowX, y: 0, z: 0 },
      rightShoulderRot: { x: rightShoulderX, y: 0, z: 0.05 },
      rightElbowRot: { x: rightElbowX, y: 0, z: 0 },
      leftHipRot: { x: leftHipX, y: 0, z: 0 },
      leftKneeRot: { x: leftKneeX, y: 0, z: 0 },
      rightHipRot: { x: rightHipX, y: 0, z: 0 },
      rightKneeRot: { x: rightKneeX, y: 0, z: 0 },
    };
  }

  if (animation === 'run' || animation === 'sprint') {
    const mult = animation === 'sprint' ? 1.32 : 1.0;
    const cycle = t * 9.8 * mult;
    const swing = Math.sin(cycle);
    const bounce = Math.abs(Math.sin(cycle)) * (animation === 'sprint' ? 0.18 : 0.14);
    const amp = animation === 'sprint' ? 1.15 : 0.95;

    return {
      rootY: 0,
      torsoPosY: bounce,
      torsoRot: {
        x: animation === 'sprint' ? 0.28 : 0.16,
        y: swing * 0.12,
        z: Math.cos(cycle) * 0.04,
      },
      headRot: { x: animation === 'sprint' ? -0.18 : -0.1, y: -swing * 0.05, z: 0 },
      leftShoulderRot: { x: swing * amp, y: 0, z: -0.1 },
      leftElbowRot: { x: -0.95, y: 0, z: 0 },
      rightShoulderRot: { x: -swing * amp, y: 0, z: 0.1 },
      rightElbowRot: { x: -0.95, y: 0, z: 0 },
      leftHipRot: { x: -swing * amp, y: 0, z: 0 },
      leftKneeRot: { x: Math.max(0, Math.sin(cycle + 0.7)) * 1.15, y: 0, z: 0 },
      rightHipRot: { x: swing * amp, y: 0, z: 0 },
      rightKneeRot: { x: Math.max(0, -Math.sin(cycle + 0.7)) * 1.15, y: 0, z: 0 },
    };
  }

  if (animation === 'jump') {
    const cycle = t * 3.4;
    const air = Math.max(0, Math.sin(cycle));
    const tuck = air * 0.55;

    return {
      rootY: air * 1.35,
      torsoPosY: 0,
      torsoRot: { x: -air * 0.08, y: 0, z: 0 },
      headRot: { x: -air * 0.1, y: 0, z: 0 },
      leftShoulderRot: { x: -air * 2.3, y: 0, z: -0.18 - air * 0.3 },
      leftElbowRot: { x: -0.25 - air * 0.25, y: 0, z: 0 },
      rightShoulderRot: { x: -air * 2.3, y: 0, z: 0.18 + air * 0.3 },
      rightElbowRot: { x: -0.25 - air * 0.25, y: 0, z: 0 },
      leftHipRot: { x: -tuck, y: 0, z: 0 },
      leftKneeRot: { x: tuck * 1.4, y: 0, z: 0 },
      rightHipRot: { x: -tuck * 0.7, y: 0, z: 0 },
      rightKneeRot: { x: tuck * 1.2, y: 0, z: 0 },
    };
  }

  if (animation === 'land') {
    // Low absorbed crouch landing pose
    const settle = Math.max(0, 1 - Math.min(1, t * 2.5));
    const knee = 0.55 + settle * 0.35;
    return {
      rootY: -0.28 - settle * 0.15,
      torsoPosY: 0,
      torsoRot: { x: 0.24 + settle * 0.1, y: 0, z: 0 },
      headRot: { x: -0.16, y: 0, z: 0 },
      leftShoulderRot: { x: 0.35, y: 0, z: -0.35 },
      leftElbowRot: { x: -0.5, y: 0, z: 0 },
      rightShoulderRot: { x: 0.35, y: 0, z: 0.35 },
      rightElbowRot: { x: -0.5, y: 0, z: 0 },
      leftHipRot: { x: -knee * 0.7, y: 0, z: 0 },
      leftKneeRot: { x: knee, y: 0, z: 0 },
      rightHipRot: { x: -knee * 0.7, y: 0, z: 0 },
      rightKneeRot: { x: knee, y: 0, z: 0 },
    };
  }

  if (animation === 'sit') {
    const breath = Math.sin(t * 1.8) * 0.02;
    return {
      rootY: -0.95,
      torsoPosY: 0,
      torsoRot: { x: -0.06 + breath, y: 0, z: 0 },
      headRot: { x: 0.04 - breath, y: Math.sin(t * 0.7) * 0.08, z: 0 },
      leftShoulderRot: { x: -0.35, y: 0, z: -0.1 },
      leftElbowRot: { x: -0.45, y: 0, z: 0 },
      rightShoulderRot: { x: -0.35, y: 0, z: 0.1 },
      rightElbowRot: { x: -0.45, y: 0, z: 0 },
      leftHipRot: { x: -1.48, y: 0.06, z: 0 },
      leftKneeRot: { x: 1.48, y: 0, z: 0 },
      rightHipRot: { x: -1.48, y: -0.06, z: 0 },
      rightKneeRot: { x: 1.48, y: 0, z: 0 },
    };
  }

  if (animation === 'wave') {
    const waveOsc = Math.sin(t * 6.5);
    return {
      rootY: 0,
      torsoPosY: Math.sin(t * 2.5) * 0.02,
      torsoRot: { x: 0, y: 0.08, z: -0.04 },
      headRot: { x: -0.04, y: 0.08, z: 0.06 },
      leftShoulderRot: { x: 0.05, y: 0, z: -0.08 },
      leftElbowRot: { x: -0.15, y: 0, z: 0 },
      rightShoulderRot: { x: -2.45, y: 0, z: 0.38 + waveOsc * 0.28 },
      rightElbowRot: { x: -0.25, y: 0, z: waveOsc * 0.45 },
      leftHipRot: zero(),
      leftKneeRot: zero(),
      rightHipRot: zero(),
      rightKneeRot: zero(),
    };
  }

  if (animation === 'turn') {
    const turnSway = Math.sin(t * 3.0);
    return {
      rootY: 0,
      torsoPosY: Math.abs(turnSway) * 0.02,
      torsoRot: { x: 0.02, y: turnSway * 0.35, z: 0 },
      headRot: { x: 0, y: turnSway * 0.45, z: 0 },
      leftShoulderRot: { x: turnSway * 0.18, y: 0, z: -0.08 },
      leftElbowRot: { x: -0.15, y: 0, z: 0 },
      rightShoulderRot: { x: -turnSway * 0.18, y: 0, z: 0.08 },
      rightElbowRot: { x: -0.15, y: 0, z: 0 },
      leftHipRot: { x: -turnSway * 0.16, y: 0, z: 0 },
      leftKneeRot: { x: Math.max(0, turnSway) * 0.2, y: 0, z: 0 },
      rightHipRot: { x: turnSway * 0.16, y: 0, z: 0 },
      rightKneeRot: { x: Math.max(0, -turnSway) * 0.2, y: 0, z: 0 },
    };
  }

  if (animation === 'look_around') {
    const scan = Math.sin(t * 2.1);
    return {
      rootY: 0,
      torsoPosY: Math.sin(t * 1.4) * 0.015,
      torsoRot: { x: 0, y: scan * 0.22, z: 0 },
      headRot: { x: Math.sin(t * 1.7) * 0.1, y: scan * 0.58, z: scan * 0.05 },
      leftShoulderRot: { x: -0.05, y: 0, z: -0.08 },
      leftElbowRot: { x: -0.2, y: 0, z: 0 },
      rightShoulderRot: { x: -0.05, y: 0, z: 0.08 },
      rightElbowRot: { x: -0.2, y: 0, z: 0 },
      leftHipRot: zero(),
      leftKneeRot: zero(),
      rightHipRot: zero(),
      rightKneeRot: zero(),
    };
  }

  if (animation === 'fly') {
    // Superman-style dynamic forward flight pose with subtle hover bob
    const hover = Math.sin(t * 2.8) * 0.16;
    return {
      rootY: hover,
      torsoPosY: 0,
      torsoRot: { x: 0.65, y: 0, z: Math.sin(t * 1.6) * 0.06 },
      headRot: { x: -0.52, y: 0, z: 0 },
      leftShoulderRot: { x: -2.85, y: 0, z: -0.12 },
      leftElbowRot: { x: -0.1, y: 0, z: 0 },
      rightShoulderRot: { x: -0.25, y: 0, z: 0.25 },
      rightElbowRot: { x: -0.45, y: 0, z: 0 },
      leftHipRot: { x: 0.12, y: 0, z: 0 },
      leftKneeRot: { x: 0.18, y: 0, z: 0 },
      rightHipRot: { x: -0.05, y: 0, z: 0 },
      rightKneeRot: { x: 0.42, y: 0, z: 0 },
    };
  }

  if (animation === 'levitate') {
    const hover = Math.sin(t * 2.4) * 0.22;
    return {
      rootY: hover,
      torsoPosY: 0,
      torsoRot: { x: -0.08, y: Math.sin(t * 0.9) * 0.06, z: 0 },
      headRot: { x: 0.05, y: 0, z: 0 },
      leftShoulderRot: { x: -0.18, y: 0, z: -0.45 },
      leftElbowRot: { x: -0.32, y: 0, z: 0 },
      rightShoulderRot: { x: -0.18, y: 0, z: 0.45 },
      rightElbowRot: { x: -0.32, y: 0, z: 0 },
      leftHipRot: { x: -0.08, y: 0, z: -0.08 },
      leftKneeRot: { x: 0.24, y: 0, z: 0 },
      rightHipRot: { x: -0.18, y: 0, z: 0.08 },
      rightKneeRot: { x: 0.48, y: 0, z: 0 },
    };
  }

  if (animation === 'charge') {
    const tremble = Math.sin(t * 24) * 0.025;
    return {
      rootY: -0.18,
      torsoPosY: tremble,
      torsoRot: { x: 0.12, y: tremble, z: 0 },
      headRot: { x: -0.12, y: 0, z: 0 },
      leftShoulderRot: { x: 0.42, y: 0, z: -0.48 },
      leftElbowRot: { x: -0.95, y: 0, z: 0 },
      rightShoulderRot: { x: 0.42, y: 0, z: 0.48 },
      rightElbowRot: { x: -0.95, y: 0, z: 0 },
      leftHipRot: { x: -0.35, y: 0, z: -0.18 },
      leftKneeRot: { x: 0.55, y: 0, z: 0 },
      rightHipRot: { x: -0.35, y: 0, z: 0.18 },
      rightKneeRot: { x: 0.55, y: 0, z: 0 },
    };
  }

  if (animation === 'dash') {
    // Low aerodynamic flash-step / burst dash pose
    return {
      rootY: 0.06,
      torsoPosY: 0,
      torsoRot: { x: 0.48, y: 0, z: 0 },
      headRot: { x: -0.36, y: 0, z: 0 },
      leftShoulderRot: { x: 0.95, y: 0, z: -0.22 },
      leftElbowRot: { x: -0.2, y: 0, z: 0 },
      rightShoulderRot: { x: 0.95, y: 0, z: 0.22 },
      rightElbowRot: { x: -0.2, y: 0, z: 0 },
      leftHipRot: { x: -0.45, y: 0, z: 0 },
      leftKneeRot: { x: 0.65, y: 0, z: 0 },
      rightHipRot: { x: 0.55, y: 0, z: 0 },
      rightKneeRot: { x: 0.2, y: 0, z: 0 },
    };
  }

  // 'talk'
  const gesture = Math.sin(t * 4.2);
  const gesture2 = Math.cos(t * 3.1);
  return {
    rootY: 0,
    torsoPosY: Math.abs(gesture) * 0.015,
    torsoRot: { x: 0.02, y: gesture * 0.06, z: 0 },
    headRot: { x: gesture2 * 0.08, y: gesture * 0.12, z: gesture2 * 0.04 },
    leftShoulderRot: { x: -0.45 + gesture * 0.28, y: 0, z: -0.15 },
    leftElbowRot: { x: -0.75 - gesture * 0.25, y: 0, z: 0 },
    rightShoulderRot: { x: -0.52 - gesture2 * 0.28, y: 0, z: 0.15 },
    rightElbowRot: { x: -0.82 + gesture2 * 0.25, y: 0, z: 0 },
    leftHipRot: zero(),
    leftKneeRot: zero(),
    rightHipRot: zero(),
    rightKneeRot: zero(),
  };
}
