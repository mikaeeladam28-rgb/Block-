import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOperationsToState,
  createInitialSceneState,
  normalizeColorHex,
} from './sceneSchema';
import { normalizeOperations } from './normalizeOperations';
import { computeRigPose } from './rigKinematics';
import { evaluateTimeline } from './timelinePlayer';

test('initial scene has one neutral gray Roblox character on flat gray plane with zero props', () => {
  const initial = createInitialSceneState();
  assert.equal(initial.characters.length, 1);
  assert.equal(initial.characters[0].id, 'main');
  assert.deepEqual(initial.characters[0].position, [0, 0, 0]);
  assert.equal(initial.characters[0].animation, 'idle');
  assert.equal(initial.props.length, 0);
  assert.equal(initial.environment.groundMode, 'flat_gray');
  assert.equal(initial.environment.grassDensity, 0);
});

test('transform_character moves character 5m left while preserving appearance and state', () => {
  const initial = createInitialSceneState();
  const next = applyOperationsToState(initial, [
    { type: 'transform_character', targetId: 'main', deltaPosition: [-5, 0, 0] },
  ]);
  assert.deepEqual(next.characters[0].position, [-5, 0, 0]);
  assert.equal(next.characters[0].rotationYDeg, 0);
  assert.equal(next.characters[0].colors.torso, initial.characters[0].colors.torso);
});

test('adding bushes and grass preserves existing character and seats props at y=0', () => {
  const initial = createInitialSceneState();
  const next = applyOperationsToState(initial, [
    { type: 'set_environment', groundMode: 'grass', grassDensity: 0.8 },
    { type: 'spawn_prop', id: 'bush_1', kind: 'bush', position: [3, 5, 2] },
    { type: 'spawn_prop', id: 'bush_2', kind: 'bush', position: [-3, -2, 1] },
  ]);
  assert.equal(next.characters.length, 1);
  assert.equal(next.environment.groundMode, 'grass');
  assert.equal(next.props.length, 2);
  assert.equal(next.props[0].position[1], 0);
  assert.equal(next.props[1].position[1], 0);
});

test('reset_scene restores clean initial single-character flat gray state', () => {
  const initial = createInitialSceneState();
  const modified = applyOperationsToState(initial, [
    { type: 'set_environment', groundMode: 'grass' },
    { type: 'spawn_prop', id: 'tree_1', kind: 'tree', position: [4, 0, -4] },
    { type: 'set_animation', animation: 'walk' },
  ]);
  const reset = applyOperationsToState(modified, [{ type: 'reset_scene' }]);
  assert.equal(reset.props.length, 0);
  assert.equal(reset.environment.groundMode, 'flat_gray');
  assert.equal(reset.characters[0].animation, 'idle');
});

test('rig kinematics: idle is neutral upright, walk has alternating legs and opposing arms', () => {
  const idlePose = computeRigPose('idle', 1.2);
  assert.equal(idlePose.leftHipRot.x, 0);
  assert.equal(idlePose.rightHipRot.x, 0);
  assert.equal(idlePose.leftShoulderRot.x, 0);
  assert.equal(idlePose.rightShoulderRot.x, 0);

  // Pick a phase where sin(cycle) is strongly positive
  const walkPose = computeRigPose('walk', Math.PI / (2 * 6.2));
  assert.ok(walkPose.leftHipRot.x < -0.4, 'left leg swings forward');
  assert.ok(walkPose.rightHipRot.x > 0.4, 'right leg swings backward');
  assert.ok(walkPose.leftShoulderRot.x > 0.3, 'left arm opposes left leg');
  assert.ok(walkPose.rightShoulderRot.x < -0.3, 'right arm opposes right leg');
  assert.ok(walkPose.leftElbowRot.x < 0, 'elbow bends forward');
});

test('set_clothing and set_hair are independently editable and preserve unrelated character & scene state', () => {
  const initial = createInitialSceneState();
  const withShirtAndProp = applyOperationsToState(initial, [
    { type: 'spawn_prop', id: 'bush_1', kind: 'bush', position: [3, 0, 2] },
    {
      type: 'set_clothing',
      targetId: 'main',
      upper: {
        kind: 'tshirt',
        color: '#f8fafc',
        frontGraphicImageId: 'ref_2',
        graphicScale: 0.72,
      },
      lower: { kind: 'trousers', color: '#1e3a5f', fit: 'slim' },
      shoes: { kind: 'sneakers', color: '#111827', soleColor: '#ffffff' },
    },
  ]);

  assert.equal(withShirtAndProp.characters[0].upperGarment.kind, 'tshirt');
  assert.equal(withShirtAndProp.characters[0].upperGarment.sleeveLength, 'short');
  assert.equal(
    withShirtAndProp.characters[0].upperGarment.frontGraphicImageId,
    'ref_2',
  );
  assert.equal(withShirtAndProp.characters[0].lowerGarment.fit, 'slim');
  assert.equal(withShirtAndProp.characters[0].shoes.kind, 'sneakers');

  // Now edit ONLY hair and verify shirt, graphic, trousers, shoes, and props stay intact
  const withHair = applyOperationsToState(withShirtAndProp, [
    {
      type: 'set_hair',
      targetId: 'main',
      style: 'parted_curtains',
      color: '#3b271c',
    },
  ]);

  assert.equal(withHair.characters[0].hair.style, 'parted_curtains');
  assert.equal(withHair.characters[0].hair.color, '#3b271c');
  assert.equal(withHair.characters[0].upperGarment.frontGraphicImageId, 'ref_2');
  assert.equal(withHair.characters[0].lowerGarment.kind, 'trousers');
  assert.equal(withHair.characters[0].shoes.kind, 'sneakers');
  assert.equal(withHair.props.length, 1);
});

test('normalizeColorHex parses hex, shorthand hex, rgb(), and named colors', () => {
  assert.equal(normalizeColorHex('#FFFFFF'), '#ffffff');
  assert.equal(normalizeColorHex('#0af'), '#00aaff');
  assert.equal(normalizeColorHex('rgb(255, 0, 128)'), '#ff0080');
  assert.equal(normalizeColorHex('black'), '#111827');
  assert.equal(normalizeColorHex('not-a-color'), null);
});

test('set_face supports glowing/pulsing eyes, asymmetric eyes, and removing mouth independently', () => {
  const initial = createInitialSceneState();
  const s1 = applyOperationsToState(initial, [
    {
      type: 'set_face',
      bothEyes: {
        shape: 'anime',
        scleraColor: '#FFFFFF',
        irisColor: '#00aaff',
        glowColor: '#00aaff',
        glowPulseToColor: '#FFFFFF',
        glowIntensity: 2.2,
      },
    },
  ]);
  assert.equal(s1.characters[0].face.leftEye.glowColor, '#00aaff');
  assert.equal(s1.characters[0].face.leftEye.glowPulseToColor, '#ffffff');
  assert.equal(s1.characters[0].face.rightEye.irisColor, '#00aaff');

  const s2 = applyOperationsToState(s1, [
    {
      type: 'set_face',
      leftEye: { irisColor: '#ef4444', glowColor: '#ef4444' },
      rightEye: { irisColor: '#9333ea', glowIntensity: 0 },
      mouth: { visible: false, style: 'none' },
    },
  ]);
  assert.equal(s2.characters[0].face.leftEye.irisColor, '#ef4444');
  assert.equal(s2.characters[0].face.rightEye.irisColor, '#9333ea');
  assert.equal(s2.characters[0].face.rightEye.glowIntensity, 0);
  assert.equal(s2.characters[0].face.mouth.visible, false);
});

test('set_body, set_cape, and trigger_ability mutate character modularly', () => {
  const initial = createInitialSceneState();
  const blacked = applyOperationsToState(initial, [
    {
      type: 'set_body',
      headShape: 'round',
      proportions: { armScale: [1.2, 1.1, 1.2], handScale: 1.3 },
      colors: { all: 'black', leftHand: '#f5d0b5' },
    },
    { type: 'set_cape', enabled: true, color: '#dc2626', length: 1.25 },
  ]);
  assert.equal(blacked.characters[0].headShape, 'round');
  assert.equal(blacked.characters[0].colors.torso, '#111827');
  assert.equal(blacked.characters[0].colors.leftHand, '#f5d0b5');
  assert.equal(blacked.characters[0].colors.rightHand, '#111827');
  assert.equal(blacked.characters[0].cape.enabled, true);
  assert.equal(blacked.characters[0].cape.color, '#dc2626');

  const invis = applyOperationsToState(blacked, [
    { type: 'trigger_ability', ability: 'invisible' },
  ]);
  assert.ok(invis.characters[0].opacity < 0.15);

  const superJump = applyOperationsToState(invis, [
    { type: 'trigger_ability', ability: 'super_jump', height: 12 },
  ]);
  assert.equal(superJump.timeline.active, true);
  assert.equal(superJump.timeline.steps[1].jumpArcHeight, 12);
});

test('evaluateTimeline computes run -> jump arc -> land trajectory and camera cues', () => {
  const base = createInitialSceneState();
  const scripted = applyOperationsToState(base, [
    {
      type: 'run_sequence',
      loop: false,
      steps: [
        {
          id: 'run1',
          startTime: 0,
          duration: 1.0,
          animation: 'run',
          moveTo: [4, 0, 0],
          camera: { shot: 'low_angle', tracking: true, movementMode: 'follow' },
        },
        {
          id: 'jump2',
          startTime: 1.0,
          duration: 1.0,
          animation: 'jump',
          moveTo: [8, 0, 0],
          jumpArcHeight: 4,
        },
      ],
    },
  ]);

  const midRun = evaluateTimeline(scripted.timeline, 0.5, scripted.characters);
  assert.equal(midRun.characters.main.animation, 'run');
  assert.ok(midRun.characters.main.position[0] > 1.5 && midRun.characters.main.position[0] < 2.5);
  assert.ok(Math.abs(midRun.characters.main.rotationYDeg - 90) < 1);
  assert.equal(midRun.camera?.shot, 'low_angle');

  const apexJump = evaluateTimeline(scripted.timeline, 1.5, scripted.characters);
  assert.equal(apexJump.characters.main.animation, 'jump');
  assert.ok(apexJump.characters.main.position[1] > 3.9, 'character reaches ~4m jump peak');

  const endFrame = evaluateTimeline(scripted.timeline, 2.2, scripted.characters);
  assert.equal(endFrame.finished, true);
  assert.deepEqual(endFrame.characters.main.position, [8, 0, 0]);
});

test('high-fidelity face & swept-up golden hair reconstruction preserves all granular features', () => {
  const initial = createInitialSceneState();
  const normalized = normalizeOperations([
    {
      type: 'set_body',
      targetId: 'main',
      colors: { head: '#f2c18d', leftHand: '#f2c18d', rightHand: '#f2c18d' },
    },
    {
      type: 'set_hair',
      targetId: 'main',
      style: 'swept_up',
      color: '#eab308',
      highlightColor: '#fde047',
      volume: 1.15,
      spikiness: 1.1,
      bangsStyle: 'swept_up',
      fadeSides: true,
    },
    {
      type: 'set_face',
      targetId: 'main',
      bothEyes: {
        shape: 'narrow',
        scleraColor: '#ffffff',
        irisColor: '#1e293b',
        pupilColor: '#0f172a',
        widthScale: 1.1,
        heightScale: 0.85,
        tiltDeg: 6,
        eyelidStyle: 'upper_line',
        eyelidColor: '#111827',
      },
      eyebrows: {
        visible: true,
        style: 'thick',
        color: '#111827',
        thickness: 1.5,
        tiltDeg: -12,
      },
      mouth: {
        visible: true,
        style: 'smirk',
        side: 'right',
        widthScale: 1.05,
      },
      facialLines: [
        {
          id: 'cheek_1',
          kind: 'cheek_line',
          side: 'right',
          x: 0.42,
          y: -0.22,
          length: 0.34,
          angleDeg: -32,
          curve: 0.08,
          thickness: 1.15,
          color: '#3b2314',
        },
      ],
    },
  ]);

  const next = applyOperationsToState(initial, normalized);
  const ch = next.characters[0];
  assert.equal(ch.colors.head, '#f2c18d');
  assert.equal(ch.hair.style, 'swept_up');
  assert.equal(ch.hair.color, '#eab308');
  assert.equal(ch.hair.bangsStyle, 'swept_up');
  assert.equal(ch.hair.fadeSides, true);
  assert.equal(ch.face.leftEye.shape, 'narrow');
  assert.equal(ch.face.leftEye.widthScale, 1.1);
  assert.equal(ch.face.leftEye.eyelidStyle, 'upper_line');
  assert.equal(ch.face.eyebrows.style, 'thick');
  assert.equal(ch.face.eyebrows.thickness, 1.5);
  assert.equal(ch.face.eyebrows.tiltDeg, -12);
  assert.equal(ch.face.mouth.style, 'smirk');
  assert.equal(ch.face.mouth.side, 'right');
  assert.equal(ch.face.facialLines.length, 1);
  assert.equal(ch.face.facialLines[0].kind, 'cheek_line');
});

test('high-fidelity tracksuit reconstruction preserves exact panels, trimLines, red X patch, 333, and existing face/hair', () => {
  const withFace = applyOperationsToState(
    createInitialSceneState(),
    normalizeOperations([
      {
        type: 'set_hair',
        style: 'swept_up',
        color: '#eab308',
      },
      {
        type: 'set_face',
        mouth: { style: 'smirk', side: 'right' },
        facialLines: [{ id: 'c1', kind: 'cheek_line', x: 0.4, y: -0.2 }],
      },
    ]),
  );

  const tracksuitOps = normalizeOperations([
    {
      type: 'set_clothing',
      targetId: 'main',
      upper: {
        kind: 'tracksuit_jacket',
        color: '#0f5c55',
        secondaryColor: '#f8fafc',
        collarStyle: 'stand_collar',
        closure: 'zipper',
        zipperColor: '#e2e8f0',
        trimColor: '#f8fafc',
        cuffColor: '#f8fafc',
        panels: [
          { surface: 'front', shape: 'rect', x: 0.16, y: 0.5, w: 0.28, h: 0.94, color: '#0c4a44' },
        ],
        trimLines: [
          { surface: 'front', x1: 0.3, y1: 0.02, x2: 0.3, y2: 0.94, color: '#f8fafc', thickness: 0.022 },
        ],
        patches: [
          {
            surface: 'front',
            kind: 'patch_x',
            x: 0.22,
            y: 0.28,
            w: 0.16,
            h: 0.16,
            backgroundColor: '#dc2626',
            foregroundColor: '#ffffff',
          },
          {
            surface: 'front',
            kind: 'number',
            x: 0.78,
            y: 0.28,
            w: 0.22,
            h: 0.13,
            foregroundColor: '#f8fafc',
            text: '333',
            fontWeight: 'black',
          },
        ],
      },
      lower: {
        kind: 'trousers',
        color: '#0f5c55',
        secondaryColor: '#f8fafc',
        panels: [
          { surface: 'legs_lower', shape: 'rect', x: 0.5, y: 0.86, w: 1.0, h: 0.14, color: '#f8fafc' },
        ],
      },
    },
  ]);

  const result = applyOperationsToState(withFace, tracksuitOps);
  const ch = result.characters[0];

  // Clothing details verified
  assert.equal(ch.upperGarment.kind, 'tracksuit_jacket');
  assert.equal(ch.upperGarment.sleeveLength, 'long');
  assert.equal(ch.upperGarment.collarStyle, 'stand_collar');
  assert.equal(ch.upperGarment.closure, 'zipper');
  assert.equal(ch.upperGarment.patches?.length, 2);
  assert.equal(ch.upperGarment.patches?.[0].kind, 'patch_x');
  assert.equal(ch.upperGarment.patches?.[0].backgroundColor, '#dc2626');
  assert.equal(ch.upperGarment.patches?.[1].text, '333');
  assert.equal(ch.lowerGarment.panels?.[0].surface, 'legs_lower');
  assert.equal(ch.lowerGarment.panels?.[0].color, '#f8fafc');

  // Unrelated face and hair preserved!
  assert.equal(ch.hair.style, 'swept_up');
  assert.equal(ch.hair.color, '#eab308');
  assert.equal(ch.face.mouth.style, 'smirk');
  assert.equal(ch.face.facialLines.length, 1);
});

test('PS2-style 2D face texture fields, asymmetrical eyebrows, and independent edits persist cleanly', async () => {
  const { headYToAtlasV } = await import('./robloxFace');
  const vMouth = headYToAtlasV(0.365);
  const vEye = headYToAtlasV(0.68);
  const vBrow = headYToAtlasV(0.865);
  assert.ok(vMouth >= 0.1 && vMouth < vEye && vEye < vBrow && vBrow <= 0.9);

  const initial = createInitialSceneState();
  const styledOps = normalizeOperations([
    {
      type: 'set_hair',
      style: 'swept_up',
      color: '#e58f1a',
      highlightColor: '#fbbf24',
      rootColor: '#c26a0c',
      spikiness: 0.35,
    },
    {
      type: 'set_face',
      bothEyes: {
        shape: 'narrow',
        scleraColor: '#ffffff',
        irisColor: '#1e293b',
        irisScale: 0.95,
        lowerLidOpacity: 0.45,
      },
      eyebrows: {
        visible: true,
        style: 'thick',
        color: '#111827',
        thickness: 1.45,
        leftOffsetY: 0.03,
        rightOffsetY: -0.01,
        leftArch: 0.45,
        rightArch: 0.15,
        leftWidthScale: 1.05,
        rightWidthScale: 0.95,
        leftOffsetX: 0.02,
        rightOffsetX: -0.01,
      },
      nose: { visible: true, style: 'minimal_2d', color: '#9a6b4c', scale: 0.85 },
      mouth: { visible: true, style: 'smirk', side: 'right', curve: 0.4, offsetX: 0.03 },
      facialLines: [
        {
          id: 'cheek_1',
          kind: 'cheek_line',
          side: 'right',
          x: 0.42,
          y: -0.22,
          tapered: true,
        },
      ],
    },
  ]);

  const styled = applyOperationsToState(initial, styledOps);
  const f1 = styled.characters[0].face;
  assert.equal(f1.leftEye.irisScale, 0.95);
  assert.equal(f1.leftEye.lowerLidOpacity, 0.45);
  assert.equal(f1.eyebrows.leftOffsetY, 0.03);
  assert.equal(f1.eyebrows.rightOffsetY, -0.01);
  assert.equal(f1.eyebrows.leftArch, 0.45);
  assert.equal(f1.eyebrows.rightArch, 0.15);
  assert.equal(f1.eyebrows.leftWidthScale, 1.05);
  assert.equal(f1.eyebrows.rightWidthScale, 0.95);
  assert.equal(f1.eyebrows.leftOffsetX, 0.02);
  assert.equal(f1.eyebrows.rightOffsetX, -0.01);
  assert.equal(f1.nose.style, 'minimal_2d');
  assert.equal(f1.mouth.curve, 0.4);
  assert.equal(f1.mouth.offsetX, 0.03);
  assert.equal(f1.facialLines[0].tapered, true);

  // Independent facial edit: make eyes glow red and remove mouth while keeping brows, cheek line, nose, and hair intact
  const edited = applyOperationsToState(
    styled,
    normalizeOperations([
      {
        type: 'set_face',
        bothEyes: { irisColor: '#ef4444', glowColor: '#ef4444', glowIntensity: 2.5 },
        mouth: { visible: false, style: 'none' },
      },
    ]),
  );
  const f2 = edited.characters[0].face;
  assert.equal(f2.leftEye.irisColor, '#ef4444');
  assert.equal(f2.leftEye.glowIntensity, 2.5);
  assert.equal(f2.mouth.visible, false);
  assert.equal(f2.eyebrows.leftArch, 0.45);
  assert.equal(f2.facialLines.length, 1);
  assert.equal(f2.nose.style, 'minimal_2d');
  assert.equal(edited.characters[0].hair.color, '#e58f1a');
});

test('direct image-to-face detector handles literal placement, replacements, multi-char targeting, adjustments, reset, and defers creative prompts', async () => {
  const { detectDirectImageToFaceCommand } = await import('./directImageToFace');

  // 1. Literal prompt from user brief (must NOT be misread as creative despite "do not generate or redesign")
  const initial = applyOperationsToState(createInitialSceneState(), [
    { type: 'set_hair', style: 'swept_up', color: '#e58f1a' },
    { type: 'set_clothing', upper: { kind: 'tracksuit_jacket', color: '#0f5c55' } },
  ]);

  const direct = detectDirectImageToFaceCommand(
    "Replace the existing character's face with this uploaded image. Apply it directly to the front of the head. Preserve the original image exactly. Do not generate or redesign any facial features.",
    [{ id: 'img_face_1' }],
    initial,
  );
  assert.ok(direct);
  assert.equal(direct.operations.length, 1);
  assert.equal(direct.operations[0].type, 'set_face');
  if (direct.operations[0].type === 'set_face') {
    assert.equal(direct.operations[0].fullFaceImageId, 'img_face_1');
    assert.equal(direct.operations[0].fullFaceReplaceMode, true);
    assert.equal(direct.operations[0].fullFaceRemoveBackground, true);
  }

  const withFace = applyOperationsToState(initial, normalizeOperations(direct.operations));
  assert.equal(withFace.characters[0].face.fullFaceImageId, 'img_face_1');
  assert.equal(withFace.characters[0].face.fullFaceReplaceMode, true);
  // Unrelated hair & tracksuit stay untouched
  assert.equal(withFace.characters[0].hair.style, 'swept_up');
  assert.equal(withFace.characters[0].upperGarment.kind, 'tracksuit_jacket');

  // 2. Scale down & nudge upward adjustments
  const smallerRes = detectDirectImageToFaceCommand('Make the face slightly smaller.', [], withFace);
  assert.ok(smallerRes && smallerRes.operations[0].type === 'set_face');
  const afterSmaller = applyOperationsToState(withFace, normalizeOperations(smallerRes.operations));
  assert.ok((afterSmaller.characters[0].face.fullFaceScale ?? 1) < 1);

  const upRes = detectDirectImageToFaceCommand('Move the face slightly upwards.', [], afterSmaller);
  assert.ok(upRes && upRes.operations[0].type === 'set_face');
  const afterUp = applyOperationsToState(afterSmaller, normalizeOperations(upRes.operations));
  assert.ok((afterUp.characters[0].face.fullFaceOffsetY ?? 0) > 0);
  assert.equal(afterUp.characters[0].face.fullFaceImageId, 'img_face_1');

  // 3. Keep background flag + multi-character targeting
  const twoChars = applyOperationsToState(afterUp, [{ type: 'spawn_character', id: 'char_2', name: 'Character 2', position: [3, 0, 0] }]);
  const char2Res = detectDirectImageToFaceCommand(
    'Apply this face to character two and keep the background.',
    [{ id: 'img_face_2' }],
    twoChars,
  );
  assert.ok(char2Res && char2Res.operations[0].type === 'set_face');
  assert.equal(char2Res.operations[0].targetId, 'char_2');
  assert.equal(char2Res.operations[0].fullFaceRemoveBackground, false);
  const afterChar2 = applyOperationsToState(twoChars, normalizeOperations(char2Res.operations));
  assert.equal(afterChar2.characters[1].face.fullFaceImageId, 'img_face_2');
  assert.equal(afterChar2.characters[0].face.fullFaceImageId, 'img_face_1');

  // 4. Remove applied image / reset to original face
  const resetRes = detectDirectImageToFaceCommand('Reset to the original face.', [], afterChar2);
  assert.ok(resetRes);
  const afterReset = applyOperationsToState(afterChar2, normalizeOperations(resetRes.operations));
  assert.equal(afterReset.characters[0].face.fullFaceImageId, undefined);
  assert.equal(afterReset.characters[0].face.fullFaceReplaceMode, false);

  // 5. Creative reconstruction & compound commands must defer (return null) to AI Director
  assert.equal(
    detectDirectImageToFaceCommand('Create a face inspired by this image.', [{ id: 'img_1' }], initial),
    null,
  );
  assert.equal(
    detectDirectImageToFaceCommand('Put this image on the face and give him swept up golden hair.', [{ id: 'img_1' }], initial),
    null,
  );
});

test('geminiRetryPolicy detects daily Free Tier quota exhaustion, fails over to gemini-3.1-flash-lite, and formats 429 errors cleanly', async () => {
  const {
    FALLBACK_GEMINI_MODEL,
    GeminiModelTracker,
    PRIMARY_GEMINI_MODEL,
    isDailyQuotaExhaustedError,
    isTransientBackoffError,
    parseGeminiErrorResponse,
    shouldFailoverModel,
  } = await import('./geminiRetryPolicy');

  const sample429 = JSON.stringify({
    error: {
      code: 429,
      message:
        'You exceeded your current quota, please check your plan and billing details. Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-4-hydrogen. Please retry in 22h9m13.58s.',
      status: 'RESOURCE_EXHAUSTED',
      details: [{ retryDelay: '79753s' }],
    },
  });

  assert.equal(isDailyQuotaExhaustedError(sample429), true);
  assert.equal(isTransientBackoffError(sample429), false);
  assert.equal(shouldFailoverModel(sample429), true);

  const tracker = new GeminiModelTracker();
  assert.deepEqual(tracker.getCandidateModels(1000), [
    PRIMARY_GEMINI_MODEL,
    FALLBACK_GEMINI_MODEL,
  ]);
  tracker.markExhausted(PRIMARY_GEMINI_MODEL, sample429, 1000);
  assert.deepEqual(tracker.getCandidateModels(2000), [FALLBACK_GEMINI_MODEL]);
  assert.deepEqual(tracker.getCandidateModels(1000 + 31 * 60 * 1000), [
    PRIMARY_GEMINI_MODEL,
    FALLBACK_GEMINI_MODEL,
  ]);

  const parsedJsonErr = parseGeminiErrorResponse(sample429);
  assert.equal(parsedJsonErr.statusCode, 429);
  assert.match(parsedJsonErr.message, /Settings > Secrets/i);

  const parsedRaw429 = parseGeminiErrorResponse('429 RESOURCE_EXHAUSTED quota exceeded');
  assert.equal(parsedRaw429.statusCode, 429);
  assert.match(parsedRaw429.message, /quota/i);
});

test('sceneHistory supports multi-step Undo, Redo, branch clearing, and undoable Reset Scene', async () => {
  const {
    canRedoHistory,
    canUndoHistory,
    commitSceneHistory,
    createHistoryState,
    redoSceneHistory,
    resetSceneHistoryWithUndo,
    undoSceneHistory,
  } = await import('./sceneHistory');

  let h = createHistoryState(createInitialSceneState());
  assert.equal(canUndoHistory(h), false);
  assert.equal(canRedoHistory(h), false);

  const step1 = applyOperationsToState(h.present, [
    { type: 'transform_character', targetId: 'main', position: [3, 0, 2] },
  ]);
  h = commitSceneHistory(h, step1);

  const step2 = applyOperationsToState(h.present, [
    { type: 'spawn_prop', id: 'tree_1', kind: 'tree', position: [-4, 0, -2] },
  ]);
  h = commitSceneHistory(h, step2);

  const step3 = applyOperationsToState(h.present, [
    { type: 'set_camera', mode: 'target', shot: 'close_up', distance: 4.5, heightOffset: 0.4 },
  ]);
  h = commitSceneHistory(h, step3);

  assert.equal(h.past.length, 3);
  assert.equal(canUndoHistory(h), true);

  // Undo 3 -> 2 -> 1 -> 0
  h = undoSceneHistory(h);
  assert.equal(h.present.camera.shot, 'default');
  assert.equal(h.present.props.length, 1);

  h = undoSceneHistory(h);
  assert.equal(h.present.props.length, 0);
  assert.deepEqual(h.present.characters[0].position, [3, 0, 2]);

  // Redo step 2
  h = redoSceneHistory(h);
  assert.equal(h.present.props.length, 1);
  assert.equal(canRedoHistory(h), true);

  // New operation after Undo must clear Redo stack
  const branch = applyOperationsToState(h.present, [
    { type: 'set_hair', style: 'pompadour', color: '#111827' },
  ]);
  h = commitSceneHistory(h, branch);
  assert.equal(canRedoHistory(h), false);
  assert.equal(h.present.characters[0].hair.style, 'pompadour');

  // Reset Scene pushes previous state onto Undo so accidental resets can be undone
  h = resetSceneHistoryWithUndo(h);
  assert.equal(h.present.props.length, 0);
  assert.deepEqual(h.present.characters[0].position, [0, 0, 0]);
  assert.equal(h.present.characters[0].hair.style, 'none');
  assert.equal(canUndoHistory(h), true);

  h = undoSceneHistory(h);
  assert.equal(h.present.props.length, 1);
  assert.equal(h.present.characters[0].hair.style, 'pompadour');
});

test('faceAlignment trims transparent padding accurately and preserves aspect ratio with manual adjustments', async () => {
  const { computeAlignedFacePlacement, computeTrimmedFaceBounds } = await import(
    './faceAlignment'
  );

  // Create a 20x20 RGBA buffer with a centered 8x4 opaque rectangle surrounded by transparent padding
  const w = 20;
  const h = 20;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 8; y < 12; y++) {
    for (let x = 6; x < 14; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = 220;
      data[idx + 1] = 160;
      data[idx + 2] = 100;
      data[idx + 3] = 255;
    }
  }

  const bounds = computeTrimmedFaceBounds(data, w, h);
  assert.ok(bounds.minX >= 0.25 && bounds.minX <= 0.31);
  assert.ok(bounds.minY >= 0.35 && bounds.minY <= 0.41);
  assert.ok(bounds.spanX >= 0.38 && bounds.spanX <= 0.46);
  assert.ok(bounds.spanY >= 0.18 && bounds.spanY <= 0.26);

  // Aspect ratio of trimmed region (~2:1 wide) must be preserved at scale=1
  const placed = computeAlignedFacePlacement({
    naturalWidth: w,
    naturalHeight: h,
    trimmedBounds: bounds,
    scale: 1,
    widthScale: 1,
    heightScale: 1,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 10,
    opacity: 0.85,
  });
  const srcRatio = placed.srcW / placed.srcH;
  const dstRatio = placed.physW / placed.physH;
  assert.ok(Math.abs(srcRatio - dstRatio) < 0.05);
  assert.equal(placed.rotationDeg, 10);
  assert.equal(placed.opacity, 0.85);
});

test('robloxHair builds sculpted 3D meshes with valid finite vertices across all 16 hairstyles', async () => {
  const { buildRobloxHair } = await import('./robloxHair');
  const styles = [
    'buzz',
    'swept_up',
    'swept_back',
    'pompadour',
    'side_swept',
    'messy_spiky',
    'short_spiky',
    'wolf_cut',
    'parted_curtains',
    'layered_bangs',
    'bob',
    'long_flowing',
    'ponytail',
    'twin_tails',
    'curly_afro',
    'mohawk',
  ] as const;

  for (const style of styles) {
    const built = buildRobloxHair({
      style,
      color: '#e58f1a',
      highlightColor: '#fbbf24',
      rootColor: '#92400e',
      volume: 1.05,
      length: 1.0,
      partSide: 'center',
      crownLift: 1.15,
      hairlineShape: 'widows_peak',
      fadeSides: false,
    });
    let meshCount = 0;
    built.group.traverse((obj) => {
      if ('isMesh' in obj && obj.isMesh) {
        meshCount += 1;
        const posAttr = (obj as unknown as { geometry: { getAttribute: (k: string) => { array: ArrayLike<number> } } }).geometry.getAttribute('position');
        assert.ok(posAttr && posAttr.array.length > 0, `${style} mesh must have vertices`);
        for (let i = 0; i < posAttr.array.length; i++) {
          assert.ok(Number.isFinite(posAttr.array[i]), `${style} vertex must be finite`);
        }
      }
    });
    assert.ok(meshCount >= 2, `${style} should build multi-lock sculpted geometry`);
    built.dispose();
  }
});

test('timelinePlayer evaluates frontTracking + dollyOffset while character advances toward camera', () => {
  const base = createInitialSceneState();
  const seq = applyOperationsToState(
    base,
    normalizeOperations([
      {
        type: 'run_sequence',
        loop: false,
        steps: [
          {
            id: 'front_walk',
            startTime: 0,
            duration: 2.0,
            animation: 'walk',
            deltaPosition: [0, 0, 10],
            camera: {
              frontTracking: true,
              tracking: true,
              distance: 7,
              dollyOffset: [0, 0, 4],
              movementMode: 'follow',
            },
          },
        ],
      },
    ]),
  );

  const mid = evaluateTimeline(seq.timeline, 1.0, seq.characters);
  assert.equal(mid.characters.main.animation, 'walk');
  assert.ok(mid.characters.main.position[2] > 4 && mid.characters.main.position[2] < 6);
  assert.equal(mid.camera?.frontTracking, true);
  assert.equal(mid.camera?.distance, 7);
  assert.deepEqual(mid.camera?.dollyOffset, [0, 0, 4]);
});

test('set_camera supports Free Camera mode, target character resolution, distance, and heightOffset without mutating characters', () => {
  const base = applyOperationsToState(createInitialSceneState(), [
    { type: 'spawn_character', id: 'char_2', name: 'Character 2', position: [6, 0, -2] },
  ]);

  const focused = applyOperationsToState(
    base,
    normalizeOperations([
      {
        type: 'set_camera',
        mode: 'target',
        targetId: 'character two',
        distance: 5.5,
        heightOffset: 1.25,
        shot: 'medium',
      },
    ]),
  );
  assert.equal(focused.camera.mode, 'target');
  assert.equal(focused.camera.targetId, 'char_2');
  assert.equal(focused.camera.distance, 5.5);
  assert.equal(focused.camera.heightOffset, 1.25);
  assert.equal(focused.characters[0].rotationYDeg, 0);
  assert.equal(focused.characters[1].rotationYDeg, 0);

  const freeCam = applyOperationsToState(
    focused,
    normalizeOperations([
      {
        type: 'set_camera',
        mode: 'free',
        freePosition: [-8, 5, 12],
        freeYawDeg: 35,
        freePitchDeg: -10,
      },
    ]),
  );
  assert.equal(freeCam.camera.mode, 'free');
  assert.deepEqual(freeCam.camera.freePosition, [-8, 5, 12]);
  assert.equal(freeCam.camera.freeYawDeg, 35);
  assert.equal(freeCam.camera.freePitchDeg, -10);
});


