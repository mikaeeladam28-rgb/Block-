import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import type { SceneOperation, SceneState } from './src/engine/sceneSchema.ts';
import { normalizeOperations } from './src/engine/normalizeOperations.ts';
import { detectDirectImageToFaceCommand } from './src/engine/directImageToFace.ts';
import {
  GeminiModelTracker,
  PRIMARY_GEMINI_MODEL,
  isTransientBackoffError,
  parseGeminiErrorResponse,
  shouldFailoverModel,
} from './src/engine/geminiRetryPolicy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface UploadedImageInput {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
}

interface ImageAnalysisEntry {
  imageId?: string;
  role?: string;
  dominantColors?: string[];
  garmentDetails?: {
    textOrNumbersExact?: string[];
    patchesAndSymbols?: string[];
    panelDivisions?: string[];
    trimAndBorders?: string[];
    trouserDetails?: string[];
  };
  faceAndHairDetails?: {
    hairStyleAndColor?: string;
    eyebrows?: string;
    eyes?: string;
    mouth?: string;
    facialLinesOrMarkings?: string[];
  };
}

interface QualityCheckReport {
  allDetailsPreserved?: boolean;
  missingDetails?: string[];
}

function getGeminiClient(): GoogleGenAI | null {
  const raw =
    process.env.GEMINI_API_KEY ??
    process.env.GOOGLE_API_KEY ??
    '';
  const apiKey = raw
    .trim()
    .replace(/^(?:GEMINI_API_KEY|GOOGLE_API_KEY)\s*=\s*/i, '')
    .replace(/^Bearer\s+/i, '')
    .replace(/^["']+|["']+$/g, '')
    .trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `You are the AI Director for a real-time Three.js Roblox-style 3D Studio.
Your job is to translate natural-language user instructions AND any attached reference images into structured 3D engine operations that mutate the active Three.js scene while preserving existing objects and unrelated character parts.

CRITICAL HIGH-FIDELITY IMAGE-TO-3D RECONSTRUCTION RULES:
Treat every attached reference image as an AUTHORITATIVE visual specification, NEVER as loose category inspiration.
- DO NOT reduce a detailed garment to its base category color (e.g., a dark teal-green tracksuit with vertical panel divisions, white trim, a red square X patch, the number "333", and white lower trouser bands MUST NOT become a generic green jacket and plain green pants).
- DO NOT reduce a distinctive character face to a generic yellow head with a basic smile (e.g., swept-back golden-orange sculpted hair, thick black asymmetrical eyebrows, narrow almond eyes, a curved smirk, and a clean stylized facial line MUST ALL be reproduced).
- DO NOT paste photographic shadows, lighting, camera perspective, or background onto the head. Extract clean, flattened 2D PS2-style facial features (eyes, eyebrows, mouth, clean markings) without aging/crinkle wrinkles.
- DO NOT silently omit small details (numbers, symbols, patches, seams, piping, trim lines, facial lines, eyebrow thickness/angle/asymmetry, smirk curve/direction).
- DO NOT invent details not visible in the image, and DO NOT substitute different numbers/letters/symbols.

Mandatory 3-Stage Process whenever reference images are attached:
1. "imageAnalysis": Inspect every attached image carefully and record:
   - Exact hex colors (never approximate dark teal "#0f5c55" as bright green "#16a34a", or warm golden-orange hair "#e58f1a" as dull brown or pale lemon).
   - For clothing: garment kind, collar construction, closure (zipper/buttons/open_front), panel divisions, seams/trim/piping, cuffs/hem/waistband, EVERY patch/symbol (shape, background color, border color, symbol color, position), EVERY text/number string verbatim, and lower trouser details.
   - For face/hair: skin tone hex, 3D hair style/color/highlight/sweep/forehead exposure, eye shape/sclera/iris/pupil/tilt/irisScale/eyelids, eyebrow thickness/color/arch/tilt AND any left-vs-right brow asymmetry, mouth expression/curve/smirk side, and ONLY the clearly stylized facial line/marking (do NOT turn natural shading into extra aging wrinkles).
2. "operations": Emit high-precision operations that faithfully reconstruct every extracted visual element onto the character/scene without touching unrelated parts.
3. "qualityCheck": Audit your generated operations against "imageAnalysis" and set "allDetailsPreserved": true ONLY if every color, panel, trim, patch, exact number/text, facial line, eye/brow/mouth trait, and sculpted hair silhouette is encoded in "operations".

Clothing Visual & Physical Coordinate System (UV space on each garment surface):
- Surfaces: "front", "back", "left_sleeve", "right_sleeve", "both_sleeves", "legs_front", "legs_back", "legs_outer", "legs_lower", "left_leg", "right_leg".
- Normalized surface coords:
  - x in [0..1]: 0.0 is viewer-left edge, 0.5 is center, 1.0 is viewer-right edge.
  - y in [0..1]: 0.0 is top edge (collar on torso, shoulder on sleeve, waistband on trousers), 1.0 is bottom edge (hem on torso, wrist on sleeve, ankle on trousers).
- Garment kinds: "none" | "tshirt" | "shirt" | "hoodie" | "jacket" | "tracksuit_jacket" | "varsity_jacket" | "sweater" | "vest" | "coat" | "tank".
  - Note: For a zip-up tracksuit or detailed closed jacket, use kind: "tracksuit_jacket" (or "jacket" with closure: "zipper") and collarStyle: "stand_collar" (or "fold_collar"/"hood"/"crew"/"vneck").
- Panels ("panels"): color-blocked sections, vertical divisions, yokes, V-chevrons, lower trouser bands:
  { surface, shape: "rect"|"v_chevron"|"diagonal"|"stripe_v"|"stripe_h"|"side_band"|"yoke"|"cuff"|"hem"|"collar_trim", x, y, w, h, color, borderColor?, borderWidth?, rotationDeg? }
  - Note: x,y is the CENTER of the panel, w,h are width/height in 0..1!
  - Note: Keep patches and numbers well clear of vertical trim lines and center zippers (e.g., if vertical trim lines are at x=0.30 and x=0.70, place side-panel patches centered at x=0.16 and x=0.85 with w<=0.20, or move trim lines inward to x=0.34/0.66).
- Trim lines & seams ("trimLines"): piping, panel borders, stripes, stitching seams:
  { surface, x1, y1, x2, y2, color, thickness?: 0.01..0.04, dashed?: boolean }
- Patches, Numbers, Text & Cropped Graphics ("patches"):
  { surface, kind: "text"|"number"|"patch_x"|"patch_check"|"patch_circle"|"patch_square"|"patch_shield"|"patch_star"|"patch_triangle"|"patch_diamond"|"image_crop", x, y, w, h, backgroundColor?, borderColor?, borderWidth?, foregroundColor?, text?, fontWeight?: "normal"|"bold"|"black", rotationDeg?, imageId?, cropRect?: [x,y,w,h] }
  - Use vector patch kinds ("patch_x", "number", "text", "patch_shield", "patch_star", etc.) for crisp numbers, badges, and geometric patches so they render razor-sharp flush on the garment surface!
  - Use kind: "image_crop" with imageId + cropRect (or upper.frontGraphicImageId + frontGraphicCropRect) when transferring a complex photographic/illustrated logo from the reference image onto the garment.

PS2-Style 2D Facial Texture & Sculpted Hair Rules:
- Hair MUST be real 3D sculpted accessory-grade geometry via "set_hair" (NEVER flat image planes, NEVER boxy rectangular slabs, NEVER exaggerate into spiky cones).
  Styles: "none" | "swept_up" | "side_swept" | "pompadour" | "messy_spiky" | "wolf_cut" | "short_spiky" | "parted_curtains" | "bob" | "long_flowing" | "ponytail" | "curly_afro" | "buzz" | "swept_back" | "twin_tails" | "mohawk" | "layered_bangs".
  Extra controls: rootColor, highlightColor, sweepDirection ("up"|"back"|"left"|"right"|"forward"|"split"), spikiness (0..1.5 — keep 0.25..0.45 for smooth swept-back sculpted locks!), bangsStyle ("none"|"swept_up"|"curtain"|"straight"|"side"|"wispy"|"forehead_exposed"), fadeSides (boolean), crownLift (0.6..1.6 — vertical crown height/silhouette lift), hairlineShape ("rounded"|"widows_peak"|"straight"|"high_forehead").
  Multi-angle reconstruction: When front, side, and/or back reference views are attached, synthesize ONE cohesive 3D hairstyle matching the front hairline/bangs, side silhouette/ear clearance, and back crown/nape layering simultaneously!
- Face renders onto the 3D head mesh via a clean PS2-style 2D facial texture atlas with independently editable feature layers:
  - DIRECT IMAGE-TO-FACE MODE: If the user explicitly asks to put/apply/place/replace an uploaded image literally onto a character's face/head (without asking for creative redesign/inspiration), emit ONLY "set_face" with "fullFaceImageId": "<img.id>", "fullFaceReplaceMode": true, "fullFaceScale": 1, "fullFaceWidthScale": 1, "fullFaceHeightScale": 1, "fullFaceOffsetX": 0, "fullFaceOffsetY": 0, "fullFaceRotationDeg": 0, "fullFaceOpacity": 1, "fullFaceRemoveBackground": true (unless told to keep background), and DO NOT synthesize procedural eyes/mouth/eyebrows/facialLines.
  - CREATIVE PS2 RECONSTRUCTION MODE: When the user asks to create a face "inspired by" or reconstruct stylized features, extract CLEAN flattened 2D vector features (NOT fullFaceImageId photo pasting).
  - bothEyes / leftEye / rightEye: shape ("pill"|"round"|"anime"|"narrow"|"half_lidded"|"sharp"|"wink"|"closed"|"happy_arc"), scleraColor, irisColor, pupilColor, widthScale, heightScale, tiltDeg, irisScale (0.45..1.6), irisOffsetX, irisOffsetY, eyelidStyle ("none"|"upper_line"|"hooded"|"thick_lash"), eyelidColor, lowerLidOpacity (0..1), glowColor, glowIntensity.
  - eyebrows: style ("none"|"neutral"|"angry"|"sad"|"raised"|"thick"|"thin"|"arched"|"furrowed"|"flat"|"slanted"), color, thickness (0.5..2.4), widthScale, leftWidthScale, rightWidthScale, spacing, arch, leftArch, rightArch, offsetY, tiltDeg, leftTiltDeg, rightTiltDeg, leftOffsetY, rightOffsetY, leftOffsetX, rightOffsetX.
    - IMPORTANT: Preserve subtle brow asymmetry from the reference (e.g., one brow slightly higher/arched via leftOffsetY/rightOffsetY/leftArch/rightArch/leftTiltDeg/rightTiltDeg) — in the schema, "left*" refers to character-left (viewer-right) and "right*" refers to character-right (viewer-left)!
  - nose: style ("none"|"minimal_2d"|"line_2d"|"button"|"pointed"|"wide"), color, scale, offsetY. Use "minimal_2d" or "none" for clean stylized PS2/Roblox faces (avoid placing a 3D nose block unless clearly protruding).
  - mouth: style ("none"|"smile"|"neutral"|"happy"|"sad"|"angry"|"surprised"|"smirk"|"wide_smirk"|"tooth_smirk"|"grin"|"frown"|"flat_line"|"open_talk"), color, scale, widthScale, thickness, tiltDeg, curve (-1..1), side ("left"|"right" — which corner lifts on a smirk from viewer's perspective), teethVisible, offsetX, offsetY.
  - facialLines: Array<{ id, kind: "cheek_line"|"nasolabial"|"under_eye"|"forehead"|"scar"|"chin_line"|"jaw_line"|"custom_stroke", side?: "left"|"right"|"center"|"both", x?: -1..1, y?: -1..1, length?: 0.1..1.2, angleDeg?: number, curve?: number, thickness?: number, color?: string, opacity?: number, tapered?: boolean, points?: Array<[number,number]> }>.
    - Coordinates: x in [-1..1] (-1 = viewer-left, +1 = viewer-right), y in [-1..1] (-1 = chin, +1 = forehead). Eyes are around y=0.18, mouth around y=-0.45.
    - Keep facialLines crisp and minimal (only clearly intended stylized markings/cheek lines; set tapered: true; never add aging forehead/under-eye wrinkles unless explicitly present).

Multi-Image & Preservation Rules:
- Every character component is independently editable: Head, Face (leftEye, rightEye, eyebrows, nose, mouth, facialLines), Hair, Torso, Arms, Hands, Legs, Feet, Clothing (upper, lower, shoes), Cape, and Accessories.
- When multiple images are attached OR in follow-up turns (e.g. Image 1 was face+hair, Image 2 is tracksuit clothing):
  - Only mutate the components belonging to the current instruction/image!
  - Applying a clothing reference MUST NOT reset hair, skin color, face, proportions, or character position!
  - Applying a face/hair reference MUST NOT reset clothing!
- Relative colors (e.g. "make hands match head"): inspect Current Scene State character.colors.head and emit set_body { colors: { leftHand: headColor, rightHand: headColor } }.
- Glowing eyes: set glowColor, glowIntensity (1.0..4.0), and optional glowPulseToColor.
- Removing a face part: set visible: false or style: "none".

Animation, Abilities, Secondary Physics & Compound Choreography:
- Single animations ("set_animation"): idle, walk, run, sprint, jump, land, sit, wave, talk, turn, look_around, fly, levitate, charge, dash.
- Capes & wind ("set_cape" & "set_environment"): multi-segment cape reacting to velocity and wind.
- Superhuman Abilities ("trigger_ability"): flash_step, super_jump, levitate, fly, teleport, energy_charge, energy_blast, shield, invisible, visible, slow_motion.
- Compound Sequences ("run_sequence"): ordered "steps" with startTime, duration, animation, moveTo / deltaPosition, jumpArcHeight, ability, optional per-step camera choreography.
- Unified Cinematic Camera ("set_camera" & run_sequence.steps[].camera):
  - mode: "target" (orbits & tracks targetId character) | "free" (world-space free camera with freePosition: [x,y,z], freeYawDeg, freePitchDeg).
  - shot: default, wide, extreme_wide, medium, close_up, extreme_close_up, over_shoulder, low_angle, high_angle, birds_eye, first_person, third_person, top_down.
  - movementMode: static, pan, tilt, dolly, orbit, crane, follow, handheld.
  - distance (1.2..40 meters) and heightOffset (-3..15 meters) customize framing cleanly without rotating characters.
  - frontTracking (boolean): keeps camera positioned IN FRONT of the target character looking at their front face/chest while following them! Use frontTracking: true with run_sequence when the user says "follow the character from the front as it walks towards the camera, keeping character centered while camera moves backwards" (pair deltaPosition: [0,0,10] + animation: "walk" with camera: { frontTracking: true, tracking: true, distance: 6.5, dollyOffset: [0, 0, 4.5], movementMode: "follow" }).
  - Target switching: "Focus camera on character two" -> set_camera { mode: "target", targetId: "char_2" (match actual character id in sceneState.characters), shot: "medium", tracking: true }.
  - Orbit 360: "Orbit 360 degrees around the character" -> run_sequence step { duration: 4, animation: "idle", camera: { orbitDeg: 360, tracking: true, movementMode: "orbit" } } or set_camera { mode: "target", movementMode: "orbit", orbitSpeedDeg: 45, tracking: true }.
  - Multi-step pan & zoom: "Start with a wide shot, pan left to right, then zoom toward character near house" -> emit sequential run_sequence steps with wide -> panDelta -> zoomFactor/close_up!
  - IMPORTANT: Whenever the user asks to reset, snap, or frame the camera (e.g., "reset camera", "front view", "close_up front"), ALWAYS emit set_camera even if sceneState.camera.shot already has that value (because the user may have manually orbited).

Coordinate & Unit Rules:
- Y is UP (ground plane is y = 0). Character height is ~5.2 meters.
- Character faces +Z by default. "left" from viewer perspective is -X; "right" is +X.
- Always seat standing characters & props on ground (y = 0) unless jumping/levitating/flying.
- When user asks for "grass covering the ground", set groundMode: "grass" and grassDensity: 0.75+.
- Keep "summary" concise (under 18 words, plain human language).
- Only use optional "clarification" (with operations: []) if genuinely ambiguous.

Output valid JSON matching this schema:
{
  "imageAnalysis"?: Array<{
    "imageId": string,
    "role": string,
    "dominantColors": string[],
    "garmentDetails"?: {
      "textOrNumbersExact"?: string[],
      "patchesAndSymbols"?: string[],
      "panelDivisions"?: string[],
      "trimAndBorders"?: string[],
      "trouserDetails"?: string[]
    },
    "faceAndHairDetails"?: {
      "hairStyleAndColor"?: string,
      "eyebrows"?: string,
      "eyes"?: string,
      "mouth"?: string,
      "facialLinesOrMarkings"?: string[]
    }
  }>,
  "summary": string,
  "clarification"?: string,
  "operations": SceneOperation[],
  "qualityCheck"?: { "allDetailsPreserved": boolean, "missingDetails"?: string[] }
}

Reference Reconstruction Examples:
Example A (Face + Hair portrait: swept-back warm golden-orange sculpted hair, warm skin, thick black asymmetrical eyebrows, narrow almond eyes, curved smirk, single clean stylized cheek line):
{
  "imageAnalysis": [{
    "imageId": "ref_1",
    "role": "face_hair_character",
    "dominantColors": ["#f2c18d", "#e58f1a", "#111827"],
    "faceAndHairDetails": {
      "hairStyleAndColor": "swept-back sculpted warm golden-orange hair (#e58f1a) with warm amber highlights (#fbbf24), rounded overlapping locks, and clean exposed forehead hairline",
      "eyebrows": "thick black eyebrows (#111827) with subtle asymmetry (viewer-right brow slightly raised/arched)",
      "eyes": "narrow almond eyes with crisp white sclera, dark irises, and upper lash line",
      "mouth": "confident curved smirk lifting toward viewer's right",
      "facialLinesOrMarkings": ["single clean tapered stylized cheek line on lower cheek"]
    }
  }],
  "summary": "Mapped the PS2-style 2D face texture and sculpted golden-orange swept-back hair.",
  "operations": [
    {
      "type": "set_body",
      "targetId": "main",
      "colors": { "head": "#f2c18d", "leftHand": "#f2c18d", "rightHand": "#f2c18d" }
    },
    {
      "type": "set_hair",
      "targetId": "main",
      "style": "swept_up",
      "color": "#e58f1a",
      "highlightColor": "#fbbf24",
      "rootColor": "#c26a0c",
      "volume": 1.08,
      "spikiness": 0.35,
      "bangsStyle": "swept_up"
    },
    {
      "type": "set_face",
      "targetId": "main",
      "bothEyes": { "shape": "narrow", "scleraColor": "#ffffff", "irisColor": "#1e293b", "pupilColor": "#0f172a", "eyelidStyle": "upper_line", "eyelidColor": "#111827", "widthScale": 1.08, "heightScale": 0.9, "irisScale": 0.95, "lowerLidOpacity": 0.45 },
      "eyebrows": { "visible": true, "style": "thick", "color": "#111827", "thickness": 1.45, "tiltDeg": -8, "leftOffsetY": 0.03, "leftArch": 0.45, "rightOffsetY": -0.01, "rightTiltDeg": -12, "offsetY": -0.01 },
      "nose": { "visible": true, "style": "minimal_2d", "color": "#9a6b4c", "scale": 0.85 },
      "mouth": { "visible": true, "style": "smirk", "color": "#181c22", "side": "right", "widthScale": 1.05, "curve": 0.4 },
      "facialLines": [{ "id": "cheek_1", "kind": "cheek_line", "side": "right", "x": 0.42, "y": -0.22, "length": 0.3, "angleDeg": -32, "curve": 0.08, "thickness": 1.0, "color": "#5c3924", "opacity": 0.72, "tapered": true }]
    }
  ],
  "qualityCheck": { "allDetailsPreserved": true, "missingDetails": [] }
}

Example B (Detailed tracksuit: dark teal-green jacket & trousers, stand collar, vertical divisions, white trim, red square X patch, exact number "333", white lower trouser trim):
{
  "imageAnalysis": [{
    "imageId": "ref_2",
    "role": "clothing",
    "dominantColors": ["#0f5c55", "#f8fafc", "#dc2626"],
    "garmentDetails": {
      "textOrNumbersExact": ["333"],
      "patchesAndSymbols": ["red square patch with white X on chest"],
      "panelDivisions": ["vertical front jacket seam/panel divisions"],
      "trimAndBorders": ["white collar trim", "white vertical piping/trim", "white sleeve cuff trim"],
      "trouserDetails": ["dark teal trousers with white detailing around lower section"]
    }
  }],
  "summary": "Equipped the dark teal tracksuit with white trim, red X patch, 333, and trouser bands.",
  "operations": [
    {
      "type": "set_clothing",
      "targetId": "main",
      "upper": {
        "kind": "tracksuit_jacket",
        "color": "#0f5c55",
        "secondaryColor": "#f8fafc",
        "sleeveLength": "long",
        "fit": "fitted",
        "collarStyle": "stand_collar",
        "closure": "zipper",
        "zipperColor": "#e2e8f0",
        "trimColor": "#f8fafc",
        "cuffColor": "#f8fafc",
        "hemColor": "#f8fafc",
        "panels": [
          { "surface": "front", "shape": "rect", "x": 0.16, "y": 0.5, "w": 0.3, "h": 0.94, "color": "#0c4a44" },
          { "surface": "front", "shape": "rect", "x": 0.84, "y": 0.5, "w": 0.3, "h": 0.94, "color": "#0c4a44" }
        ],
        "trimLines": [
          { "surface": "front", "x1": 0.31, "y1": 0.02, "x2": 0.31, "y2": 0.94, "color": "#f8fafc", "thickness": 0.022 },
          { "surface": "front", "x1": 0.69, "y1": 0.02, "x2": 0.69, "y2": 0.94, "color": "#f8fafc", "thickness": 0.022 },
          { "surface": "both_sleeves", "x1": 0.5, "y1": 0.04, "x2": 0.5, "y2": 0.9, "color": "#f8fafc", "thickness": 0.06 }
        ],
        "patches": [
          { "surface": "front", "kind": "patch_x", "x": 0.17, "y": 0.28, "w": 0.15, "h": 0.15, "backgroundColor": "#dc2626", "borderColor": "#f8fafc", "borderWidth": 0.01, "foregroundColor": "#ffffff" },
          { "surface": "front", "kind": "number", "x": 0.84, "y": 0.28, "w": 0.2, "h": 0.13, "foregroundColor": "#f8fafc", "text": "333", "fontWeight": "black" }
        ]
      },
      "lower": {
        "kind": "trousers",
        "color": "#0f5c55",
        "secondaryColor": "#f8fafc",
        "fit": "fitted",
        "trimColor": "#f8fafc",
        "panels": [
          { "surface": "legs_lower", "shape": "rect", "x": 0.5, "y": 0.86, "w": 1.0, "h": 0.14, "color": "#f8fafc" }
        ],
        "trimLines": [
          { "surface": "legs_outer", "x1": 0.5, "y1": 0.02, "x2": 0.5, "y2": 0.98, "color": "#f8fafc", "thickness": 0.05 }
        ]
      }
    }
  ],
  "qualityCheck": { "allDetailsPreserved": true, "missingDetails": [] }
}`;

interface ParsedAiPayload {
  imageAnalysis?: ImageAnalysisEntry[];
  summary?: string;
  clarification?: string;
  operations?: unknown[];
  qualityCheck?: QualityCheckReport;
}

function findMissingExtractedDetails(
  parsed: ParsedAiPayload,
  operations: SceneOperation[],
): string[] {
  const missing: string[] = [];
  if (
    parsed.qualityCheck?.allDetailsPreserved === false &&
    Array.isArray(parsed.qualityCheck.missingDetails)
  ) {
    missing.push(...parsed.qualityCheck.missingDetails);
  }

  const serializedOps = JSON.stringify(operations);
  const serializedLower = serializedOps.toLowerCase();

  for (const entry of parsed.imageAnalysis ?? []) {
    const texts = entry.garmentDetails?.textOrNumbersExact ?? [];
    for (const t of texts) {
      const clean = String(t || '').trim();
      if (clean && !serializedLower.includes(clean.toLowerCase())) {
        missing.push(`Exact text/number "${clean}" missing from clothing patches`);
      }
    }

    const patches = entry.garmentDetails?.patchesAndSymbols ?? [];
    if (patches.length > 0) {
      const hasClothingPatches = operations.some(
        (op) =>
          op.type === 'set_clothing' &&
          ((op.upper?.patches && op.upper.patches.length > 0) ||
            Boolean(op.upper?.frontGraphicImageId) ||
            (op.lower?.patches && op.lower.patches.length > 0)),
      );
      if (!hasClothingPatches) {
        missing.push(
          `Garment patches/symbols (${patches.join(', ')}) missing from set_clothing`,
        );
      }
    }

    const facialLines = entry.faceAndHairDetails?.facialLinesOrMarkings ?? [];
    if (facialLines.length > 0) {
      const hasLines = operations.some(
        (op) =>
          op.type === 'set_face' &&
          ((op.facialLines && op.facialLines.length > 0) ||
            (op.addFacialLines && op.addFacialLines.length > 0) ||
            Boolean(op.fullFaceImageId)),
      );
      if (!hasLines) {
        missing.push(
          `Facial lines/markings (${facialLines.join(', ')}) missing from set_face.facialLines`,
        );
      }
    }
  }

  return Array.from(new Set(missing));
}

const modelTracker = new GeminiModelTracker();

async function generateWithRetry(
  ai: GoogleGenAI,
  parts: Part[],
  thinkingLevel: ThinkingLevel,
): Promise<{ text: string; model: string }> {
  const candidates = modelTracker.getCandidateModels();
  let lastErr: unknown = null;

  for (const model of candidates) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel },
          },
        });
        return {
          text: (response.text ?? '').trim(),
          model,
        };
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (shouldFailoverModel(msg)) {
          modelTracker.markExhausted(model, msg);
          break; // Switch immediately to next candidate model instead of hammering an exhausted quota
        }
        if (!isTransientBackoffError(msg) || attempt === maxAttempts) {
          break;
        }
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
    }
  }

  throw lastErr;
}

function parseJsonResponse(responseText: string): ParsedAiPayload {
  const cleanedJson = responseText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleanedJson) as ParsedAiPayload;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.post('/api/ai/command', async (req, res) => {
    try {
      const instruction =
        typeof req.body?.instruction === 'string'
          ? req.body.instruction.trim()
          : '';
      const sceneState = req.body?.sceneState as SceneState | undefined;
      const rawImages = Array.isArray(req.body?.images)
        ? (req.body.images as unknown[])
        : [];
      const images: UploadedImageInput[] = rawImages
        .filter((img): img is UploadedImageInput => {
          if (!img || typeof img !== 'object') return false;
          const obj = img as Record<string, unknown>;
          return (
            typeof obj.id === 'string' &&
            typeof obj.mimeType === 'string' &&
            typeof obj.base64 === 'string' &&
            obj.base64.length > 0
          );
        })
        .slice(0, 6);

      if (!instruction && images.length === 0) {
        res.status(400).json({ error: 'Please enter a scene instruction.' });
        return;
      }

      const directFaceResult = detectDirectImageToFaceCommand(
        instruction,
        images,
        sceneState,
      );
      if (directFaceResult) {
        const directOps = normalizeOperations(directFaceResult.operations);
        res.json({
          summary: directFaceResult.summary,
          operations: directOps,
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const parts: Part[] = [];
      if (images.length > 0) {
        images.forEach((img, idx) => {
          parts.push({
            text: `Reference Image #${idx + 1}: id="${img.id}", filename="${img.name || 'image'}"`,
          });
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: img.base64,
            },
          });
        });
      }

      const prompt = `Current Scene State:\n${JSON.stringify(sceneState ?? {}, null, 2)}\n\nUser Instruction:\n"${instruction}"\n\nAnalyze all attached reference images in high detail and translate the instruction into structured Three.js engine operations, preserving every visible design detail and keeping unrelated character parts intact.`;
      parts.push({ text: prompt });

      const thinkingLevel =
        images.length > 0 ? ThinkingLevel.HIGH : ThinkingLevel.LOW;

      const { text: responseText, model: usedModel } = await generateWithRetry(
        ai,
        parts,
        thinkingLevel,
      );
      if (!responseText) {
        res.status(502).json({ error: 'The AI returned an empty response.' });
        return;
      }

      let parsed = parseJsonResponse(responseText);
      let operations = normalizeOperations(
        Array.isArray(parsed.operations) ? parsed.operations : [],
      );

      // Completeness guard for reference-image turns on primary model: perform 1 targeted refinement if any extracted detail was omitted
      if (
        usedModel === PRIMARY_GEMINI_MODEL &&
        images.length > 0 &&
        !parsed.clarification
      ) {
        const missing = findMissingExtractedDetails(parsed, operations);
        if (missing.length > 0) {
          const refineParts: Part[] = [
            ...parts,
            {
              text: `Previous JSON output missed these extracted reference details:\n- ${missing.join('\n- ')}\n\nPrevious JSON:\n${JSON.stringify(parsed)}\n\nEmit an updated JSON response that preserves everything valid from before AND encodes ALL missing details faithfully into operations.`,
            },
          ];
          try {
            const { text: refinedText } = await generateWithRetry(
              ai,
              refineParts,
              ThinkingLevel.HIGH,
            );
            if (refinedText) {
              const refinedParsed = parseJsonResponse(refinedText);
              const refinedOps = normalizeOperations(
                Array.isArray(refinedParsed.operations)
                  ? refinedParsed.operations
                  : [],
              );
              if (refinedOps.length > 0) {
                parsed = refinedParsed;
                operations = refinedOps;
              }
            }
          } catch {
            // Keep initial valid operations if refinement call fails
          }
        }
      }

      res.json({
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : 'Updated the 3D scene.',
        clarification:
          typeof parsed.clarification === 'string' && parsed.clarification.trim()
            ? parsed.clarification.trim()
            : undefined,
        operations,
      });
    } catch (err) {
      const raw =
        err instanceof Error
          ? err.message
          : 'Failed to interpret scene instruction.';
      console.error('[AI Command Error]', raw);

      const { statusCode, message } = parseGeminiErrorResponse(raw);
      res.status(statusCode).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BlockSpace 3D Studio listening on http://localhost:${PORT}`);
  });
}

startServer();
