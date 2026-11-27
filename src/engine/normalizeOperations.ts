import type {
  FacialLineFeature,
  GarmentPanelSpec,
  GarmentPatchSpec,
  GarmentTrimLineSpec,
  SceneOperation,
} from './sceneSchema';

function normalizeVector3(
  v: unknown,
  fallback: [number, number, number],
): [number, number, number] {
  if (!Array.isArray(v) || v.length < 3) return fallback;
  return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
}

function normalizeOptionalVec3(
  v: unknown,
): [number, number, number] | undefined {
  if (!Array.isArray(v) || v.length < 3) return undefined;
  return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
}

function normalizeCropRect(
  v: unknown,
): [number, number, number, number] | undefined {
  if (!Array.isArray(v) || v.length < 4) return undefined;
  const x = Number(v[0]);
  const y = Number(v[1]);
  const w = Number(v[2]);
  const h = Number(v[3]);
  if (![x, y, w, h].every((n) => Number.isFinite(n))) return undefined;
  return [x, y, w, h];
}

function normalizePanels(raw: unknown): GarmentPanelSpec[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: GarmentPanelSpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (typeof p.color !== 'string') continue;
    out.push({
      surface: (typeof p.surface === 'string' ? p.surface : 'front') as GarmentPanelSpec['surface'],
      shape: (typeof p.shape === 'string' ? p.shape : 'rect') as GarmentPanelSpec['shape'],
      x: typeof p.x === 'number' && Number.isFinite(p.x) ? p.x : 0.5,
      y: typeof p.y === 'number' && Number.isFinite(p.y) ? p.y : 0.5,
      w: typeof p.w === 'number' && Number.isFinite(p.w) ? p.w : 0.2,
      h: typeof p.h === 'number' && Number.isFinite(p.h) ? p.h : 0.2,
      color: p.color,
      borderColor: typeof p.borderColor === 'string' ? p.borderColor : undefined,
      borderWidth:
        typeof p.borderWidth === 'number' && Number.isFinite(p.borderWidth)
          ? p.borderWidth
          : undefined,
      rotationDeg:
        typeof p.rotationDeg === 'number' && Number.isFinite(p.rotationDeg)
          ? p.rotationDeg
          : undefined,
    });
  }
  return out;
}

function normalizeTrimLines(raw: unknown): GarmentTrimLineSpec[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: GarmentTrimLineSpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    if (typeof t.color !== 'string') continue;
    if (
      typeof t.x1 !== 'number' ||
      typeof t.y1 !== 'number' ||
      typeof t.x2 !== 'number' ||
      typeof t.y2 !== 'number'
    ) {
      continue;
    }
    out.push({
      surface: (typeof t.surface === 'string' ? t.surface : 'front') as GarmentTrimLineSpec['surface'],
      x1: t.x1,
      y1: t.y1,
      x2: t.x2,
      y2: t.y2,
      color: t.color,
      thickness:
        typeof t.thickness === 'number' && Number.isFinite(t.thickness)
          ? t.thickness
          : undefined,
      dashed: typeof t.dashed === 'boolean' ? t.dashed : undefined,
    });
  }
  return out;
}

function normalizePatches(raw: unknown): GarmentPatchSpec[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: GarmentPatchSpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (typeof p.kind !== 'string') continue;
    out.push({
      surface: (typeof p.surface === 'string' ? p.surface : 'front') as GarmentPatchSpec['surface'],
      kind: p.kind as GarmentPatchSpec['kind'],
      x: typeof p.x === 'number' && Number.isFinite(p.x) ? p.x : 0.5,
      y: typeof p.y === 'number' && Number.isFinite(p.y) ? p.y : 0.35,
      w: typeof p.w === 'number' && Number.isFinite(p.w) ? p.w : 0.16,
      h: typeof p.h === 'number' && Number.isFinite(p.h) ? p.h : 0.16,
      backgroundColor:
        typeof p.backgroundColor === 'string' ? p.backgroundColor : undefined,
      borderColor: typeof p.borderColor === 'string' ? p.borderColor : undefined,
      borderWidth:
        typeof p.borderWidth === 'number' && Number.isFinite(p.borderWidth)
          ? p.borderWidth
          : undefined,
      foregroundColor:
        typeof p.foregroundColor === 'string' ? p.foregroundColor : undefined,
      text: typeof p.text === 'string' ? p.text : undefined,
      fontWeight:
        typeof p.fontWeight === 'string'
          ? (p.fontWeight as GarmentPatchSpec['fontWeight'])
          : undefined,
      rotationDeg:
        typeof p.rotationDeg === 'number' && Number.isFinite(p.rotationDeg)
          ? p.rotationDeg
          : undefined,
      imageId: typeof p.imageId === 'string' ? p.imageId : undefined,
      cropRect: normalizeCropRect(p.cropRect),
    });
  }
  return out;
}

function normalizeUpper(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const u = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof u.kind === 'string') out.kind = u.kind;
  if (typeof u.color === 'string') out.color = u.color;
  if (typeof u.secondaryColor === 'string') out.secondaryColor = u.secondaryColor;
  if (typeof u.sleeveLength === 'string') out.sleeveLength = u.sleeveLength;
  if (typeof u.fit === 'string') out.fit = u.fit;
  if (typeof u.pattern === 'string') out.pattern = u.pattern;
  if (typeof u.collarStyle === 'string') out.collarStyle = u.collarStyle;
  if (typeof u.closure === 'string') out.closure = u.closure;
  if (typeof u.zipperColor === 'string') out.zipperColor = u.zipperColor;
  if (typeof u.trimColor === 'string') out.trimColor = u.trimColor;
  if (typeof u.cuffColor === 'string') out.cuffColor = u.cuffColor;
  if (typeof u.hemColor === 'string') out.hemColor = u.hemColor;
  const panels = normalizePanels(u.panels);
  if (panels) out.panels = panels;
  const trimLines = normalizeTrimLines(u.trimLines);
  if (trimLines) out.trimLines = trimLines;
  const patches = normalizePatches(u.patches);
  if (patches) out.patches = patches;
  if (typeof u.frontGraphicImageId === 'string') out.frontGraphicImageId = u.frontGraphicImageId;
  const frontCrop = normalizeCropRect(u.frontGraphicCropRect);
  if (frontCrop) out.frontGraphicCropRect = frontCrop;
  if (typeof u.backGraphicImageId === 'string') out.backGraphicImageId = u.backGraphicImageId;
  if (typeof u.textureImageId === 'string') out.textureImageId = u.textureImageId;
  if (typeof u.graphicScale === 'number') out.graphicScale = u.graphicScale;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeLower(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const l = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof l.kind === 'string') out.kind = l.kind;
  if (typeof l.color === 'string') out.color = l.color;
  if (typeof l.secondaryColor === 'string') out.secondaryColor = l.secondaryColor;
  if (typeof l.fit === 'string') out.fit = l.fit;
  if (typeof l.pattern === 'string') out.pattern = l.pattern;
  if (typeof l.trimColor === 'string') out.trimColor = l.trimColor;
  if (typeof l.cuffColor === 'string') out.cuffColor = l.cuffColor;
  if (typeof l.waistbandColor === 'string') out.waistbandColor = l.waistbandColor;
  const panels = normalizePanels(l.panels);
  if (panels) out.panels = panels;
  const trimLines = normalizeTrimLines(l.trimLines);
  if (trimLines) out.trimLines = trimLines;
  const patches = normalizePatches(l.patches);
  if (patches) out.patches = patches;
  if (typeof l.textureImageId === 'string') out.textureImageId = l.textureImageId;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeShoes(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const s = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof s.kind === 'string') out.kind = s.kind;
  if (typeof s.color === 'string') out.color = s.color;
  if (typeof s.soleColor === 'string') out.soleColor = s.soleColor;
  if (typeof s.accentColor === 'string') out.accentColor = s.accentColor;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeHair(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const h = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof h.style === 'string') out.style = h.style;
  if (typeof h.color === 'string') out.color = h.color;
  if (typeof h.highlightColor === 'string') out.highlightColor = h.highlightColor;
  if (typeof h.rootColor === 'string') out.rootColor = h.rootColor;
  if (typeof h.volume === 'number') out.volume = h.volume;
  if (typeof h.length === 'number') out.length = h.length;
  if (typeof h.partSide === 'string') out.partSide = h.partSide;
  if (typeof h.sweepDirection === 'string') out.sweepDirection = h.sweepDirection;
  if (typeof h.spikiness === 'number') out.spikiness = h.spikiness;
  if (typeof h.bangsStyle === 'string') out.bangsStyle = h.bangsStyle;
  if (typeof h.fadeSides === 'boolean') out.fadeSides = h.fadeSides;
  if (typeof h.crownLift === 'number') out.crownLift = h.crownLift;
  if (typeof h.hairlineShape === 'string') out.hairlineShape = h.hairlineShape;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeEyePatch(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const e = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof e.visible === 'boolean') out.visible = e.visible;
  if (typeof e.shape === 'string') out.shape = e.shape;
  if (typeof e.scleraColor === 'string') out.scleraColor = e.scleraColor;
  if (typeof e.irisColor === 'string') out.irisColor = e.irisColor;
  if (typeof e.pupilColor === 'string') out.pupilColor = e.pupilColor;
  if (typeof e.glowColor === 'string') out.glowColor = e.glowColor;
  if (typeof e.glowPulseToColor === 'string') out.glowPulseToColor = e.glowPulseToColor;
  if (typeof e.glowIntensity === 'number') out.glowIntensity = e.glowIntensity;
  if (typeof e.scale === 'number') out.scale = e.scale;
  if (typeof e.widthScale === 'number') out.widthScale = e.widthScale;
  if (typeof e.heightScale === 'number') out.heightScale = e.heightScale;
  if (typeof e.tiltDeg === 'number') out.tiltDeg = e.tiltDeg;
  if (typeof e.irisScale === 'number') out.irisScale = e.irisScale;
  if (typeof e.irisOffsetX === 'number') out.irisOffsetX = e.irisOffsetX;
  if (typeof e.irisOffsetY === 'number') out.irisOffsetY = e.irisOffsetY;
  if (typeof e.eyelidStyle === 'string') out.eyelidStyle = e.eyelidStyle;
  if (typeof e.eyelidColor === 'string') out.eyelidColor = e.eyelidColor;
  if (typeof e.lowerLidOpacity === 'number') out.lowerLidOpacity = e.lowerLidOpacity;
  if (typeof e.offsetX === 'number') out.offsetX = e.offsetX;
  if (typeof e.offsetY === 'number') out.offsetY = e.offsetY;
  if (typeof e.customImageId === 'string') out.customImageId = e.customImageId;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeEyebrowsPatch(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const eb = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof eb.visible === 'boolean') out.visible = eb.visible;
  if (typeof eb.style === 'string') out.style = eb.style;
  if (typeof eb.color === 'string') out.color = eb.color;
  if (typeof eb.thickness === 'number') out.thickness = eb.thickness;
  if (typeof eb.widthScale === 'number') out.widthScale = eb.widthScale;
  if (typeof eb.leftWidthScale === 'number') out.leftWidthScale = eb.leftWidthScale;
  if (typeof eb.rightWidthScale === 'number') out.rightWidthScale = eb.rightWidthScale;
  if (typeof eb.spacing === 'number') out.spacing = eb.spacing;
  if (typeof eb.arch === 'number') out.arch = eb.arch;
  if (typeof eb.leftArch === 'number') out.leftArch = eb.leftArch;
  if (typeof eb.rightArch === 'number') out.rightArch = eb.rightArch;
  if (typeof eb.offsetY === 'number') out.offsetY = eb.offsetY;
  if (typeof eb.tiltDeg === 'number') out.tiltDeg = eb.tiltDeg;
  if (typeof eb.leftTiltDeg === 'number') out.leftTiltDeg = eb.leftTiltDeg;
  if (typeof eb.rightTiltDeg === 'number') out.rightTiltDeg = eb.rightTiltDeg;
  if (typeof eb.leftOffsetX === 'number') out.leftOffsetX = eb.leftOffsetX;
  if (typeof eb.rightOffsetX === 'number') out.rightOffsetX = eb.rightOffsetX;
  if (typeof eb.leftOffsetY === 'number') out.leftOffsetY = eb.leftOffsetY;
  if (typeof eb.rightOffsetY === 'number') out.rightOffsetY = eb.rightOffsetY;
  if (typeof eb.customImageId === 'string') out.customImageId = eb.customImageId;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeNosePatch(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const n = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof n.visible === 'boolean') out.visible = n.visible;
  if (typeof n.style === 'string') out.style = n.style;
  if (typeof n.color === 'string') out.color = n.color;
  if (typeof n.scale === 'number') out.scale = n.scale;
  if (typeof n.offsetY === 'number') out.offsetY = n.offsetY;
  if (typeof n.customImageId === 'string') out.customImageId = n.customImageId;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeMouthPatch(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const m = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof m.visible === 'boolean') out.visible = m.visible;
  if (typeof m.style === 'string') out.style = m.style;
  if (typeof m.color === 'string') out.color = m.color;
  if (typeof m.scale === 'number') out.scale = m.scale;
  if (typeof m.widthScale === 'number') out.widthScale = m.widthScale;
  if (typeof m.thickness === 'number') out.thickness = m.thickness;
  if (typeof m.tiltDeg === 'number') out.tiltDeg = m.tiltDeg;
  if (typeof m.curve === 'number') out.curve = m.curve;
  if (typeof m.side === 'string') out.side = m.side;
  if (typeof m.teethVisible === 'boolean') out.teethVisible = m.teethVisible;
  if (typeof m.offsetX === 'number') out.offsetX = m.offsetX;
  if (typeof m.offsetY === 'number') out.offsetY = m.offsetY;
  if (typeof m.customImageId === 'string') out.customImageId = m.customImageId;
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeFacialLinesArray(raw: unknown): FacialLineFeature[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: FacialLineFeature[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const l = item as Record<string, unknown>;
    const pts = Array.isArray(l.points)
      ? l.points
          .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2)
          .map((pt) => [Number(pt[0]) || 0, Number(pt[1]) || 0] as [number, number])
      : undefined;
    out.push({
      id: typeof l.id === 'string' ? l.id : `line_${idx + 1}`,
      kind: (typeof l.kind === 'string' ? l.kind : 'cheek_line') as FacialLineFeature['kind'],
      side: typeof l.side === 'string' ? (l.side as FacialLineFeature['side']) : undefined,
      x: typeof l.x === 'number' ? l.x : undefined,
      y: typeof l.y === 'number' ? l.y : undefined,
      length: typeof l.length === 'number' ? l.length : undefined,
      angleDeg: typeof l.angleDeg === 'number' ? l.angleDeg : undefined,
      curve: typeof l.curve === 'number' ? l.curve : undefined,
      thickness: typeof l.thickness === 'number' ? l.thickness : undefined,
      tapered: typeof l.tapered === 'boolean' ? l.tapered : undefined,
      color: typeof l.color === 'string' ? l.color : undefined,
      opacity: typeof l.opacity === 'number' ? l.opacity : undefined,
      points: pts,
    });
  });
  return out;
}

function normalizeCape(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof c.enabled === 'boolean') out.enabled = c.enabled;
  if (typeof c.color === 'string') out.color = c.color;
  if (typeof c.secondaryColor === 'string') out.secondaryColor = c.secondaryColor;
  if (typeof c.length === 'number') out.length = c.length;
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeOperations(rawOps: unknown[]): SceneOperation[] {
  const out: SceneOperation[] = [];
  for (const item of rawOps) {
    if (!item || typeof item !== 'object') continue;
    const op = item as Record<string, unknown>;
    switch (op.type) {
      case 'set_animation':
        if (typeof op.animation === 'string') {
          out.push({
            type: 'set_animation',
            targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
            animation: op.animation as never,
            speed: typeof op.speed === 'number' ? op.speed : undefined,
          });
        }
        break;
      case 'transform_character':
        out.push({
          type: 'transform_character',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          position: Array.isArray(op.position)
            ? normalizeVector3(op.position, [0, 0, 0])
            : undefined,
          deltaPosition: Array.isArray(op.deltaPosition)
            ? normalizeVector3(op.deltaPosition, [0, 0, 0])
            : undefined,
          rotationYDeg: typeof op.rotationYDeg === 'number' ? op.rotationYDeg : undefined,
          deltaRotationYDeg:
            typeof op.deltaRotationYDeg === 'number' ? op.deltaRotationYDeg : undefined,
          scale: typeof op.scale === 'number' ? op.scale : undefined,
        });
        break;
      case 'style_character':
        out.push({
          type: 'style_character',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          allColor: typeof op.allColor === 'string' ? op.allColor : undefined,
          headColor: typeof op.headColor === 'string' ? op.headColor : undefined,
          torsoColor: typeof op.torsoColor === 'string' ? op.torsoColor : undefined,
          leftArmColor: typeof op.leftArmColor === 'string' ? op.leftArmColor : undefined,
          rightArmColor: typeof op.rightArmColor === 'string' ? op.rightArmColor : undefined,
          leftLegColor: typeof op.leftLegColor === 'string' ? op.leftLegColor : undefined,
          rightLegColor: typeof op.rightLegColor === 'string' ? op.rightLegColor : undefined,
          leftHandColor: typeof op.leftHandColor === 'string' ? op.leftHandColor : undefined,
          rightHandColor: typeof op.rightHandColor === 'string' ? op.rightHandColor : undefined,
          leftFootColor: typeof op.leftFootColor === 'string' ? op.leftFootColor : undefined,
          rightFootColor: typeof op.rightFootColor === 'string' ? op.rightFootColor : undefined,
          faceExpression:
            typeof op.faceExpression === 'string' ? (op.faceExpression as never) : undefined,
          accessory: typeof op.accessory === 'string' ? (op.accessory as never) : undefined,
        });
        break;
      case 'set_body': {
        const rawProps =
          op.proportions && typeof op.proportions === 'object'
            ? (op.proportions as Record<string, unknown>)
            : undefined;
        const rawCols =
          op.colors && typeof op.colors === 'object'
            ? (op.colors as Record<string, unknown>)
            : undefined;
        out.push({
          type: 'set_body',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          headShape: typeof op.headShape === 'string' ? (op.headShape as never) : undefined,
          opacity: typeof op.opacity === 'number' ? op.opacity : undefined,
          proportions: rawProps
            ? {
                headScale: normalizeOptionalVec3(rawProps.headScale),
                torsoScale: normalizeOptionalVec3(rawProps.torsoScale),
                armScale: normalizeOptionalVec3(rawProps.armScale),
                legScale: normalizeOptionalVec3(rawProps.legScale),
                handScale:
                  typeof rawProps.handScale === 'number' ? rawProps.handScale : undefined,
                footScale:
                  typeof rawProps.footScale === 'number' ? rawProps.footScale : undefined,
              }
            : undefined,
          colors: rawCols
            ? {
                all: typeof rawCols.all === 'string' ? rawCols.all : undefined,
                head: typeof rawCols.head === 'string' ? rawCols.head : undefined,
                torso: typeof rawCols.torso === 'string' ? rawCols.torso : undefined,
                leftArm: typeof rawCols.leftArm === 'string' ? rawCols.leftArm : undefined,
                rightArm: typeof rawCols.rightArm === 'string' ? rawCols.rightArm : undefined,
                leftLeg: typeof rawCols.leftLeg === 'string' ? rawCols.leftLeg : undefined,
                rightLeg: typeof rawCols.rightLeg === 'string' ? rawCols.rightLeg : undefined,
                leftHand: typeof rawCols.leftHand === 'string' ? rawCols.leftHand : undefined,
                rightHand: typeof rawCols.rightHand === 'string' ? rawCols.rightHand : undefined,
                leftFoot: typeof rawCols.leftFoot === 'string' ? rawCols.leftFoot : undefined,
                rightFoot: typeof rawCols.rightFoot === 'string' ? rawCols.rightFoot : undefined,
              }
            : undefined,
        });
        break;
      }
      case 'set_face':
        out.push({
          type: 'set_face',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          expression: typeof op.expression === 'string' ? (op.expression as never) : undefined,
          bothEyes: normalizeEyePatch(op.bothEyes) as never,
          leftEye: normalizeEyePatch(op.leftEye) as never,
          rightEye: normalizeEyePatch(op.rightEye) as never,
          eyebrows: normalizeEyebrowsPatch(op.eyebrows) as never,
          nose: normalizeNosePatch(op.nose) as never,
          mouth: normalizeMouthPatch(op.mouth) as never,
          facialLines: normalizeFacialLinesArray(op.facialLines),
          addFacialLines: normalizeFacialLinesArray(op.addFacialLines),
          clearFacialLines:
            typeof op.clearFacialLines === 'boolean' ? op.clearFacialLines : undefined,
          fullFaceImageId:
            typeof op.fullFaceImageId === 'string' ? op.fullFaceImageId : undefined,
          fullFaceCropRect: normalizeCropRect(op.fullFaceCropRect),
          fullFaceScale: typeof op.fullFaceScale === 'number' ? op.fullFaceScale : undefined,
          fullFaceWidthScale:
            typeof op.fullFaceWidthScale === 'number' ? op.fullFaceWidthScale : undefined,
          fullFaceHeightScale:
            typeof op.fullFaceHeightScale === 'number' ? op.fullFaceHeightScale : undefined,
          fullFaceOffsetX:
            typeof op.fullFaceOffsetX === 'number' ? op.fullFaceOffsetX : undefined,
          fullFaceOffsetY:
            typeof op.fullFaceOffsetY === 'number' ? op.fullFaceOffsetY : undefined,
          fullFaceRotationDeg:
            typeof op.fullFaceRotationDeg === 'number' ? op.fullFaceRotationDeg : undefined,
          fullFaceOpacity:
            typeof op.fullFaceOpacity === 'number' ? op.fullFaceOpacity : undefined,
          fullFaceRemoveBackground:
            typeof op.fullFaceRemoveBackground === 'boolean'
              ? op.fullFaceRemoveBackground
              : undefined,
          fullFaceReplaceMode:
            typeof op.fullFaceReplaceMode === 'boolean' ? op.fullFaceReplaceMode : undefined,
        });
        break;
      case 'set_hair':
        out.push({
          type: 'set_hair',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          style: typeof op.style === 'string' ? (op.style as never) : undefined,
          color: typeof op.color === 'string' ? op.color : undefined,
          highlightColor:
            typeof op.highlightColor === 'string' ? op.highlightColor : undefined,
          rootColor: typeof op.rootColor === 'string' ? op.rootColor : undefined,
          volume: typeof op.volume === 'number' ? op.volume : undefined,
          length: typeof op.length === 'number' ? op.length : undefined,
          partSide: typeof op.partSide === 'string' ? (op.partSide as never) : undefined,
          sweepDirection:
            typeof op.sweepDirection === 'string' ? (op.sweepDirection as never) : undefined,
          spikiness: typeof op.spikiness === 'number' ? op.spikiness : undefined,
          bangsStyle:
            typeof op.bangsStyle === 'string' ? (op.bangsStyle as never) : undefined,
          fadeSides: typeof op.fadeSides === 'boolean' ? op.fadeSides : undefined,
          crownLift: typeof op.crownLift === 'number' ? op.crownLift : undefined,
          hairlineShape:
            typeof op.hairlineShape === 'string' ? (op.hairlineShape as never) : undefined,
        });
        break;
      case 'set_clothing':
        out.push({
          type: 'set_clothing',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          upper: normalizeUpper(op.upper) as never,
          lower: normalizeLower(op.lower) as never,
          shoes: normalizeShoes(op.shoes) as never,
        });
        break;
      case 'set_cape':
        out.push({
          type: 'set_cape',
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          enabled: typeof op.enabled === 'boolean' ? op.enabled : true,
          color: typeof op.color === 'string' ? op.color : undefined,
          secondaryColor:
            typeof op.secondaryColor === 'string' ? op.secondaryColor : undefined,
          length: typeof op.length === 'number' ? op.length : undefined,
        });
        break;
      case 'trigger_ability':
        if (typeof op.ability === 'string') {
          out.push({
            type: 'trigger_ability',
            targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
            ability: op.ability as never,
            color: typeof op.color === 'string' ? op.color : undefined,
            targetPosition: normalizeOptionalVec3(op.targetPosition),
            deltaPosition: normalizeOptionalVec3(op.deltaPosition),
            height: typeof op.height === 'number' ? op.height : undefined,
            duration: typeof op.duration === 'number' ? op.duration : undefined,
            opacity: typeof op.opacity === 'number' ? op.opacity : undefined,
          });
        }
        break;
      case 'run_sequence':
        if (Array.isArray(op.steps)) {
          const steps = op.steps
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s, idx) => {
              const rawCam =
                s.camera && typeof s.camera === 'object'
                  ? (s.camera as Record<string, unknown>)
                  : undefined;
              return {
                id: typeof s.id === 'string' ? s.id : `step_${idx + 1}`,
                startTime: typeof s.startTime === 'number' ? s.startTime : 0,
                duration: typeof s.duration === 'number' ? s.duration : 1,
                targetId: typeof s.targetId === 'string' ? s.targetId : undefined,
                animation: typeof s.animation === 'string' ? (s.animation as never) : undefined,
                animationSpeed:
                  typeof s.animationSpeed === 'number' ? s.animationSpeed : undefined,
                moveTo: normalizeOptionalVec3(s.moveTo),
                deltaPosition: normalizeOptionalVec3(s.deltaPosition),
                jumpArcHeight:
                  typeof s.jumpArcHeight === 'number' ? s.jumpArcHeight : undefined,
                rotationYDeg: typeof s.rotationYDeg === 'number' ? s.rotationYDeg : undefined,
                lookAtCamera:
                  typeof s.lookAtCamera === 'boolean' ? s.lookAtCamera : undefined,
                faceExpression:
                  typeof s.faceExpression === 'string'
                    ? (s.faceExpression as never)
                    : undefined,
                ability: typeof s.ability === 'string' ? (s.ability as never) : undefined,
                abilityColor:
                  typeof s.abilityColor === 'string' ? s.abilityColor : undefined,
                opacity: typeof s.opacity === 'number' ? s.opacity : undefined,
                timeScale: typeof s.timeScale === 'number' ? s.timeScale : undefined,
                camera: rawCam
                  ? {
                      shot: typeof rawCam.shot === 'string' ? (rawCam.shot as never) : undefined,
                      movementMode:
                        typeof rawCam.movementMode === 'string'
                          ? (rawCam.movementMode as never)
                          : undefined,
                      panDelta:
                        Array.isArray(rawCam.panDelta) && rawCam.panDelta.length >= 2
                          ? ([Number(rawCam.panDelta[0]) || 0, Number(rawCam.panDelta[1]) || 0] as [
                              number,
                              number,
                            ])
                          : undefined,
                      dollyOffset: normalizeOptionalVec3(rawCam.dollyOffset),
                      orbitDeg:
                        typeof rawCam.orbitDeg === 'number' ? rawCam.orbitDeg : undefined,
                      zoomFactor:
                        typeof rawCam.zoomFactor === 'number' ? rawCam.zoomFactor : undefined,
                      distance:
                        typeof rawCam.distance === 'number' ? rawCam.distance : undefined,
                      heightOffset:
                        typeof rawCam.heightOffset === 'number' ? rawCam.heightOffset : undefined,
                      handheldIntensity:
                        typeof rawCam.handheldIntensity === 'number'
                          ? rawCam.handheldIntensity
                          : undefined,
                      tracking:
                        typeof rawCam.tracking === 'boolean' ? rawCam.tracking : undefined,
                      frontTracking:
                        typeof rawCam.frontTracking === 'boolean'
                          ? rawCam.frontTracking
                          : undefined,
                    }
                  : undefined,
              };
            });
          out.push({
            type: 'run_sequence',
            loop: typeof op.loop === 'boolean' ? op.loop : false,
            timeScale: typeof op.timeScale === 'number' ? op.timeScale : undefined,
            steps,
          });
        }
        break;
      case 'spawn_character':
        out.push({
          type: 'spawn_character',
          id: typeof op.id === 'string' ? op.id : `char_${Date.now()}`,
          name: typeof op.name === 'string' ? op.name : 'Character',
          position: normalizeVector3(op.position, [2.5, 0, 0]),
          rotationYDeg: typeof op.rotationYDeg === 'number' ? op.rotationYDeg : undefined,
          scale: typeof op.scale === 'number' ? op.scale : undefined,
          animation: typeof op.animation === 'string' ? (op.animation as never) : undefined,
          colors: {
            head: typeof op.headColor === 'string' ? op.headColor : undefined,
            torso: typeof op.torsoColor === 'string' ? op.torsoColor : undefined,
            leftArm: typeof op.leftArmColor === 'string' ? op.leftArmColor : undefined,
            rightArm: typeof op.rightArmColor === 'string' ? op.rightArmColor : undefined,
            leftLeg: typeof op.leftLegColor === 'string' ? op.leftLegColor : undefined,
            rightLeg: typeof op.rightLegColor === 'string' ? op.rightLegColor : undefined,
            leftHand: typeof op.leftHandColor === 'string' ? op.leftHandColor : undefined,
            rightHand: typeof op.rightHandColor === 'string' ? op.rightHandColor : undefined,
            leftFoot: typeof op.leftFootColor === 'string' ? op.leftFootColor : undefined,
            rightFoot: typeof op.rightFootColor === 'string' ? op.rightFootColor : undefined,
          },
          faceExpression:
            typeof op.faceExpression === 'string' ? (op.faceExpression as never) : undefined,
          accessory: typeof op.accessory === 'string' ? (op.accessory as never) : undefined,
          hair: normalizeHair(op.hair) as never,
          upperGarment: normalizeUpper(op.upperGarment) as never,
          lowerGarment: normalizeLower(op.lowerGarment) as never,
          shoes: normalizeShoes(op.shoes) as never,
          cape: normalizeCape(op.cape) as never,
        });
        break;
      case 'remove_character':
        if (typeof op.targetId === 'string') {
          out.push({ type: 'remove_character', targetId: op.targetId });
        }
        break;
      case 'set_environment':
        out.push({
          type: 'set_environment',
          groundMode: typeof op.groundMode === 'string' ? (op.groundMode as never) : undefined,
          groundColor: typeof op.groundColor === 'string' ? op.groundColor : undefined,
          skyColor: typeof op.skyColor === 'string' ? op.skyColor : undefined,
          fogDensity: typeof op.fogDensity === 'number' ? op.fogDensity : undefined,
          grassDensity: typeof op.grassDensity === 'number' ? op.grassDensity : undefined,
          lightMood: typeof op.lightMood === 'string' ? (op.lightMood as never) : undefined,
          windDirectionDeg:
            typeof op.windDirectionDeg === 'number' ? op.windDirectionDeg : undefined,
          windIntensity:
            typeof op.windIntensity === 'number' ? op.windIntensity : undefined,
          timeScale: typeof op.timeScale === 'number' ? op.timeScale : undefined,
        });
        break;
      case 'spawn_prop':
        if (typeof op.kind === 'string') {
          out.push({
            type: 'spawn_prop',
            id:
              typeof op.id === 'string'
                ? op.id
                : `${op.kind}_${Date.now()}_${out.length}`,
            label: typeof op.label === 'string' ? op.label : undefined,
            kind: op.kind as never,
            position: normalizeVector3(op.position, [3, 0, 0]),
            rotationYDeg: typeof op.rotationYDeg === 'number' ? op.rotationYDeg : undefined,
            scale: typeof op.scale === 'number' ? op.scale : undefined,
            color: typeof op.color === 'string' ? op.color : undefined,
            secondaryColor:
              typeof op.secondaryColor === 'string' ? op.secondaryColor : undefined,
            textureImageId:
              typeof op.textureImageId === 'string' ? op.textureImageId : undefined,
          });
        }
        break;
      case 'modify_prop':
        if (typeof op.targetId === 'string') {
          out.push({
            type: 'modify_prop',
            targetId: op.targetId,
            position: Array.isArray(op.position)
              ? normalizeVector3(op.position, [0, 0, 0])
              : undefined,
            deltaPosition: Array.isArray(op.deltaPosition)
              ? normalizeVector3(op.deltaPosition, [0, 0, 0])
              : undefined,
            rotationYDeg: typeof op.rotationYDeg === 'number' ? op.rotationYDeg : undefined,
            scale: typeof op.scale === 'number' ? op.scale : undefined,
            color: typeof op.color === 'string' ? op.color : undefined,
            secondaryColor:
              typeof op.secondaryColor === 'string' ? op.secondaryColor : undefined,
            textureImageId:
              typeof op.textureImageId === 'string' ? op.textureImageId : undefined,
          });
        }
        break;
      case 'remove_prop':
        if (typeof op.targetId === 'string') {
          out.push({ type: 'remove_prop', targetId: op.targetId });
        }
        break;
      case 'set_camera':
        out.push({
          type: 'set_camera',
          mode:
            op.mode === 'target' || op.mode === 'free' ? op.mode : undefined,
          shot: typeof op.shot === 'string' ? (op.shot as never) : undefined,
          targetId: typeof op.targetId === 'string' ? op.targetId : undefined,
          movementMode:
            typeof op.movementMode === 'string' ? (op.movementMode as never) : undefined,
          distance: typeof op.distance === 'number' ? op.distance : undefined,
          heightOffset:
            typeof op.heightOffset === 'number' ? op.heightOffset : undefined,
          panDelta:
            Array.isArray(op.panDelta) && op.panDelta.length >= 2
              ? [Number(op.panDelta[0]) || 0, Number(op.panDelta[1]) || 0]
              : undefined,
          zoomFactor: typeof op.zoomFactor === 'number' ? op.zoomFactor : undefined,
          orbitYawDeg: typeof op.orbitYawDeg === 'number' ? op.orbitYawDeg : undefined,
          orbitPitchDeg:
            typeof op.orbitPitchDeg === 'number' ? op.orbitPitchDeg : undefined,
          orbitSpeedDeg:
            typeof op.orbitSpeedDeg === 'number' ? op.orbitSpeedDeg : undefined,
          dollyOffset: normalizeOptionalVec3(op.dollyOffset),
          handheldIntensity:
            typeof op.handheldIntensity === 'number' ? op.handheldIntensity : undefined,
          tracking: typeof op.tracking === 'boolean' ? op.tracking : undefined,
          frontTracking:
            typeof op.frontTracking === 'boolean' ? op.frontTracking : undefined,
          freePosition: normalizeOptionalVec3(op.freePosition),
          freeYawDeg: typeof op.freeYawDeg === 'number' ? op.freeYawDeg : undefined,
          freePitchDeg: typeof op.freePitchDeg === 'number' ? op.freePitchDeg : undefined,
        });
        break;
      case 'reset_scene':
        out.push({ type: 'reset_scene' });
        break;
    }
  }
  return out;
}
