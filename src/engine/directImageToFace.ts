import type {
  CharacterState,
  SceneOperation,
  SceneState,
} from './sceneSchema.ts';

export interface DirectFaceImageRef {
  id: string;
}

export interface DirectImageToFaceResult {
  summary: string;
  operations: SceneOperation[];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function resolveTargetCharacter(
  characters: CharacterState[],
  instruction: string,
): CharacterState | null {
  if (characters.length === 0) return null;
  const lower = instruction.toLowerCase();

  for (const ch of characters) {
    const idLower = ch.id.toLowerCase();
    const nameLower = ch.name.toLowerCase();
    if (
      (idLower && idLower !== 'main' && new RegExp(`\\b${idLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lower)) ||
      (nameLower && nameLower !== 'character' && new RegExp(`\\b${nameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lower))
    ) {
      return ch;
    }
  }

  if (/\b(?:character|char|person|player|figure)\s*(?:2|two|#2)\b|\bsecond\s+(?:character|person|one)\b/.test(lower)) {
    return characters[1] ?? characters[0];
  }
  if (/\b(?:character|char|person|player|figure)\s*(?:3|three|#3)\b|\bthird\s+(?:character|person|one)\b/.test(lower)) {
    return characters[2] ?? characters[0];
  }
  if (/\b(?:character|char|person|player|figure)\s*(?:4|four|#4)\b|\bfourth\s+(?:character|person|one)\b/.test(lower)) {
    return characters[3] ?? characters[0];
  }

  return characters[0];
}

function stripNegatedDirectives(lower: string): string {
  return lower
    .replace(/\b(?:do not|don't|dont|never|without|no)\s+(?:generate|redesign|redraw|recreate|reconstruct|reinterpret|stylize|modify|alter|change|edit|touch|invent|add|enhance)[^.!?\n]*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasOtherSceneDomainDirective(positiveLower: string): boolean {
  return /\b(hair|hairstyle|haircut|wig|bangs|clothing|clothes|outfit|garment|shirt|tshirt|t-shirt|tee|hoodie|jacket|tracksuit|sweater|vest|coat|tank|pants|trousers|shorts|skirt|shoes|sneakers|boots|cape|hat|cap|beanie|visor|glasses|blindfold|headband|backpack|prop|bush|bushes|tree|trees|grass|ground|sky|sunset|night|rain|wind|camera|zoom|close[-_ ]up|wide\s*shot|orbit|pan|walk|walking|run|running|sprint|jump|jumping|wave|waving|sit|sitting|fly|flying|levitate|charge|dash|teleport|blast|aura|spawn|duplicate|delete\s+character|reset\s+(?:the\s+)?(?:scene|world|everything))\b/i.test(
    positiveLower,
  );
}

function wantsCreativeReconstruction(positiveLower: string): boolean {
  return /\b(inspired\s+by|based\s+on|in\s+(?:the\s+)?style\s+of|stylize|stylized|reinterpret|reconstruct|recreate|reimagine|make\s+a\s+(?:roblox|3d)\s+version)\b/i.test(
    positiveLower,
  );
}

/**
 * Deterministically interprets literal Image-to-Face commands (apply, replace,
 * remove/reset, scale, nudge position) so uploaded images are mapped onto the
 * character's front head surface verbatim with zero AI reinterpretation.
 *
 * Returns null for creative reconstruction ("inspired by...") or compound
 * multi-domain instructions so the AI director can handle them.
 */
export function detectDirectImageToFaceCommand(
  instruction: string,
  images: DirectFaceImageRef[],
  sceneState?: SceneState,
): DirectImageToFaceResult | null {
  const characters = sceneState?.characters ?? [];
  const targetChar = resolveTargetCharacter(characters, instruction);
  const targetId = targetChar?.id ?? 'main';
  const rawLower = instruction.toLowerCase().trim();
  const positiveLower = stripNegatedDirectives(rawLower);

  if (hasOtherSceneDomainDirective(positiveLower)) {
    return null;
  }

  // Case A: Image(s) attached -> direct image-to-face placement unless user asked for creative inspiration
  if (images.length > 0) {
    if (wantsCreativeReconstruction(positiveLower)) {
      return null;
    }

    const mentionsFaceTarget =
      /\b(face|head|facial)\b/i.test(rawLower) ||
      /\b(put|place|apply|stick|paste|map|project|transfer|set|use|replace|make)\b[\s\S]*\b(image|photo|picture|pic|texture|decal|face)\b/i.test(
        rawLower,
      );

    if (!mentionsFaceTarget) {
      return null;
    }

    let selectedIndex = 0;
    if (images.length >= 2 && /\b(second|2nd|image\s*2)\b/i.test(rawLower)) {
      selectedIndex = 1;
    } else if (images.length >= 3 && /\b(third|3rd|image\s*3)\b/i.test(rawLower)) {
      selectedIndex = 2;
    }
    const chosenImage = images[selectedIndex] ?? images[0];

    const keepBg =
      /\b(keep|preserve|retain|include|with)\s+(?:the\s+)?(?:original\s+)?background\b|\b(do not|don't|dont)\s+remove\s+(?:the\s+)?background\b/i.test(
        rawLower,
      );

    let fullFaceScale = 1;
    if (/\b(?:slightly\s+)?smaller\b/.test(positiveLower)) fullFaceScale = 0.86;
    else if (/\b(?:slightly\s+)?(?:larger|bigger)\b/.test(positiveLower)) fullFaceScale = 1.14;

    return {
      summary: `Applied the uploaded image directly to ${targetChar?.name ?? 'the character'}'s face.`,
      operations: [
        {
          type: 'set_face',
          targetId,
          fullFaceImageId: chosenImage.id,
          fullFaceReplaceMode: true,
          fullFaceScale,
          fullFaceOffsetX: 0,
          fullFaceOffsetY: 0,
          fullFaceRemoveBackground: !keepBg,
        },
      ],
    };
  }

  // Case B: No newly uploaded images -> reset, remove, or adjust existing direct face image
  if (!rawLower) return null;

  const isResetOriginal =
    /\b(reset|restore|revert|back)\b[\s\S]*\b(original|default|normal|classic|previous|initial)\s+face\b|\breset\s+(?:the\s+)?face\b/i.test(
      positiveLower,
    );
  if (isResetOriginal) {
    return {
      summary: `Reset ${targetChar?.name ?? 'the character'} to the original face.`,
      operations: [
        {
          type: 'set_face',
          targetId,
          fullFaceImageId: '',
          fullFaceReplaceMode: false,
          fullFaceScale: 1,
          fullFaceOffsetX: 0,
          fullFaceOffsetY: 0,
          fullFaceRemoveBackground: true,
          expression: 'smile',
          clearFacialLines: true,
        },
      ],
    };
  }

  const isRemoveAppliedImage =
    /\b(remove|clear|delete|take\s+off|detach|strip)\b[\s\S]*\b(applied\s+image|uploaded\s+image|face\s+image|uploaded\s+face|image\s+on\s+(?:the\s+)?face|face\s+texture|image|photo|picture)\b/i.test(
      positiveLower,
    ) &&
    (/\bface\b|\bimage\b|\bphoto\b|\bpicture\b/i.test(positiveLower));

  if (isRemoveAppliedImage && targetChar?.face.fullFaceImageId) {
    return {
      summary: `Removed the applied image from ${targetChar.name}'s face.`,
      operations: [
        {
          type: 'set_face',
          targetId,
          fullFaceImageId: '',
          fullFaceReplaceMode: false,
          fullFaceScale: 1,
          fullFaceOffsetX: 0,
          fullFaceOffsetY: 0,
        },
      ],
    };
  }

  // Adjustments to an active uploaded direct face image
  if (!targetChar?.face.fullFaceImageId) {
    return null;
  }

  const curScale = targetChar.face.fullFaceScale ?? 1;
  const curOffX = targetChar.face.fullFaceOffsetX ?? 0;
  const curOffY = targetChar.face.fullFaceOffsetY ?? 0;

  let nextScale = curScale;
  let nextOffX = curOffX;
  let nextOffY = curOffY;
  let nextRemoveBg = targetChar.face.fullFaceRemoveBackground;
  let matchedAdjustment = false;

  const isSlight = /\b(slightly|a\s+bit|a\s+little|tiny\s+bit)\b/.test(positiveLower);
  const isMuch = /\b(much|way|a\s+lot|significantly)\b/.test(positiveLower);

  if (/\b(smaller|shrink|reduce|scale\s+down|tinier)\b/.test(positiveLower)) {
    const factor = isMuch ? 0.75 : isSlight ? 0.88 : 0.84;
    nextScale = clamp(Number((curScale * factor).toFixed(3)), 0.3, 1.8);
    matchedAdjustment = true;
  } else if (/\b(bigger|larger|enlarge|scale\s+up|increase)\b/.test(positiveLower)) {
    const factor = isMuch ? 1.28 : isSlight ? 1.12 : 1.18;
    nextScale = clamp(Number((curScale * factor).toFixed(3)), 0.3, 1.8);
    matchedAdjustment = true;
  }

  const step = isMuch ? 0.1 : isSlight ? 0.04 : 0.06;
  if (/\b(up|upward|upwards|higher)\b/.test(positiveLower)) {
    nextOffY = clamp(Number((curOffY + step).toFixed(3)), -0.45, 0.45);
    matchedAdjustment = true;
  } else if (/\b(down|downward|downwards|lower)\b/.test(positiveLower)) {
    nextOffY = clamp(Number((curOffY - step).toFixed(3)), -0.45, 0.45);
    matchedAdjustment = true;
  }

  if (/\b(?:to\s+the\s+|slightly\s+|move\s+(?:the\s+face\s+)?)?left\b/.test(positiveLower)) {
    nextOffX = clamp(Number((curOffX - step).toFixed(3)), -0.45, 0.45);
    matchedAdjustment = true;
  } else if (/\b(?:to\s+the\s+|slightly\s+|move\s+(?:the\s+face\s+)?)?right\b/.test(positiveLower)) {
    nextOffX = clamp(Number((curOffX + step).toFixed(3)), -0.45, 0.45);
    matchedAdjustment = true;
  }

  if (/\b(center|recenter|re-center)\b/.test(positiveLower)) {
    nextOffX = 0;
    nextOffY = 0;
    matchedAdjustment = true;
  }

  if (/\b(remove|transparent|clear)\s+(?:the\s+)?background\b/.test(positiveLower)) {
    nextRemoveBg = true;
    matchedAdjustment = true;
  } else if (/\b(keep|restore|show)\s+(?:the\s+)?background\b/.test(positiveLower)) {
    nextRemoveBg = false;
    matchedAdjustment = true;
  }

  if (!matchedAdjustment) {
    return null;
  }

  return {
    summary: `Adjusted ${targetChar.name}'s applied face image.`,
    operations: [
      {
        type: 'set_face',
        targetId,
        fullFaceScale: nextScale,
        fullFaceOffsetX: nextOffX,
        fullFaceOffsetY: nextOffY,
        ...(typeof nextRemoveBg === 'boolean'
          ? { fullFaceRemoveBackground: nextRemoveBg }
          : {}),
      },
    ],
  };
}
