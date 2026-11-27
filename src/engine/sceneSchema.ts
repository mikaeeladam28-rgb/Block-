export type AnimationName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'land'
  | 'sit'
  | 'wave'
  | 'talk'
  | 'turn'
  | 'look_around'
  | 'fly'
  | 'levitate'
  | 'charge'
  | 'dash';

export type FaceExpression =
  | 'smile'
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'serious'
  | 'confused'
  | 'wink'
  | 'closed';

export type EyeShape =
  | 'pill'
  | 'round'
  | 'anime'
  | 'narrow'
  | 'half_lidded'
  | 'sharp'
  | 'wink'
  | 'closed'
  | 'happy_arc';

export type EyelidStyle = 'none' | 'upper_line' | 'hooded' | 'thick_lash';

export interface EyeFeatureState {
  visible: boolean;
  shape: EyeShape;
  scleraColor: string;
  irisColor: string;
  pupilColor: string;
  glowColor?: string;
  glowPulseToColor?: string;
  glowIntensity: number;
  scale: number;
  widthScale?: number;
  heightScale?: number;
  tiltDeg?: number;
  irisScale?: number;
  irisOffsetX?: number;
  irisOffsetY?: number;
  eyelidStyle?: EyelidStyle;
  eyelidColor?: string;
  lowerLidOpacity?: number;
  offsetX: number;
  offsetY: number;
  customImageId?: string;
}

export type EyebrowStyle =
  | 'none'
  | 'neutral'
  | 'angry'
  | 'sad'
  | 'raised'
  | 'thick'
  | 'thin'
  | 'arched'
  | 'furrowed'
  | 'flat'
  | 'slanted';

export interface EyebrowsFeatureState {
  visible: boolean;
  style: EyebrowStyle;
  color: string;
  thickness: number;
  widthScale?: number;
  leftWidthScale?: number;
  rightWidthScale?: number;
  spacing?: number;
  arch?: number;
  leftArch?: number;
  rightArch?: number;
  offsetY: number;
  tiltDeg: number;
  leftTiltDeg?: number;
  rightTiltDeg?: number;
  leftOffsetX?: number;
  rightOffsetX?: number;
  leftOffsetY?: number;
  rightOffsetY?: number;
  customImageId?: string;
}

export type NoseStyle =
  | 'none'
  | 'minimal_2d'
  | 'line_2d'
  | 'button'
  | 'pointed'
  | 'wide';

export interface NoseFeatureState {
  visible: boolean;
  style: NoseStyle;
  color?: string;
  scale: number;
  offsetY: number;
  customImageId?: string;
}

export type MouthStyle =
  | 'none'
  | 'smile'
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'smirk'
  | 'wide_smirk'
  | 'tooth_smirk'
  | 'grin'
  | 'frown'
  | 'flat_line'
  | 'open_talk';

export interface MouthFeatureState {
  visible: boolean;
  style: MouthStyle;
  color: string;
  scale: number;
  widthScale?: number;
  thickness?: number;
  tiltDeg?: number;
  curve?: number;
  side?: 'left' | 'right';
  teethVisible?: boolean;
  offsetX?: number;
  offsetY: number;
  customImageId?: string;
}

export type FacialLineKind =
  | 'cheek_line'
  | 'nasolabial'
  | 'under_eye'
  | 'forehead'
  | 'scar'
  | 'chin_line'
  | 'jaw_line'
  | 'custom_stroke';

export interface FacialLineFeature {
  id: string;
  kind: FacialLineKind;
  side?: 'left' | 'right' | 'center' | 'both';
  x?: number;
  y?: number;
  length?: number;
  angleDeg?: number;
  curve?: number;
  thickness?: number;
  tapered?: boolean;
  color?: string;
  opacity?: number;
  points?: Array<[number, number]>;
}

export interface FaceState {
  leftEye: EyeFeatureState;
  rightEye: EyeFeatureState;
  eyebrows: EyebrowsFeatureState;
  nose: NoseFeatureState;
  mouth: MouthFeatureState;
  facialLines: FacialLineFeature[];
  fullFaceImageId?: string;
  fullFaceCropRect?: [number, number, number, number];
  fullFaceScale?: number;
  fullFaceWidthScale?: number;
  fullFaceHeightScale?: number;
  fullFaceOffsetX?: number;
  fullFaceOffsetY?: number;
  fullFaceRotationDeg?: number;
  fullFaceOpacity?: number;
  fullFaceRemoveBackground?: boolean;
  fullFaceReplaceMode?: boolean;
}

export type AccessoryKind =
  | 'none'
  | 'cap'
  | 'tophat'
  | 'visor'
  | 'backpack'
  | 'glasses'
  | 'beanie'
  | 'blindfold'
  | 'headband';

export type HairStyleKind =
  | 'none'
  | 'short_spiky'
  | 'parted_curtains'
  | 'bob'
  | 'long_flowing'
  | 'ponytail'
  | 'curly_afro'
  | 'buzz'
  | 'swept_back'
  | 'swept_up'
  | 'side_swept'
  | 'pompadour'
  | 'messy_spiky'
  | 'wolf_cut'
  | 'twin_tails'
  | 'mohawk'
  | 'layered_bangs';

export interface HairState {
  style: HairStyleKind;
  color: string;
  highlightColor?: string;
  rootColor?: string;
  volume: number;
  length: number;
  partSide: 'center' | 'left' | 'right';
  sweepDirection?: 'up' | 'back' | 'left' | 'right' | 'forward' | 'split';
  spikiness?: number;
  bangsStyle?:
    | 'none'
    | 'swept_up'
    | 'curtain'
    | 'straight'
    | 'side'
    | 'wispy'
    | 'forehead_exposed';
  fadeSides?: boolean;
  crownLift?: number;
  hairlineShape?: 'rounded' | 'widows_peak' | 'straight' | 'high_forehead';
}

export type UpperGarmentKind =
  | 'none'
  | 'tshirt'
  | 'shirt'
  | 'hoodie'
  | 'jacket'
  | 'tracksuit_jacket'
  | 'varsity_jacket'
  | 'sweater'
  | 'vest'
  | 'coat'
  | 'tank';

export type CollarStyle =
  | 'none'
  | 'crew'
  | 'vneck'
  | 'stand_collar'
  | 'fold_collar'
  | 'hood';

export type ClosureStyle = 'none' | 'zipper' | 'buttons' | 'open_front';

export type GarmentPattern =
  | 'solid'
  | 'stripes'
  | 'plaid'
  | 'denim'
  | 'colorblock';

export type GarmentSurface =
  | 'front'
  | 'back'
  | 'left_sleeve'
  | 'right_sleeve'
  | 'both_sleeves'
  | 'legs_front'
  | 'legs_back'
  | 'legs_outer'
  | 'legs_lower'
  | 'left_leg'
  | 'right_leg';

export interface GarmentPanelSpec {
  surface: GarmentSurface;
  shape:
    | 'rect'
    | 'v_chevron'
    | 'diagonal'
    | 'stripe_v'
    | 'stripe_h'
    | 'side_band'
    | 'yoke'
    | 'cuff'
    | 'hem'
    | 'collar_trim';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  borderColor?: string;
  borderWidth?: number;
  rotationDeg?: number;
}

export interface GarmentTrimLineSpec {
  surface: GarmentSurface;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  thickness?: number;
  dashed?: boolean;
}

export type GarmentPatchKind =
  | 'text'
  | 'number'
  | 'patch_x'
  | 'patch_check'
  | 'patch_circle'
  | 'patch_square'
  | 'patch_shield'
  | 'patch_star'
  | 'patch_triangle'
  | 'patch_diamond'
  | 'image_crop';

export interface GarmentPatchSpec {
  surface: GarmentSurface;
  kind: GarmentPatchKind;
  x: number;
  y: number;
  w: number;
  h: number;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  foregroundColor?: string;
  text?: string;
  fontWeight?: 'normal' | 'bold' | 'black';
  rotationDeg?: number;
  imageId?: string;
  cropRect?: [number, number, number, number];
}

export interface UpperGarmentState {
  kind: UpperGarmentKind;
  color: string;
  secondaryColor?: string;
  sleeveLength: 'short' | 'long' | 'sleeveless';
  fit: 'fitted' | 'standard';
  pattern: GarmentPattern;
  collarStyle?: CollarStyle;
  closure?: ClosureStyle;
  zipperColor?: string;
  trimColor?: string;
  cuffColor?: string;
  hemColor?: string;
  panels?: GarmentPanelSpec[];
  trimLines?: GarmentTrimLineSpec[];
  patches?: GarmentPatchSpec[];
  frontGraphicImageId?: string;
  frontGraphicCropRect?: [number, number, number, number];
  backGraphicImageId?: string;
  textureImageId?: string;
  graphicScale: number;
}

export type LowerGarmentKind = 'none' | 'trousers' | 'shorts' | 'skirt';

export interface LowerGarmentState {
  kind: LowerGarmentKind;
  color: string;
  secondaryColor?: string;
  fit: 'slim' | 'fitted' | 'standard';
  pattern: GarmentPattern;
  trimColor?: string;
  cuffColor?: string;
  waistbandColor?: string;
  panels?: GarmentPanelSpec[];
  trimLines?: GarmentTrimLineSpec[];
  patches?: GarmentPatchSpec[];
  textureImageId?: string;
}

export type ShoesKind = 'none' | 'sneakers' | 'boots' | 'loafers';

export interface ShoesState {
  kind: ShoesKind;
  color: string;
  soleColor: string;
  accentColor?: string;
}

export interface CapeState {
  enabled: boolean;
  color: string;
  secondaryColor?: string;
  length: number;
}

export type AbilityKind =
  | 'none'
  | 'flash_step'
  | 'super_jump'
  | 'levitate'
  | 'fly'
  | 'teleport'
  | 'energy_charge'
  | 'energy_blast'
  | 'shield'
  | 'invisible'
  | 'visible'
  | 'slow_motion';

export interface CharacterAuraState {
  enabled: boolean;
  kind: 'charge' | 'shield' | 'flame' | 'lightning' | 'afterimage';
  color: string;
  intensity: number;
}

export type HeadShapeKind = 'classic' | 'round' | 'blocky';

export interface CharacterProportions {
  headScale: [number, number, number];
  torsoScale: [number, number, number];
  armScale: [number, number, number];
  legScale: [number, number, number];
  handScale: number;
  footScale: number;
}

export type GroundMode = 'flat_gray' | 'grass' | 'stone' | 'sand' | 'grid';

export type LightMood = 'neutral' | 'warm_day' | 'sunset' | 'night' | 'studio';

export type PropKind =
  | 'bush'
  | 'tree'
  | 'rock'
  | 'crate'
  | 'pillar'
  | 'building'
  | 'bench'
  | 'lamp'
  | 'flower_patch'
  | 'fence';

export type CameraShot =
  | 'default'
  | 'wide'
  | 'extreme_wide'
  | 'medium'
  | 'close_up'
  | 'extreme_close_up'
  | 'over_shoulder'
  | 'low_angle'
  | 'high_angle'
  | 'birds_eye'
  | 'first_person'
  | 'third_person'
  | 'top_down';

export type CameraMovementMode =
  | 'static'
  | 'pan'
  | 'tilt'
  | 'dolly'
  | 'orbit'
  | 'crane'
  | 'follow'
  | 'handheld';

export interface CharacterColors {
  head: string;
  torso: string;
  leftArm: string;
  rightArm: string;
  leftLeg: string;
  rightLeg: string;
  leftHand: string;
  rightHand: string;
  leftFoot: string;
  rightFoot: string;
}

export interface CharacterState {
  id: string;
  name: string;
  position: [number, number, number];
  rotationYDeg: number;
  scale: number;
  animation: AnimationName;
  animationSpeed: number;
  opacity: number;
  headShape: HeadShapeKind;
  proportions: CharacterProportions;
  colors: CharacterColors;
  faceExpression: FaceExpression;
  face: FaceState;
  accessory: AccessoryKind;
  hair: HairState;
  upperGarment: UpperGarmentState;
  lowerGarment: LowerGarmentState;
  shoes: ShoesState;
  cape: CapeState;
  aura: CharacterAuraState;
}

export interface PropState {
  id: string;
  label: string;
  kind: PropKind;
  position: [number, number, number];
  rotationYDeg: number;
  scale: number;
  color: string;
  secondaryColor?: string;
  textureImageId?: string;
}

export interface EnvironmentState {
  groundMode: GroundMode;
  groundColor: string;
  skyColor: string;
  fogDensity: number;
  grassDensity: number;
  lightMood: LightMood;
  windDirectionDeg: number;
  windIntensity: number;
  timeScale: number;
}

export type CameraControlMode = 'target' | 'free';

export interface CameraDirective {
  mode?: CameraControlMode;
  shot: CameraShot;
  targetId?: string;
  movementMode: CameraMovementMode;
  distance?: number;
  heightOffset?: number;
  panDelta?: [number, number];
  zoomFactor?: number;
  orbitYawDeg?: number;
  orbitPitchDeg?: number;
  orbitSpeedDeg?: number;
  dollyOffset?: [number, number, number];
  handheldIntensity?: number;
  tracking: boolean;
  frontTracking?: boolean;
  freePosition?: [number, number, number];
  freeYawDeg?: number;
  freePitchDeg?: number;
  nonce: number;
}

export interface TimelineStep {
  id: string;
  startTime: number;
  duration: number;
  targetId?: string;
  animation?: AnimationName;
  animationSpeed?: number;
  moveTo?: [number, number, number];
  deltaPosition?: [number, number, number];
  jumpArcHeight?: number;
  rotationYDeg?: number;
  lookAtCamera?: boolean;
  faceExpression?: FaceExpression;
  ability?: AbilityKind;
  abilityColor?: string;
  opacity?: number;
  timeScale?: number;
  camera?: {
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
  };
}

export interface TimelineSequence {
  active: boolean;
  loop: boolean;
  totalDuration: number;
  steps: TimelineStep[];
  nonce: number;
}

export interface SceneState {
  environment: EnvironmentState;
  characters: CharacterState[];
  props: PropState[];
  camera: CameraDirective;
  timeline: TimelineSequence;
}

export type SceneOperation =
  | {
      type: 'set_animation';
      targetId?: string;
      animation: AnimationName;
      speed?: number;
    }
  | {
      type: 'transform_character';
      targetId?: string;
      position?: [number, number, number];
      deltaPosition?: [number, number, number];
      rotationYDeg?: number;
      deltaRotationYDeg?: number;
      scale?: number;
    }
  | {
      type: 'style_character';
      targetId?: string;
      allColor?: string;
      headColor?: string;
      torsoColor?: string;
      leftArmColor?: string;
      rightArmColor?: string;
      leftLegColor?: string;
      rightLegColor?: string;
      leftHandColor?: string;
      rightHandColor?: string;
      leftFootColor?: string;
      rightFootColor?: string;
      faceExpression?: FaceExpression;
      accessory?: AccessoryKind;
    }
  | {
      type: 'set_body';
      targetId?: string;
      headShape?: HeadShapeKind;
      opacity?: number;
      proportions?: Partial<CharacterProportions>;
      colors?: Partial<CharacterColors> & { all?: string };
    }
  | {
      type: 'set_face';
      targetId?: string;
      expression?: FaceExpression;
      bothEyes?: Partial<EyeFeatureState>;
      leftEye?: Partial<EyeFeatureState>;
      rightEye?: Partial<EyeFeatureState>;
      eyebrows?: Partial<EyebrowsFeatureState>;
      nose?: Partial<NoseFeatureState>;
      mouth?: Partial<MouthFeatureState>;
      facialLines?: FacialLineFeature[];
      addFacialLines?: FacialLineFeature[];
      clearFacialLines?: boolean;
      fullFaceImageId?: string;
      fullFaceCropRect?: [number, number, number, number];
      fullFaceScale?: number;
      fullFaceWidthScale?: number;
      fullFaceHeightScale?: number;
      fullFaceOffsetX?: number;
      fullFaceOffsetY?: number;
      fullFaceRotationDeg?: number;
      fullFaceOpacity?: number;
      fullFaceRemoveBackground?: boolean;
      fullFaceReplaceMode?: boolean;
    }
  | {
      type: 'set_hair';
      targetId?: string;
      style?: HairStyleKind;
      color?: string;
      highlightColor?: string;
      rootColor?: string;
      volume?: number;
      length?: number;
      partSide?: 'center' | 'left' | 'right';
      sweepDirection?: HairState['sweepDirection'];
      spikiness?: number;
      bangsStyle?: HairState['bangsStyle'];
      fadeSides?: boolean;
      crownLift?: number;
      hairlineShape?: HairState['hairlineShape'];
    }
  | {
      type: 'set_clothing';
      targetId?: string;
      upper?: Partial<UpperGarmentState>;
      lower?: Partial<LowerGarmentState>;
      shoes?: Partial<ShoesState>;
    }
  | {
      type: 'set_cape';
      targetId?: string;
      enabled: boolean;
      color?: string;
      secondaryColor?: string;
      length?: number;
    }
  | {
      type: 'trigger_ability';
      targetId?: string;
      ability: AbilityKind;
      color?: string;
      targetPosition?: [number, number, number];
      deltaPosition?: [number, number, number];
      height?: number;
      duration?: number;
      opacity?: number;
    }
  | {
      type: 'run_sequence';
      loop?: boolean;
      timeScale?: number;
      steps: TimelineStep[];
    }
  | {
      type: 'spawn_character';
      id: string;
      name: string;
      position: [number, number, number];
      rotationYDeg?: number;
      scale?: number;
      animation?: AnimationName;
      colors?: Partial<CharacterColors>;
      faceExpression?: FaceExpression;
      accessory?: AccessoryKind;
      hair?: Partial<HairState>;
      upperGarment?: Partial<UpperGarmentState>;
      lowerGarment?: Partial<LowerGarmentState>;
      shoes?: Partial<ShoesState>;
      cape?: Partial<CapeState>;
    }
  | {
      type: 'remove_character';
      targetId: string;
    }
  | {
      type: 'set_environment';
      groundMode?: GroundMode;
      groundColor?: string;
      skyColor?: string;
      fogDensity?: number;
      grassDensity?: number;
      lightMood?: LightMood;
      windDirectionDeg?: number;
      windIntensity?: number;
      timeScale?: number;
    }
  | {
      type: 'spawn_prop';
      id: string;
      label?: string;
      kind: PropKind;
      position: [number, number, number];
      rotationYDeg?: number;
      scale?: number;
      color?: string;
      secondaryColor?: string;
      textureImageId?: string;
    }
  | {
      type: 'modify_prop';
      targetId: string;
      position?: [number, number, number];
      deltaPosition?: [number, number, number];
      rotationYDeg?: number;
      scale?: number;
      color?: string;
      secondaryColor?: string;
      textureImageId?: string;
    }
  | {
      type: 'remove_prop';
      targetId: string;
    }
  | {
      type: 'set_camera';
      mode?: CameraControlMode;
      shot?: CameraShot;
      targetId?: string;
      movementMode?: CameraMovementMode;
      distance?: number;
      heightOffset?: number;
      panDelta?: [number, number];
      zoomFactor?: number;
      orbitYawDeg?: number;
      orbitPitchDeg?: number;
      orbitSpeedDeg?: number;
      dollyOffset?: [number, number, number];
      handheldIntensity?: number;
      tracking?: boolean;
      frontTracking?: boolean;
      freePosition?: [number, number, number];
      freeYawDeg?: number;
      freePitchDeg?: number;
    }
  | {
      type: 'reset_scene';
    };

export const DEFAULT_ROBLOX_GRAY = '#727b8a';
export const DEFAULT_STUDIO_GRAY = '#b9bfc8';

const DEFAULT_PROP_COLORS: Record<
  PropKind,
  { primary: string; secondary?: string }
> = {
  bush: { primary: '#4a8b48', secondary: '#346633' },
  tree: { primary: '#3d7c42', secondary: '#6b4d36' },
  rock: { primary: '#7c848f', secondary: '#636a74' },
  crate: { primary: '#9c7349', secondary: '#735130' },
  pillar: { primary: '#cfd4dc', secondary: '#9ea6b2' },
  building: { primary: '#d4d8df', secondary: '#606d80' },
  bench: { primary: '#8c623d', secondary: '#3f4652' },
  lamp: { primary: '#363d48', secondary: '#fde68a' },
  flower_patch: { primary: '#4d924b', secondary: '#e85d75' },
  fence: { primary: '#8f6a47', secondary: '#6e4e32' },
};

const NAMED_COLORS: Record<string, string> = {
  black: '#111827',
  white: '#ffffff',
  red: '#dc2626',
  blue: '#2563eb',
  green: '#16a34a',
  yellow: '#eab308',
  orange: '#ea580c',
  purple: '#9333ea',
  pink: '#ec4899',
  cyan: '#06b6d4',
  gray: '#727b8a',
  grey: '#727b8a',
  brown: '#7c4a2d',
  navy: '#1e3a5f',
  gold: '#eab308',
  silver: '#cbd5e1',
};

/**
 * Parses #rrggbb, #rgb, rgb(r,g,b), or common color names into #rrggbb.
 */
export function normalizeColorHex(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const raw = input.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(raw)) return raw;
  if (/^#[0-9a-f]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
  }
  const rgbMatch = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(
    raw,
  );
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  if (NAMED_COLORS[raw]) return NAMED_COLORS[raw];
  return null;
}

export function createDefaultEye(): EyeFeatureState {
  return {
    visible: true,
    shape: 'pill',
    scleraColor: '#181c22',
    irisColor: '#181c22',
    pupilColor: '#181c22',
    glowIntensity: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };
}

export function createDefaultFace(): FaceState {
  return {
    leftEye: createDefaultEye(),
    rightEye: createDefaultEye(),
    eyebrows: {
      visible: false,
      style: 'neutral',
      color: '#181c22',
      thickness: 1,
      offsetY: 0,
      tiltDeg: 0,
    },
    nose: {
      visible: false,
      style: 'none',
      scale: 1,
      offsetY: 0,
    },
    mouth: {
      visible: true,
      style: 'smile',
      color: '#181c22',
      scale: 1,
      offsetY: 0,
    },
    facialLines: [],
  };
}

export function createDefaultProportions(): CharacterProportions {
  return {
    headScale: [1, 1, 1],
    torsoScale: [1, 1, 1],
    armScale: [1, 1, 1],
    legScale: [1, 1, 1],
    handScale: 1,
    footScale: 1,
  };
}

export function createDefaultHair(): HairState {
  return {
    style: 'none',
    color: '#2c221e',
    volume: 1,
    length: 1,
    partSide: 'center',
  };
}

export function createDefaultUpperGarment(): UpperGarmentState {
  return {
    kind: 'none',
    color: '#f3f4f6',
    sleeveLength: 'short',
    fit: 'fitted',
    pattern: 'solid',
    graphicScale: 0.72,
  };
}

export function createDefaultLowerGarment(): LowerGarmentState {
  return {
    kind: 'none',
    color: '#334155',
    fit: 'fitted',
    pattern: 'solid',
  };
}

export function createDefaultShoes(): ShoesState {
  return {
    kind: 'none',
    color: '#1f2937',
    soleColor: '#f8fafc',
  };
}

export function createDefaultCape(): CapeState {
  return {
    enabled: false,
    color: '#b91c1c',
    length: 1,
  };
}

export function createDefaultAura(): CharacterAuraState {
  return {
    enabled: false,
    kind: 'charge',
    color: '#38bdf8',
    intensity: 1,
  };
}

export function createInitialSceneState(): SceneState {
  return {
    environment: {
      groundMode: 'flat_gray',
      groundColor: DEFAULT_STUDIO_GRAY,
      skyColor: DEFAULT_STUDIO_GRAY,
      fogDensity: 0.011,
      grassDensity: 0,
      lightMood: 'neutral',
      windDirectionDeg: 0,
      windIntensity: 0,
      timeScale: 1,
    },
    characters: [
      {
        id: 'main',
        name: 'Character',
        position: [0, 0, 0],
        rotationYDeg: 0,
        scale: 1,
        animation: 'idle',
        animationSpeed: 1,
        opacity: 1,
        headShape: 'classic',
        proportions: createDefaultProportions(),
        colors: {
          head: DEFAULT_ROBLOX_GRAY,
          torso: DEFAULT_ROBLOX_GRAY,
          leftArm: DEFAULT_ROBLOX_GRAY,
          rightArm: DEFAULT_ROBLOX_GRAY,
          leftLeg: DEFAULT_ROBLOX_GRAY,
          rightLeg: DEFAULT_ROBLOX_GRAY,
          leftHand: DEFAULT_ROBLOX_GRAY,
          rightHand: DEFAULT_ROBLOX_GRAY,
          leftFoot: DEFAULT_ROBLOX_GRAY,
          rightFoot: DEFAULT_ROBLOX_GRAY,
        },
        faceExpression: 'smile',
        face: createDefaultFace(),
        accessory: 'none',
        hair: createDefaultHair(),
        upperGarment: createDefaultUpperGarment(),
        lowerGarment: createDefaultLowerGarment(),
        shoes: createDefaultShoes(),
        cape: createDefaultCape(),
        aura: createDefaultAura(),
      },
    ],
    props: [],
    camera: {
      mode: 'target',
      shot: 'default',
      targetId: 'main',
      movementMode: 'static',
      tracking: false,
      frontTracking: false,
      nonce: 0,
    },
    timeline: {
      active: false,
      loop: false,
      totalDuration: 0,
      steps: [],
      nonce: 0,
    },
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function resolveCharacterIndex(
  characters: CharacterState[],
  targetId?: string,
): number {
  if (characters.length === 0) return -1;
  if (!targetId) return 0;
  const trimmed = targetId.trim().toLowerCase();
  const exact = characters.findIndex(
    (c) => c.id.toLowerCase() === trimmed || c.name.toLowerCase() === trimmed,
  );
  if (exact >= 0) return exact;
  if (/\b(?:2|two|second)\b/.test(trimmed) && characters.length >= 2) return 1;
  if (/\b(?:3|three|third)\b/.test(trimmed) && characters.length >= 3) return 2;
  if (/\b(?:4|four|fourth)\b/.test(trimmed) && characters.length >= 4) return 3;
  return 0;
}

function defaultSleeveForKind(
  kind: UpperGarmentKind,
): 'short' | 'long' | 'sleeveless' {
  if (kind === 'tshirt') return 'short';
  if (kind === 'tank' || kind === 'vest') return 'sleeveless';
  if (
    kind === 'shirt' ||
    kind === 'hoodie' ||
    kind === 'jacket' ||
    kind === 'tracksuit_jacket' ||
    kind === 'varsity_jacket' ||
    kind === 'sweater' ||
    kind === 'coat'
  ) {
    return 'long';
  }
  return 'short';
}

/**
 * Coordinates multi-feature facial expressions (eyes + eyebrows + mouth) cleanly
 * while preserving user-customized colors or custom eye/mouth overrides when possible.
 */
export function applyExpressionPresetToFace(
  face: FaceState,
  expression: FaceExpression,
) {
  const preserveEyeShapeIfCustom = (eye: EyeFeatureState, next: EyeShape) => {
    eye.visible = true;
    eye.shape = next;
  };

  switch (expression) {
    case 'smile':
      preserveEyeShapeIfCustom(face.leftEye, 'pill');
      preserveEyeShapeIfCustom(face.rightEye, 'pill');
      face.eyebrows.visible = false;
      face.eyebrows.style = 'neutral';
      face.eyebrows.tiltDeg = 0;
      face.mouth.visible = true;
      face.mouth.style = 'smile';
      break;
    case 'happy':
      preserveEyeShapeIfCustom(face.leftEye, 'happy_arc');
      preserveEyeShapeIfCustom(face.rightEye, 'happy_arc');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'raised';
      face.eyebrows.tiltDeg = 0;
      face.mouth.visible = true;
      face.mouth.style = 'happy';
      break;
    case 'neutral':
      preserveEyeShapeIfCustom(face.leftEye, 'pill');
      preserveEyeShapeIfCustom(face.rightEye, 'pill');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'neutral';
      face.eyebrows.tiltDeg = 0;
      face.mouth.visible = true;
      face.mouth.style = 'neutral';
      break;
    case 'serious':
      preserveEyeShapeIfCustom(face.leftEye, 'narrow');
      preserveEyeShapeIfCustom(face.rightEye, 'narrow');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'thick';
      face.eyebrows.tiltDeg = -6;
      face.mouth.visible = true;
      face.mouth.style = 'neutral';
      break;
    case 'angry':
      preserveEyeShapeIfCustom(face.leftEye, 'narrow');
      preserveEyeShapeIfCustom(face.rightEye, 'narrow');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'angry';
      face.eyebrows.tiltDeg = -22;
      face.mouth.visible = true;
      face.mouth.style = 'angry';
      break;
    case 'sad':
      preserveEyeShapeIfCustom(face.leftEye, 'round');
      preserveEyeShapeIfCustom(face.rightEye, 'round');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'sad';
      face.eyebrows.tiltDeg = 16;
      face.mouth.visible = true;
      face.mouth.style = 'sad';
      break;
    case 'surprised':
      preserveEyeShapeIfCustom(face.leftEye, 'round');
      preserveEyeShapeIfCustom(face.rightEye, 'round');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'raised';
      face.eyebrows.offsetY = 0.04;
      face.mouth.visible = true;
      face.mouth.style = 'surprised';
      break;
    case 'confused':
      preserveEyeShapeIfCustom(face.leftEye, 'round');
      preserveEyeShapeIfCustom(face.rightEye, 'narrow');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'raised';
      face.eyebrows.tiltDeg = 12;
      face.mouth.visible = true;
      face.mouth.style = 'smirk';
      break;
    case 'wink':
      preserveEyeShapeIfCustom(face.leftEye, 'pill');
      preserveEyeShapeIfCustom(face.rightEye, 'wink');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'raised';
      face.mouth.visible = true;
      face.mouth.style = 'smile';
      break;
    case 'closed':
      preserveEyeShapeIfCustom(face.leftEye, 'closed');
      preserveEyeShapeIfCustom(face.rightEye, 'closed');
      face.eyebrows.visible = true;
      face.eyebrows.style = 'neutral';
      face.mouth.visible = true;
      face.mouth.style = 'neutral';
      break;
  }
}

function patchEyeFeature(
  eye: EyeFeatureState,
  patch: Partial<EyeFeatureState>,
) {
  if (typeof patch.visible === 'boolean') eye.visible = patch.visible;
  if (patch.shape) eye.shape = patch.shape;

  const sclera = normalizeColorHex(patch.scleraColor);
  const iris = normalizeColorHex(patch.irisColor);
  const pupil = normalizeColorHex(patch.pupilColor);
  const glow = normalizeColorHex(patch.glowColor);
  const pulse = normalizeColorHex(patch.glowPulseToColor);

  if (sclera) eye.scleraColor = sclera;
  if (iris) eye.irisColor = iris;
  if (pupil) eye.pupilColor = pupil;
  if (patch.glowColor === '') {
    eye.glowColor = undefined;
  } else if (glow) {
    eye.glowColor = glow;
  }
  if (patch.glowPulseToColor === '') {
    eye.glowPulseToColor = undefined;
  } else if (pulse) {
    eye.glowPulseToColor = pulse;
  }
  if (typeof patch.glowIntensity === 'number' && Number.isFinite(patch.glowIntensity)) {
    eye.glowIntensity = clamp(patch.glowIntensity, 0, 5);
  }
  if (typeof patch.scale === 'number' && Number.isFinite(patch.scale)) {
    eye.scale = clamp(patch.scale, 0.35, 2.2);
  }
  if (typeof patch.widthScale === 'number' && Number.isFinite(patch.widthScale)) {
    eye.widthScale = clamp(patch.widthScale, 0.4, 2.0);
  }
  if (typeof patch.heightScale === 'number' && Number.isFinite(patch.heightScale)) {
    eye.heightScale = clamp(patch.heightScale, 0.25, 2.0);
  }
  if (typeof patch.tiltDeg === 'number' && Number.isFinite(patch.tiltDeg)) {
    eye.tiltDeg = clamp(patch.tiltDeg, -45, 45);
  }
  if (typeof patch.irisScale === 'number' && Number.isFinite(patch.irisScale)) {
    eye.irisScale = clamp(patch.irisScale, 0.4, 1.8);
  }
  if (typeof patch.irisOffsetX === 'number' && Number.isFinite(patch.irisOffsetX)) {
    eye.irisOffsetX = clamp(patch.irisOffsetX, -0.6, 0.6);
  }
  if (typeof patch.irisOffsetY === 'number' && Number.isFinite(patch.irisOffsetY)) {
    eye.irisOffsetY = clamp(patch.irisOffsetY, -0.6, 0.6);
  }
  if (patch.eyelidStyle) eye.eyelidStyle = patch.eyelidStyle;
  const eyelidCol = normalizeColorHex(patch.eyelidColor);
  if (eyelidCol) eye.eyelidColor = eyelidCol;
  if (typeof patch.lowerLidOpacity === 'number' && Number.isFinite(patch.lowerLidOpacity)) {
    eye.lowerLidOpacity = clamp(patch.lowerLidOpacity, 0, 1);
  }
  if (typeof patch.offsetX === 'number' && Number.isFinite(patch.offsetX)) {
    eye.offsetX = clamp(patch.offsetX, -0.25, 0.25);
  }
  if (typeof patch.offsetY === 'number' && Number.isFinite(patch.offsetY)) {
    eye.offsetY = clamp(patch.offsetY, -0.25, 0.25);
  }
  if (patch.customImageId !== undefined) {
    eye.customImageId = patch.customImageId || undefined;
  }
}

function normalizeFacialLine(
  raw: FacialLineFeature,
  idx: number,
): FacialLineFeature {
  return {
    id: raw.id || `line_${idx + 1}`,
    kind: raw.kind || 'cheek_line',
    side: raw.side,
    x: typeof raw.x === 'number' && Number.isFinite(raw.x) ? clamp(raw.x, -1, 1) : undefined,
    y: typeof raw.y === 'number' && Number.isFinite(raw.y) ? clamp(raw.y, -1, 1) : undefined,
    length:
      typeof raw.length === 'number' && Number.isFinite(raw.length)
        ? clamp(raw.length, 0.08, 1.4)
        : undefined,
    angleDeg:
      typeof raw.angleDeg === 'number' && Number.isFinite(raw.angleDeg)
        ? clamp(raw.angleDeg, -180, 180)
        : undefined,
    curve:
      typeof raw.curve === 'number' && Number.isFinite(raw.curve)
        ? clamp(raw.curve, -0.8, 0.8)
        : undefined,
    thickness:
      typeof raw.thickness === 'number' && Number.isFinite(raw.thickness)
        ? clamp(raw.thickness, 0.3, 3.0)
        : undefined,
    tapered: typeof raw.tapered === 'boolean' ? raw.tapered : undefined,
    color: normalizeColorHex(raw.color) ?? undefined,
    opacity:
      typeof raw.opacity === 'number' && Number.isFinite(raw.opacity)
        ? clamp(raw.opacity, 0.1, 1.0)
        : undefined,
    points: Array.isArray(raw.points)
      ? raw.points
          .filter((p) => Array.isArray(p) && p.length >= 2)
          .map((p) => [clamp(Number(p[0]) || 0, -1, 1), clamp(Number(p[1]) || 0, -1, 1)])
      : undefined,
  };
}

function clonePanel(p: GarmentPanelSpec): GarmentPanelSpec {
  return { ...p };
}

function cloneTrimLine(t: GarmentTrimLineSpec): GarmentTrimLineSpec {
  return { ...t };
}

function clonePatch(p: GarmentPatchSpec): GarmentPatchSpec {
  return {
    ...p,
    cropRect: p.cropRect ? ([...p.cropRect] as [number, number, number, number]) : undefined,
  };
}

function cloneCharacter(c: CharacterState): CharacterState {
  return {
    ...c,
    position: [...c.position] as [number, number, number],
    proportions: {
      headScale: [...c.proportions.headScale] as [number, number, number],
      torsoScale: [...c.proportions.torsoScale] as [number, number, number],
      armScale: [...c.proportions.armScale] as [number, number, number],
      legScale: [...c.proportions.legScale] as [number, number, number],
      handScale: c.proportions.handScale,
      footScale: c.proportions.footScale,
    },
    colors: { ...c.colors },
    face: {
      leftEye: { ...c.face.leftEye },
      rightEye: { ...c.face.rightEye },
      eyebrows: { ...c.face.eyebrows },
      nose: { ...c.face.nose },
      mouth: { ...c.face.mouth },
      facialLines: (c.face.facialLines ?? []).map((l) => ({
        ...l,
        points: l.points ? l.points.map((pt) => [...pt] as [number, number]) : undefined,
      })),
      fullFaceImageId: c.face.fullFaceImageId,
      fullFaceCropRect: c.face.fullFaceCropRect
        ? ([...c.face.fullFaceCropRect] as [number, number, number, number])
        : undefined,
      fullFaceScale: c.face.fullFaceScale,
      fullFaceWidthScale: c.face.fullFaceWidthScale,
      fullFaceHeightScale: c.face.fullFaceHeightScale,
      fullFaceOffsetX: c.face.fullFaceOffsetX,
      fullFaceOffsetY: c.face.fullFaceOffsetY,
      fullFaceRotationDeg: c.face.fullFaceRotationDeg,
      fullFaceOpacity: c.face.fullFaceOpacity,
      fullFaceRemoveBackground: c.face.fullFaceRemoveBackground,
      fullFaceReplaceMode: c.face.fullFaceReplaceMode,
    },
    hair: { ...c.hair },
    upperGarment: {
      ...c.upperGarment,
      panels: c.upperGarment.panels?.map(clonePanel),
      trimLines: c.upperGarment.trimLines?.map(cloneTrimLine),
      patches: c.upperGarment.patches?.map(clonePatch),
      frontGraphicCropRect: c.upperGarment.frontGraphicCropRect
        ? ([...c.upperGarment.frontGraphicCropRect] as [number, number, number, number])
        : undefined,
    },
    lowerGarment: {
      ...c.lowerGarment,
      panels: c.lowerGarment.panels?.map(clonePanel),
      trimLines: c.lowerGarment.trimLines?.map(cloneTrimLine),
      patches: c.lowerGarment.patches?.map(clonePatch),
    },
    shoes: { ...c.shoes },
    cape: { ...c.cape },
    aura: { ...c.aura },
  };
}

export function applyOperationsToState(
  prevState: SceneState,
  operations: SceneOperation[],
): SceneState {
  let state: SceneState = {
    environment: { ...prevState.environment },
    characters: prevState.characters.map(cloneCharacter),
    props: prevState.props.map((p) => ({
      ...p,
      position: [...p.position] as [number, number, number],
    })),
    camera: {
      ...prevState.camera,
      panDelta: prevState.camera.panDelta
        ? ([...prevState.camera.panDelta] as [number, number])
        : undefined,
      dollyOffset: prevState.camera.dollyOffset
        ? ([...prevState.camera.dollyOffset] as [number, number, number])
        : undefined,
      freePosition: prevState.camera.freePosition
        ? ([...prevState.camera.freePosition] as [number, number, number])
        : undefined,
    },
    timeline: {
      ...prevState.timeline,
      steps: prevState.timeline.steps.map((s) => ({
        ...s,
        moveTo: s.moveTo ? ([...s.moveTo] as [number, number, number]) : undefined,
        deltaPosition: s.deltaPosition
          ? ([...s.deltaPosition] as [number, number, number])
          : undefined,
        camera: s.camera
          ? {
              ...s.camera,
              panDelta: s.camera.panDelta
                ? ([...s.camera.panDelta] as [number, number])
                : undefined,
              dollyOffset: s.camera.dollyOffset
                ? ([...s.camera.dollyOffset] as [number, number, number])
                : undefined,
            }
          : undefined,
      })),
    },
  };

  for (const op of operations) {
    switch (op.type) {
      case 'reset_scene': {
        state = createInitialSceneState();
        state.camera.nonce = prevState.camera.nonce + 1;
        state.timeline.nonce = prevState.timeline.nonce + 1;
        break;
      }

      case 'set_animation': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          state.characters[idx].animation = op.animation;
          if (typeof op.speed === 'number' && Number.isFinite(op.speed)) {
            state.characters[idx].animationSpeed = clamp(op.speed, 0.15, 4.0);
          }
        }
        break;
      }

      case 'transform_character': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const ch = state.characters[idx];
          if (op.position) {
            ch.position = [
              clamp(op.position[0], -80, 80),
              clamp(op.position[1], 0, 50),
              clamp(op.position[2], -80, 80),
            ];
          }
          if (op.deltaPosition) {
            ch.position = [
              clamp(ch.position[0] + op.deltaPosition[0], -80, 80),
              clamp(ch.position[1] + op.deltaPosition[1], 0, 50),
              clamp(ch.position[2] + op.deltaPosition[2], -80, 80),
            ];
          }
          if (
            typeof op.rotationYDeg === 'number' &&
            Number.isFinite(op.rotationYDeg)
          ) {
            ch.rotationYDeg = op.rotationYDeg;
          }
          if (
            typeof op.deltaRotationYDeg === 'number' &&
            Number.isFinite(op.deltaRotationYDeg)
          ) {
            ch.rotationYDeg += op.deltaRotationYDeg;
          }
          if (typeof op.scale === 'number' && Number.isFinite(op.scale)) {
            ch.scale = clamp(op.scale, 0.3, 3.0);
          }
        }
        break;
      }

      case 'style_character': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const ch = state.characters[idx];
          const allHex = normalizeColorHex(op.allColor);
          if (allHex) {
            ch.colors = {
              head: allHex,
              torso: allHex,
              leftArm: allHex,
              rightArm: allHex,
              leftLeg: allHex,
              rightLeg: allHex,
              leftHand: allHex,
              rightHand: allHex,
              leftFoot: allHex,
              rightFoot: allHex,
            };
          }
          const headHex = normalizeColorHex(op.headColor);
          const torsoHex = normalizeColorHex(op.torsoColor);
          const lArmHex = normalizeColorHex(op.leftArmColor);
          const rArmHex = normalizeColorHex(op.rightArmColor);
          const lLegHex = normalizeColorHex(op.leftLegColor);
          const rLegHex = normalizeColorHex(op.rightLegColor);
          const lHandHex = normalizeColorHex(op.leftHandColor);
          const rHandHex = normalizeColorHex(op.rightHandColor);
          const lFootHex = normalizeColorHex(op.leftFootColor);
          const rFootHex = normalizeColorHex(op.rightFootColor);

          if (headHex) ch.colors.head = headHex;
          if (torsoHex) ch.colors.torso = torsoHex;
          if (lArmHex) {
            ch.colors.leftArm = lArmHex;
            if (!lHandHex) ch.colors.leftHand = lArmHex;
          }
          if (rArmHex) {
            ch.colors.rightArm = rArmHex;
            if (!rHandHex) ch.colors.rightHand = rArmHex;
          }
          if (lLegHex) {
            ch.colors.leftLeg = lLegHex;
            if (!lFootHex) ch.colors.leftFoot = lLegHex;
          }
          if (rLegHex) {
            ch.colors.rightLeg = rLegHex;
            if (!rFootHex) ch.colors.rightFoot = rLegHex;
          }
          if (lHandHex) ch.colors.leftHand = lHandHex;
          if (rHandHex) ch.colors.rightHand = rHandHex;
          if (lFootHex) ch.colors.leftFoot = lFootHex;
          if (rFootHex) ch.colors.rightFoot = rFootHex;

          if (op.faceExpression) {
            ch.faceExpression = op.faceExpression;
            applyExpressionPresetToFace(ch.face, op.faceExpression);
          }
          if (op.accessory) ch.accessory = op.accessory;
        }
        break;
      }

      case 'set_body': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const ch = state.characters[idx];
          if (op.headShape) ch.headShape = op.headShape;
          if (typeof op.opacity === 'number' && Number.isFinite(op.opacity)) {
            ch.opacity = clamp(op.opacity, 0.04, 1);
          }
          if (op.proportions) {
            const p = op.proportions;
            const clampVec = (v: unknown): [number, number, number] | null => {
              if (!Array.isArray(v) || v.length < 3) return null;
              return [
                clamp(Number(v[0]) || 1, 0.5, 2.0),
                clamp(Number(v[1]) || 1, 0.5, 2.0),
                clamp(Number(v[2]) || 1, 0.5, 2.0),
              ];
            };
            const hs = clampVec(p.headScale);
            const ts = clampVec(p.torsoScale);
            const as = clampVec(p.armScale);
            const ls = clampVec(p.legScale);
            if (hs) ch.proportions.headScale = hs;
            if (ts) ch.proportions.torsoScale = ts;
            if (as) ch.proportions.armScale = as;
            if (ls) ch.proportions.legScale = ls;
            if (typeof p.handScale === 'number' && Number.isFinite(p.handScale)) {
              ch.proportions.handScale = clamp(p.handScale, 0.6, 1.8);
            }
            if (typeof p.footScale === 'number' && Number.isFinite(p.footScale)) {
              ch.proportions.footScale = clamp(p.footScale, 0.6, 1.8);
            }
          }
          if (op.colors) {
            const c = op.colors;
            const allHex = normalizeColorHex(c.all);
            if (allHex) {
              ch.colors = {
                head: allHex,
                torso: allHex,
                leftArm: allHex,
                rightArm: allHex,
                leftLeg: allHex,
                rightLeg: allHex,
                leftHand: allHex,
                rightHand: allHex,
                leftFoot: allHex,
                rightFoot: allHex,
              };
            }
            const setIf = (k: keyof CharacterColors, val: unknown) => {
              const hex = normalizeColorHex(val);
              if (hex) ch.colors[k] = hex;
            };
            setIf('head', c.head);
            setIf('torso', c.torso);
            const la = normalizeColorHex(c.leftArm);
            if (la) {
              ch.colors.leftArm = la;
              if (!c.leftHand) ch.colors.leftHand = la;
            }
            const ra = normalizeColorHex(c.rightArm);
            if (ra) {
              ch.colors.rightArm = ra;
              if (!c.rightHand) ch.colors.rightHand = ra;
            }
            const ll = normalizeColorHex(c.leftLeg);
            if (ll) {
              ch.colors.leftLeg = ll;
              if (!c.leftFoot) ch.colors.leftFoot = ll;
            }
            const rl = normalizeColorHex(c.rightLeg);
            if (rl) {
              ch.colors.rightLeg = rl;
              if (!c.rightFoot) ch.colors.rightFoot = rl;
            }
            setIf('leftHand', c.leftHand);
            setIf('rightHand', c.rightHand);
            setIf('leftFoot', c.leftFoot);
            setIf('rightFoot', c.rightFoot);
          }
        }
        break;
      }

      case 'set_face': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const ch = state.characters[idx];
          if (op.expression) {
            ch.faceExpression = op.expression;
            applyExpressionPresetToFace(ch.face, op.expression);
          }
          if (op.bothEyes) {
            patchEyeFeature(ch.face.leftEye, op.bothEyes);
            patchEyeFeature(ch.face.rightEye, op.bothEyes);
          }
          if (op.leftEye) patchEyeFeature(ch.face.leftEye, op.leftEye);
          if (op.rightEye) patchEyeFeature(ch.face.rightEye, op.rightEye);
          if (op.eyebrows) {
            const eb = op.eyebrows;
            if (typeof eb.visible === 'boolean') ch.face.eyebrows.visible = eb.visible;
            if (eb.style) {
              ch.face.eyebrows.style = eb.style;
              if (eb.style === 'none') ch.face.eyebrows.visible = false;
              else if (eb.visible === undefined) ch.face.eyebrows.visible = true;
            }
            const col = normalizeColorHex(eb.color);
            if (col) ch.face.eyebrows.color = col;
            if (typeof eb.thickness === 'number' && Number.isFinite(eb.thickness)) {
              ch.face.eyebrows.thickness = clamp(eb.thickness, 0.4, 2.5);
            }
            if (typeof eb.widthScale === 'number' && Number.isFinite(eb.widthScale)) {
              ch.face.eyebrows.widthScale = clamp(eb.widthScale, 0.5, 1.8);
            }
            if (typeof eb.leftWidthScale === 'number' && Number.isFinite(eb.leftWidthScale)) {
              ch.face.eyebrows.leftWidthScale = clamp(eb.leftWidthScale, 0.5, 1.8);
            }
            if (typeof eb.rightWidthScale === 'number' && Number.isFinite(eb.rightWidthScale)) {
              ch.face.eyebrows.rightWidthScale = clamp(eb.rightWidthScale, 0.5, 1.8);
            }
            if (typeof eb.spacing === 'number' && Number.isFinite(eb.spacing)) {
              ch.face.eyebrows.spacing = clamp(eb.spacing, -0.25, 0.25);
            }
            if (typeof eb.arch === 'number' && Number.isFinite(eb.arch)) {
              ch.face.eyebrows.arch = clamp(eb.arch, -0.6, 0.8);
            }
            if (typeof eb.leftArch === 'number' && Number.isFinite(eb.leftArch)) {
              ch.face.eyebrows.leftArch = clamp(eb.leftArch, -0.6, 0.8);
            }
            if (typeof eb.rightArch === 'number' && Number.isFinite(eb.rightArch)) {
              ch.face.eyebrows.rightArch = clamp(eb.rightArch, -0.6, 0.8);
            }
            if (typeof eb.offsetY === 'number' && Number.isFinite(eb.offsetY)) {
              ch.face.eyebrows.offsetY = clamp(eb.offsetY, -0.2, 0.2);
            }
            if (typeof eb.tiltDeg === 'number' && Number.isFinite(eb.tiltDeg)) {
              ch.face.eyebrows.tiltDeg = clamp(eb.tiltDeg, -45, 45);
            }
            if (typeof eb.leftTiltDeg === 'number' && Number.isFinite(eb.leftTiltDeg)) {
              ch.face.eyebrows.leftTiltDeg = clamp(eb.leftTiltDeg, -45, 45);
            }
            if (typeof eb.rightTiltDeg === 'number' && Number.isFinite(eb.rightTiltDeg)) {
              ch.face.eyebrows.rightTiltDeg = clamp(eb.rightTiltDeg, -45, 45);
            }
            if (typeof eb.leftOffsetX === 'number' && Number.isFinite(eb.leftOffsetX)) {
              ch.face.eyebrows.leftOffsetX = clamp(eb.leftOffsetX, -0.2, 0.2);
            }
            if (typeof eb.rightOffsetX === 'number' && Number.isFinite(eb.rightOffsetX)) {
              ch.face.eyebrows.rightOffsetX = clamp(eb.rightOffsetX, -0.2, 0.2);
            }
            if (typeof eb.leftOffsetY === 'number' && Number.isFinite(eb.leftOffsetY)) {
              ch.face.eyebrows.leftOffsetY = clamp(eb.leftOffsetY, -0.2, 0.2);
            }
            if (typeof eb.rightOffsetY === 'number' && Number.isFinite(eb.rightOffsetY)) {
              ch.face.eyebrows.rightOffsetY = clamp(eb.rightOffsetY, -0.2, 0.2);
            }
            if (eb.customImageId !== undefined) {
              ch.face.eyebrows.customImageId = eb.customImageId || undefined;
            }
          }
          if (op.nose) {
            const n = op.nose;
            if (typeof n.visible === 'boolean') ch.face.nose.visible = n.visible;
            if (n.style) {
              ch.face.nose.style = n.style;
              if (n.style === 'none') ch.face.nose.visible = false;
              else if (n.visible === undefined) ch.face.nose.visible = true;
            }
            const col = normalizeColorHex(n.color);
            if (col) ch.face.nose.color = col;
            if (typeof n.scale === 'number' && Number.isFinite(n.scale)) {
              ch.face.nose.scale = clamp(n.scale, 0.4, 2.2);
            }
            if (typeof n.offsetY === 'number' && Number.isFinite(n.offsetY)) {
              ch.face.nose.offsetY = clamp(n.offsetY, -0.2, 0.2);
            }
            if (n.customImageId !== undefined) {
              ch.face.nose.customImageId = n.customImageId || undefined;
            }
          }
          if (op.mouth) {
            const m = op.mouth;
            if (typeof m.visible === 'boolean') ch.face.mouth.visible = m.visible;
            if (m.style) {
              ch.face.mouth.style = m.style;
              if (m.style === 'none') ch.face.mouth.visible = false;
              else if (m.visible === undefined) ch.face.mouth.visible = true;
            }
            const col = normalizeColorHex(m.color);
            if (col) ch.face.mouth.color = col;
            if (typeof m.scale === 'number' && Number.isFinite(m.scale)) {
              ch.face.mouth.scale = clamp(m.scale, 0.4, 2.2);
            }
            if (typeof m.widthScale === 'number' && Number.isFinite(m.widthScale)) {
              ch.face.mouth.widthScale = clamp(m.widthScale, 0.5, 1.8);
            }
            if (typeof m.thickness === 'number' && Number.isFinite(m.thickness)) {
              ch.face.mouth.thickness = clamp(m.thickness, 0.4, 2.2);
            }
            if (typeof m.tiltDeg === 'number' && Number.isFinite(m.tiltDeg)) {
              ch.face.mouth.tiltDeg = clamp(m.tiltDeg, -30, 30);
            }
            if (typeof m.curve === 'number' && Number.isFinite(m.curve)) {
              ch.face.mouth.curve = clamp(m.curve, -1, 1);
            }
            if (m.side === 'left' || m.side === 'right') {
              ch.face.mouth.side = m.side;
            }
            if (typeof m.teethVisible === 'boolean') {
              ch.face.mouth.teethVisible = m.teethVisible;
            }
            if (typeof m.offsetX === 'number' && Number.isFinite(m.offsetX)) {
              ch.face.mouth.offsetX = clamp(m.offsetX, -0.25, 0.25);
            }
            if (typeof m.offsetY === 'number' && Number.isFinite(m.offsetY)) {
              ch.face.mouth.offsetY = clamp(m.offsetY, -0.2, 0.2);
            }
            if (m.customImageId !== undefined) {
              ch.face.mouth.customImageId = m.customImageId || undefined;
            }
          }
          if (op.clearFacialLines) {
            ch.face.facialLines = [];
          }
          if (Array.isArray(op.facialLines)) {
            ch.face.facialLines = op.facialLines.map(normalizeFacialLine);
          } else if (Array.isArray(op.addFacialLines)) {
            const existing = ch.face.facialLines ?? [];
            const added = op.addFacialLines.map((l, i) =>
              normalizeFacialLine(l, existing.length + i),
            );
            ch.face.facialLines = [...existing, ...added];
          }
          if (op.fullFaceImageId !== undefined) {
            if (op.fullFaceImageId) {
              ch.face.fullFaceImageId = op.fullFaceImageId;
              if (op.fullFaceReplaceMode !== undefined) {
                ch.face.fullFaceReplaceMode = op.fullFaceReplaceMode;
              } else if (ch.face.fullFaceReplaceMode === undefined) {
                ch.face.fullFaceReplaceMode = true;
              }
            } else {
              ch.face.fullFaceImageId = undefined;
              ch.face.fullFaceCropRect = undefined;
              ch.face.fullFaceReplaceMode = false;
            }
          }
          if (Array.isArray(op.fullFaceCropRect) && op.fullFaceCropRect.length >= 4) {
            ch.face.fullFaceCropRect = [
              clamp(Number(op.fullFaceCropRect[0]) || 0, 0, 1),
              clamp(Number(op.fullFaceCropRect[1]) || 0, 0, 1),
              clamp(Number(op.fullFaceCropRect[2]) || 1, 0.05, 1),
              clamp(Number(op.fullFaceCropRect[3]) || 1, 0.05, 1),
            ];
          }
          if (typeof op.fullFaceScale === 'number' && Number.isFinite(op.fullFaceScale)) {
            ch.face.fullFaceScale = clamp(op.fullFaceScale, 0.3, 2.0);
          }
          if (typeof op.fullFaceWidthScale === 'number' && Number.isFinite(op.fullFaceWidthScale)) {
            ch.face.fullFaceWidthScale = clamp(op.fullFaceWidthScale, 0.35, 2.0);
          }
          if (typeof op.fullFaceHeightScale === 'number' && Number.isFinite(op.fullFaceHeightScale)) {
            ch.face.fullFaceHeightScale = clamp(op.fullFaceHeightScale, 0.35, 2.0);
          }
          if (typeof op.fullFaceOffsetX === 'number' && Number.isFinite(op.fullFaceOffsetX)) {
            ch.face.fullFaceOffsetX = clamp(op.fullFaceOffsetX, -0.45, 0.45);
          }
          if (typeof op.fullFaceOffsetY === 'number' && Number.isFinite(op.fullFaceOffsetY)) {
            ch.face.fullFaceOffsetY = clamp(op.fullFaceOffsetY, -0.45, 0.45);
          }
          if (typeof op.fullFaceRotationDeg === 'number' && Number.isFinite(op.fullFaceRotationDeg)) {
            ch.face.fullFaceRotationDeg = clamp(op.fullFaceRotationDeg, -45, 45);
          }
          if (typeof op.fullFaceOpacity === 'number' && Number.isFinite(op.fullFaceOpacity)) {
            ch.face.fullFaceOpacity = clamp(op.fullFaceOpacity, 0, 1);
          }
          if (typeof op.fullFaceRemoveBackground === 'boolean') {
            ch.face.fullFaceRemoveBackground = op.fullFaceRemoveBackground;
          }
          if (typeof op.fullFaceReplaceMode === 'boolean') {
            ch.face.fullFaceReplaceMode = op.fullFaceReplaceMode;
          }
        }
        break;
      }

      case 'set_hair': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const hair = state.characters[idx].hair;
          if (op.style) hair.style = op.style;
          else if (hair.style === 'none') hair.style = 'short_spiky';
          const col = normalizeColorHex(op.color);
          const hi = normalizeColorHex(op.highlightColor);
          const root = normalizeColorHex(op.rootColor);
          if (col) hair.color = col;
          if (hi) hair.highlightColor = hi;
          if (root) hair.rootColor = root;
          if (typeof op.volume === 'number' && Number.isFinite(op.volume)) {
            hair.volume = clamp(op.volume, 0.7, 1.5);
          }
          if (typeof op.length === 'number' && Number.isFinite(op.length)) {
            hair.length = clamp(op.length, 0.65, 1.6);
          }
          if (op.partSide) hair.partSide = op.partSide;
          if (op.sweepDirection) hair.sweepDirection = op.sweepDirection;
          if (typeof op.spikiness === 'number' && Number.isFinite(op.spikiness)) {
            hair.spikiness = clamp(op.spikiness, 0, 1.6);
          }
          if (op.bangsStyle) hair.bangsStyle = op.bangsStyle;
          if (typeof op.fadeSides === 'boolean') hair.fadeSides = op.fadeSides;
          if (typeof op.crownLift === 'number' && Number.isFinite(op.crownLift)) {
            hair.crownLift = clamp(op.crownLift, 0, 1.8);
          }
          if (op.hairlineShape) hair.hairlineShape = op.hairlineShape;
        }
        break;
      }

      case 'set_clothing': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const ch = state.characters[idx];
          if (op.upper) {
            const u = op.upper;
            if (u.kind) {
              ch.upperGarment.kind = u.kind;
              if (!u.sleeveLength) {
                ch.upperGarment.sleeveLength = defaultSleeveForKind(u.kind);
              }
            } else if (ch.upperGarment.kind === 'none') {
              ch.upperGarment.kind = 'tshirt';
            }
            const c1 = normalizeColorHex(u.color);
            const c2 = normalizeColorHex(u.secondaryColor);
            const zipC = normalizeColorHex(u.zipperColor);
            const trimC = normalizeColorHex(u.trimColor);
            const cuffC = normalizeColorHex(u.cuffColor);
            const hemC = normalizeColorHex(u.hemColor);
            if (c1) ch.upperGarment.color = c1;
            if (c2) ch.upperGarment.secondaryColor = c2;
            if (zipC) ch.upperGarment.zipperColor = zipC;
            if (trimC) ch.upperGarment.trimColor = trimC;
            if (cuffC) ch.upperGarment.cuffColor = cuffC;
            if (hemC) ch.upperGarment.hemColor = hemC;
            if (u.sleeveLength) ch.upperGarment.sleeveLength = u.sleeveLength;
            if (u.fit) ch.upperGarment.fit = u.fit;
            if (u.pattern) ch.upperGarment.pattern = u.pattern;
            if (u.collarStyle) ch.upperGarment.collarStyle = u.collarStyle;
            if (u.closure) ch.upperGarment.closure = u.closure;
            if (Array.isArray(u.panels)) {
              ch.upperGarment.panels = u.panels.map((p) => ({
                ...p,
                color: normalizeColorHex(p.color) ?? p.color,
                borderColor: normalizeColorHex(p.borderColor) ?? p.borderColor,
              }));
            }
            if (Array.isArray(u.trimLines)) {
              ch.upperGarment.trimLines = u.trimLines.map((t) => ({
                ...t,
                color: normalizeColorHex(t.color) ?? t.color,
              }));
            }
            if (Array.isArray(u.patches)) {
              ch.upperGarment.patches = u.patches.map((p) => ({
                ...p,
                backgroundColor:
                  normalizeColorHex(p.backgroundColor) ?? p.backgroundColor,
                borderColor: normalizeColorHex(p.borderColor) ?? p.borderColor,
                foregroundColor:
                  normalizeColorHex(p.foregroundColor) ?? p.foregroundColor,
              }));
            }
            if (u.frontGraphicImageId !== undefined) {
              ch.upperGarment.frontGraphicImageId = u.frontGraphicImageId || undefined;
            }
            if (Array.isArray(u.frontGraphicCropRect) && u.frontGraphicCropRect.length >= 4) {
              ch.upperGarment.frontGraphicCropRect = [
                clamp(Number(u.frontGraphicCropRect[0]) || 0, 0, 1),
                clamp(Number(u.frontGraphicCropRect[1]) || 0, 0, 1),
                clamp(Number(u.frontGraphicCropRect[2]) || 1, 0.05, 1),
                clamp(Number(u.frontGraphicCropRect[3]) || 1, 0.05, 1),
              ];
            }
            if (u.backGraphicImageId !== undefined) {
              ch.upperGarment.backGraphicImageId = u.backGraphicImageId || undefined;
            }
            if (u.textureImageId !== undefined) {
              ch.upperGarment.textureImageId = u.textureImageId || undefined;
            }
            if (
              typeof u.graphicScale === 'number' &&
              Number.isFinite(u.graphicScale)
            ) {
              ch.upperGarment.graphicScale = clamp(u.graphicScale, 0.3, 1.0);
            }
          }
          if (op.lower) {
            const l = op.lower;
            if (l.kind) ch.lowerGarment.kind = l.kind;
            else if (ch.lowerGarment.kind === 'none') ch.lowerGarment.kind = 'trousers';
            const c1 = normalizeColorHex(l.color);
            const c2 = normalizeColorHex(l.secondaryColor);
            const trimC = normalizeColorHex(l.trimColor);
            const cuffC = normalizeColorHex(l.cuffColor);
            const wbC = normalizeColorHex(l.waistbandColor);
            if (c1) ch.lowerGarment.color = c1;
            if (c2) ch.lowerGarment.secondaryColor = c2;
            if (trimC) ch.lowerGarment.trimColor = trimC;
            if (cuffC) ch.lowerGarment.cuffColor = cuffC;
            if (wbC) ch.lowerGarment.waistbandColor = wbC;
            if (l.fit) ch.lowerGarment.fit = l.fit;
            if (l.pattern) ch.lowerGarment.pattern = l.pattern;
            if (Array.isArray(l.panels)) {
              ch.lowerGarment.panels = l.panels.map((p) => ({
                ...p,
                color: normalizeColorHex(p.color) ?? p.color,
                borderColor: normalizeColorHex(p.borderColor) ?? p.borderColor,
              }));
            }
            if (Array.isArray(l.trimLines)) {
              ch.lowerGarment.trimLines = l.trimLines.map((t) => ({
                ...t,
                color: normalizeColorHex(t.color) ?? t.color,
              }));
            }
            if (Array.isArray(l.patches)) {
              ch.lowerGarment.patches = l.patches.map((p) => ({
                ...p,
                backgroundColor:
                  normalizeColorHex(p.backgroundColor) ?? p.backgroundColor,
                borderColor: normalizeColorHex(p.borderColor) ?? p.borderColor,
                foregroundColor:
                  normalizeColorHex(p.foregroundColor) ?? p.foregroundColor,
              }));
            }
            if (l.textureImageId !== undefined) {
              ch.lowerGarment.textureImageId = l.textureImageId || undefined;
            }
          }
          if (op.shoes) {
            const s = op.shoes;
            if (s.kind) ch.shoes.kind = s.kind;
            else if (ch.shoes.kind === 'none') ch.shoes.kind = 'sneakers';
            const c1 = normalizeColorHex(s.color);
            const c2 = normalizeColorHex(s.soleColor);
            const c3 = normalizeColorHex(s.accentColor);
            if (c1) ch.shoes.color = c1;
            if (c2) ch.shoes.soleColor = c2;
            if (c3) ch.shoes.accentColor = c3;
          }
        }
        break;
      }

      case 'set_cape': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const cape = state.characters[idx].cape;
          cape.enabled = op.enabled;
          const c1 = normalizeColorHex(op.color);
          const c2 = normalizeColorHex(op.secondaryColor);
          if (c1) cape.color = c1;
          if (c2) cape.secondaryColor = c2;
          if (typeof op.length === 'number' && Number.isFinite(op.length)) {
            cape.length = clamp(op.length, 0.6, 1.6);
          }
        }
        break;
      }

      case 'trigger_ability': {
        const idx = resolveCharacterIndex(state.characters, op.targetId);
        if (idx >= 0) {
          const ch = state.characters[idx];
          const color = normalizeColorHex(op.color) || '#38bdf8';
          const dur = clamp(op.duration ?? 1.8, 0.4, 8);
          if (op.ability === 'invisible') {
            ch.opacity = clamp(op.opacity ?? 0.06, 0.04, 0.4);
            ch.aura.enabled = false;
          } else if (op.ability === 'visible') {
            ch.opacity = 1;
            ch.aura.enabled = false;
          } else if (op.ability === 'slow_motion') {
            state.environment.timeScale = 0.35;
          } else if (op.ability === 'levitate' || op.ability === 'fly') {
            const targetY = clamp(op.height ?? 3.0, 0.8, 25);
            ch.animation = op.ability === 'fly' ? 'fly' : 'levitate';
            ch.position = [ch.position[0], targetY, ch.position[2]];
            ch.aura = { enabled: true, kind: 'charge', color, intensity: 0.7 };
          } else if (op.ability === 'shield') {
            ch.aura = { enabled: true, kind: 'shield', color, intensity: 1.2 };
          } else if (op.ability === 'energy_charge') {
            ch.animation = 'charge';
            ch.aura = { enabled: true, kind: 'charge', color, intensity: 1.4 };
          } else if (op.ability === 'flash_step' || op.ability === 'teleport') {
            const dest: [number, number, number] = op.targetPosition
              ? [
                  clamp(op.targetPosition[0], -80, 80),
                  clamp(op.targetPosition[1], 0, 40),
                  clamp(op.targetPosition[2], -80, 80),
                ]
              : op.deltaPosition
                ? [
                    clamp(ch.position[0] + op.deltaPosition[0], -80, 80),
                    clamp(ch.position[1] + op.deltaPosition[1], 0, 40),
                    clamp(ch.position[2] + op.deltaPosition[2], -80, 80),
                  ]
                : [ch.position[0], ch.position[1], ch.position[2] + 8];
            state.timeline = {
              active: true,
              loop: false,
              totalDuration: op.ability === 'teleport' ? 0.8 : 1.1,
              nonce: state.timeline.nonce + 1,
              steps: [
                {
                  id: 'dash_prep',
                  startTime: 0,
                  duration: op.ability === 'teleport' ? 0.25 : 0.2,
                  targetId: ch.id,
                  animation: 'charge',
                  ability: op.ability,
                  abilityColor: color,
                },
                {
                  id: 'dash_move',
                  startTime: op.ability === 'teleport' ? 0.25 : 0.2,
                  duration: op.ability === 'teleport' ? 0.15 : 0.35,
                  targetId: ch.id,
                  animation: 'dash',
                  moveTo: dest,
                  ability: op.ability,
                  abilityColor: color,
                },
                {
                  id: 'dash_land',
                  startTime: op.ability === 'teleport' ? 0.4 : 0.55,
                  duration: 0.45,
                  targetId: ch.id,
                  animation: 'idle',
                },
              ],
            };
          } else if (op.ability === 'super_jump') {
            const arcH = clamp(op.height ?? 10, 3, 28);
            const dest: [number, number, number] = op.targetPosition ?? [
              ch.position[0] + (op.deltaPosition?.[0] ?? 0),
              0,
              ch.position[2] + (op.deltaPosition?.[2] ?? 4),
            ];
            state.timeline = {
              active: true,
              loop: false,
              totalDuration: dur,
              nonce: state.timeline.nonce + 1,
              steps: [
                {
                  id: 'sjump_prep',
                  startTime: 0,
                  duration: 0.22,
                  targetId: ch.id,
                  animation: 'charge',
                  ability: 'super_jump',
                  abilityColor: color,
                },
                {
                  id: 'sjump_air',
                  startTime: 0.22,
                  duration: dur - 0.5,
                  targetId: ch.id,
                  animation: 'jump',
                  moveTo: dest,
                  jumpArcHeight: arcH,
                  ability: 'super_jump',
                  abilityColor: color,
                },
                {
                  id: 'sjump_land',
                  startTime: dur - 0.28,
                  duration: 0.28,
                  targetId: ch.id,
                  animation: 'land',
                },
              ],
            };
          } else if (op.ability === 'energy_blast') {
            ch.animation = 'charge';
            ch.aura = { enabled: true, kind: 'lightning', color, intensity: 1.5 };
            state.timeline = {
              active: true,
              loop: false,
              totalDuration: dur,
              nonce: state.timeline.nonce + 1,
              steps: [
                {
                  id: 'blast_charge',
                  startTime: 0,
                  duration: 0.55,
                  targetId: ch.id,
                  animation: 'charge',
                  ability: 'energy_charge',
                  abilityColor: color,
                },
                {
                  id: 'blast_fire',
                  startTime: 0.55,
                  duration: dur - 0.55,
                  targetId: ch.id,
                  animation: 'dash',
                  ability: 'energy_blast',
                  abilityColor: color,
                },
              ],
            };
          }
        }
        break;
      }

      case 'run_sequence': {
        const steps = Array.isArray(op.steps) ? op.steps : [];
        let maxEnd = 0;
        const normalizedSteps: TimelineStep[] = steps.map((s, idx) => {
          const start = Math.max(0, Number(s.startTime) || 0);
          const dur = Math.max(0.1, Number(s.duration) || 1);
          maxEnd = Math.max(maxEnd, start + dur);
          return {
            ...s,
            id: s.id || `step_${idx + 1}`,
            startTime: start,
            duration: dur,
          };
        });
        if (typeof op.timeScale === 'number' && Number.isFinite(op.timeScale)) {
          state.environment.timeScale = clamp(op.timeScale, 0.15, 2.5);
        }
        state.timeline = {
          active: normalizedSteps.length > 0,
          loop: Boolean(op.loop),
          totalDuration: maxEnd,
          steps: normalizedSteps,
          nonce: state.timeline.nonce + 1,
        };
        break;
      }

      case 'spawn_character': {
        const existingIdx = state.characters.findIndex((c) => c.id === op.id);
        const hair = { ...createDefaultHair(), ...op.hair };
        const upperGarment = { ...createDefaultUpperGarment(), ...op.upperGarment };
        const lowerGarment = { ...createDefaultLowerGarment(), ...op.lowerGarment };
        const shoes = { ...createDefaultShoes(), ...op.shoes };
        const cape = { ...createDefaultCape(), ...op.cape };
        const baseColors = {
          head: normalizeColorHex(op.colors?.head) ?? DEFAULT_ROBLOX_GRAY,
          torso: normalizeColorHex(op.colors?.torso) ?? DEFAULT_ROBLOX_GRAY,
          leftArm: normalizeColorHex(op.colors?.leftArm) ?? DEFAULT_ROBLOX_GRAY,
          rightArm: normalizeColorHex(op.colors?.rightArm) ?? DEFAULT_ROBLOX_GRAY,
          leftLeg: normalizeColorHex(op.colors?.leftLeg) ?? DEFAULT_ROBLOX_GRAY,
          rightLeg: normalizeColorHex(op.colors?.rightLeg) ?? DEFAULT_ROBLOX_GRAY,
        };
        const face = createDefaultFace();
        const expr = op.faceExpression ?? 'smile';
        applyExpressionPresetToFace(face, expr);

        const newChar: CharacterState = {
          id: op.id || `char_${state.characters.length + 1}`,
          name: op.name || `Character ${state.characters.length + 1}`,
          position: [
            clamp(op.position[0], -80, 80),
            Math.max(0, op.position[1] ?? 0),
            clamp(op.position[2], -80, 80),
          ],
          rotationYDeg: op.rotationYDeg ?? 0,
          scale: clamp(op.scale ?? 1, 0.3, 3.0),
          animation: op.animation ?? 'idle',
          animationSpeed: 1,
          opacity: 1,
          headShape: 'classic',
          proportions: createDefaultProportions(),
          colors: {
            ...baseColors,
            leftHand: normalizeColorHex(op.colors?.leftHand) ?? baseColors.leftArm,
            rightHand: normalizeColorHex(op.colors?.rightHand) ?? baseColors.rightArm,
            leftFoot: normalizeColorHex(op.colors?.leftFoot) ?? baseColors.leftLeg,
            rightFoot: normalizeColorHex(op.colors?.rightFoot) ?? baseColors.rightLeg,
          },
          faceExpression: expr,
          face,
          accessory: op.accessory ?? 'none',
          hair,
          upperGarment,
          lowerGarment,
          shoes,
          cape,
          aura: createDefaultAura(),
        };
        if (existingIdx >= 0) {
          state.characters[existingIdx] = newChar;
        } else {
          state.characters.push(newChar);
        }
        break;
      }

      case 'remove_character': {
        if (state.characters.length > 1) {
          state.characters = state.characters.filter((c) => c.id !== op.targetId);
        }
        break;
      }

      case 'set_environment': {
        if (op.groundMode) state.environment.groundMode = op.groundMode;
        const gCol = normalizeColorHex(op.groundColor);
        if (gCol) state.environment.groundColor = gCol;
        else if (op.groundMode && !op.groundColor) {
          if (op.groundMode === 'grass') state.environment.groundColor = '#5d8f4f';
          else if (op.groundMode === 'sand') state.environment.groundColor = '#d2bd8e';
          else if (op.groundMode === 'stone') state.environment.groundColor = '#7d838d';
          else if (op.groundMode === 'flat_gray')
            state.environment.groundColor = DEFAULT_STUDIO_GRAY;
          else if (op.groundMode === 'grid') state.environment.groundColor = '#9fa6b1';
        }
        const sCol = normalizeColorHex(op.skyColor);
        if (sCol) state.environment.skyColor = sCol;
        else if (op.lightMood === 'warm_day' && !op.skyColor)
          state.environment.skyColor = '#c9ddec';
        else if (op.lightMood === 'sunset' && !op.skyColor)
          state.environment.skyColor = '#d6a488';
        else if (op.lightMood === 'night' && !op.skyColor)
          state.environment.skyColor = '#1c2436';
        else if (op.lightMood === 'neutral' && !op.skyColor)
          state.environment.skyColor = DEFAULT_STUDIO_GRAY;

        if (typeof op.fogDensity === 'number' && Number.isFinite(op.fogDensity)) {
          state.environment.fogDensity = clamp(op.fogDensity, 0, 0.08);
        }
        if (
          typeof op.grassDensity === 'number' &&
          Number.isFinite(op.grassDensity)
        ) {
          state.environment.grassDensity = clamp(op.grassDensity, 0, 1);
        } else if (
          op.groundMode === 'grass' &&
          state.environment.grassDensity === 0
        ) {
          state.environment.grassDensity = 0.75;
        } else if (op.groundMode === 'flat_gray') {
          state.environment.grassDensity = 0;
        }
        if (op.lightMood) state.environment.lightMood = op.lightMood;
        if (
          typeof op.windDirectionDeg === 'number' &&
          Number.isFinite(op.windDirectionDeg)
        ) {
          state.environment.windDirectionDeg = op.windDirectionDeg;
        }
        if (
          typeof op.windIntensity === 'number' &&
          Number.isFinite(op.windIntensity)
        ) {
          state.environment.windIntensity = clamp(op.windIntensity, 0, 2);
        }
        if (typeof op.timeScale === 'number' && Number.isFinite(op.timeScale)) {
          state.environment.timeScale = clamp(op.timeScale, 0.15, 2.5);
        }
        break;
      }

      case 'spawn_prop': {
        const defaults = DEFAULT_PROP_COLORS[op.kind] ?? { primary: '#7f8794' };
        const id = op.id || `${op.kind}_${state.props.length + 1}`;
        const prop: PropState = {
          id,
          label: op.label || op.kind.replace('_', ' '),
          kind: op.kind,
          position: [
            clamp(op.position[0], -80, 80),
            0,
            clamp(op.position[2], -80, 80),
          ],
          rotationYDeg: op.rotationYDeg ?? 0,
          scale: clamp(op.scale ?? 1, 0.25, 6),
          color: normalizeColorHex(op.color) ?? defaults.primary,
          secondaryColor:
            normalizeColorHex(op.secondaryColor) ?? defaults.secondary,
          textureImageId: op.textureImageId,
        };
        const existingIdx = state.props.findIndex((p) => p.id === id);
        if (existingIdx >= 0) {
          state.props[existingIdx] = prop;
        } else {
          state.props.push(prop);
        }
        break;
      }

      case 'modify_prop': {
        const prop = state.props.find(
          (p) =>
            p.id === op.targetId ||
            p.label.toLowerCase() === op.targetId.toLowerCase(),
        );
        if (prop) {
          if (op.position) {
            prop.position = [
              clamp(op.position[0], -80, 80),
              Math.max(0, op.position[1]),
              clamp(op.position[2], -80, 80),
            ];
          }
          if (op.deltaPosition) {
            prop.position = [
              clamp(prop.position[0] + op.deltaPosition[0], -80, 80),
              Math.max(0, prop.position[1] + op.deltaPosition[1]),
              clamp(prop.position[2] + op.deltaPosition[2], -80, 80),
            ];
          }
          if (
            typeof op.rotationYDeg === 'number' &&
            Number.isFinite(op.rotationYDeg)
          ) {
            prop.rotationYDeg = op.rotationYDeg;
          }
          if (typeof op.scale === 'number' && Number.isFinite(op.scale)) {
            prop.scale = clamp(op.scale, 0.25, 6);
          }
          const pCol = normalizeColorHex(op.color);
          const sCol = normalizeColorHex(op.secondaryColor);
          if (pCol) prop.color = pCol;
          if (sCol) prop.secondaryColor = sCol;
          if (op.textureImageId !== undefined) {
            prop.textureImageId = op.textureImageId || undefined;
          }
        }
        break;
      }

      case 'remove_prop': {
        state.props = state.props.filter(
          (p) =>
            p.id !== op.targetId &&
            p.label.toLowerCase() !== op.targetId.toLowerCase(),
        );
        break;
      }

      case 'set_camera': {
        if (op.mode === 'target' || op.mode === 'free') {
          state.camera.mode = op.mode;
        }
        if (op.shot) state.camera.shot = op.shot;
        if (op.targetId) {
          const idx = resolveCharacterIndex(state.characters, op.targetId);
          state.camera.targetId = idx >= 0 ? state.characters[idx].id : op.targetId;
        }
        if (op.movementMode) state.camera.movementMode = op.movementMode;
        if (typeof op.distance === 'number' && Number.isFinite(op.distance)) {
          state.camera.distance = clamp(op.distance, 1.4, 60);
        } else if (op.shot && op.distance === undefined && op.zoomFactor === undefined) {
          state.camera.distance = undefined;
        }
        if (typeof op.heightOffset === 'number' && Number.isFinite(op.heightOffset)) {
          state.camera.heightOffset = clamp(op.heightOffset, -4, 30);
        } else if (op.shot && op.heightOffset === undefined) {
          state.camera.heightOffset = undefined;
        }
        state.camera.panDelta = op.panDelta;
        state.camera.zoomFactor = op.zoomFactor;
        state.camera.orbitYawDeg = op.orbitYawDeg;
        state.camera.orbitPitchDeg = op.orbitPitchDeg;
        state.camera.orbitSpeedDeg = op.orbitSpeedDeg;
        state.camera.dollyOffset = op.dollyOffset;
        state.camera.handheldIntensity = op.handheldIntensity;
        if (typeof op.tracking === 'boolean')
          state.camera.tracking = op.tracking;
        if (typeof op.frontTracking === 'boolean')
          state.camera.frontTracking = op.frontTracking;
        if (op.freePosition) {
          state.camera.freePosition = [
            clamp(op.freePosition[0], -120, 120),
            clamp(op.freePosition[1], 0.45, 80),
            clamp(op.freePosition[2], -120, 120),
          ];
        }
        if (typeof op.freeYawDeg === 'number' && Number.isFinite(op.freeYawDeg)) {
          state.camera.freeYawDeg = op.freeYawDeg;
        }
        if (typeof op.freePitchDeg === 'number' && Number.isFinite(op.freePitchDeg)) {
          state.camera.freePitchDeg = clamp(op.freePitchDeg, -85, 85);
        }
        state.camera.nonce += 1;
        break;
      }
    }
  }

  return state;
}
