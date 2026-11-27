import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Focus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  CameraControlMode,
  CharacterState,
  FaceState,
  SceneState,
} from '../engine/sceneSchema';
import type { ViewportCameraHandle } from './Viewport3D';

interface StudioControlsProps {
  sceneState: SceneState;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onRequestReset: () => void;
  onSetCamera: (
    patch: Partial<SceneState['camera']>,
    commitToHistory?: boolean,
  ) => void;
  onUpdateFacePreview: (
    targetId: string,
    facePatch: Partial<FaceState>,
    commitToHistory: boolean,
  ) => void;
  onBeginDragHistory: () => void;
  onResetFaceAlignment: (targetId: string) => void;
  onRemoveFaceImage: (targetId: string) => void;
  cameraHandleRef: React.RefObject<ViewportCameraHandle | null>;
}

interface SliderRowProps {
  label: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onDragStart: () => void;
  onChange: (val: number) => void;
  onCommit: (val: number) => void;
}

function SliderRow({
  label,
  testId,
  value,
  min,
  max,
  step,
  displayValue,
  onDragStart,
  onChange,
  onCommit,
}: SliderRowProps) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600">
        <span>{label}</span>
        <span className="tabular-nums text-slate-900">{displayValue}</span>
      </div>
      <input
        type="range"
        data-testid={testId}
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={onDragStart}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={(e) => onCommit(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => onCommit(Number((e.target as HTMLInputElement).value))}
        className="h-1.5 w-full cursor-pointer accent-slate-900"
      />
    </label>
  );
}

export default function StudioControls({
  sceneState,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onRequestReset,
  onSetCamera,
  onUpdateFacePreview,
  onBeginDragHistory,
  onResetFaceAlignment,
  onRemoveFaceImage,
  cameraHandleRef,
}: StudioControlsProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'camera' | 'face'>('camera');
  const camDragCommittedRef = useRef(false);

  const cameraMode: CameraControlMode = sceneState.camera.mode ?? 'target';
  const activeTargetId =
    sceneState.camera.targetId &&
    sceneState.characters.some((c) => c.id === sceneState.camera.targetId)
      ? sceneState.camera.targetId
      : sceneState.characters[0]?.id ?? 'main';

  const activeChar: CharacterState | undefined =
    sceneState.characters.find((c) => c.id === activeTargetId) ??
    sceneState.characters[0];

  const hasCustomFace = Boolean(activeChar?.face.fullFaceImageId);

  const currentDistance = sceneState.camera.distance ?? 8.5;
  const currentHeightOffset = sceneState.camera.heightOffset ?? 0;

  return (
    <>
      {/* Top-Left Compact Toolbar: Undo / Redo / Reset / Controls Toggle */}
      <div className="pointer-events-none fixed left-3 top-3 z-20 flex flex-wrap items-center gap-1.5 sm:left-4 sm:top-4">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-300/90 bg-white/95 p-1 shadow-sm">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            data-testid="undo-button"
            aria-label="Undo (Ctrl+Z)"
            title="Undo (Ctrl+Z)"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            data-testid="redo-button"
            aria-label="Redo (Ctrl+Shift+Z)"
            title="Redo (Ctrl+Shift+Z)"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Redo</span>
          </button>

          <div className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden="true" />

          <button
            type="button"
            onClick={onRequestReset}
            data-testid="reset-scene-button"
            aria-label="Reset scene"
            title="Reset scene"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          data-testid="studio-controls-toggle"
          aria-expanded={panelOpen}
          aria-label="Toggle studio controls"
          className={`pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
            panelOpen
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-300/90 bg-white/95 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Controls</span>
          {hasCustomFace && (
            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
              Face
            </span>
          )}
        </button>
      </div>

      {/* Collapsible Compact Controls Drawer (Top-Right, Clear of WebGL Center) */}
      {panelOpen && (
        <aside
          data-testid="studio-controls-panel"
          aria-label="Studio Controls"
          className="fixed left-3 right-3 top-14 z-20 flex max-h-[calc(100vh-170px)] flex-col overflow-hidden rounded-2xl border border-slate-300/90 bg-white/95 shadow-[0_12px_32px_rgba(15,23,42,0.14)] sm:left-auto sm:right-4 sm:top-4 sm:max-h-[calc(100vh-140px)] sm:w-[300px]"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('camera')}
                data-testid="tab-camera-controls"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === 'camera'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Camera
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('face')}
                data-testid="tab-face-alignment"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === 'face'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Smile className="h-3.5 w-3.5" aria-hidden="true" />
                Face Align
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Close studio controls"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-y-auto p-3.5">
            {activeTab === 'camera' ? (
              <div className="space-y-3.5">
                {/* Camera Mode Switch */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Camera Mode
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      data-testid="camera-mode-target"
                      onClick={() =>
                        onSetCamera({
                          mode: 'target',
                          targetId: activeTargetId,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        cameraMode === 'target'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Focus className="h-3.5 w-3.5" aria-hidden="true" />
                      Target
                    </button>
                    <button
                      type="button"
                      data-testid="camera-mode-free"
                      onClick={() =>
                        onSetCamera({
                          mode: 'free',
                          movementMode: 'static',
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        cameraMode === 'free'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Free Cam
                    </button>
                  </div>
                </div>

                {/* Target Character Selector */}
                <div>
                  <label
                    htmlFor="camera-character-select"
                    className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Active Character
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      id="camera-character-select"
                      data-testid="camera-character-select"
                      value={activeTargetId}
                      onChange={(e) =>
                        onSetCamera({
                          mode: 'target',
                          targetId: e.target.value,
                        })
                      }
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                    >
                      {sceneState.characters.map((ch, idx) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.name || `Character ${idx + 1}`} ({ch.id})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      data-testid="focus-selected-button"
                      onClick={() =>
                        onSetCamera({
                          mode: 'target',
                          targetId: activeTargetId,
                          shot: sceneState.camera.shot === 'default' ? 'medium' : sceneState.camera.shot,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      title="Focus camera on selected character"
                    >
                      <Focus className="h-3.5 w-3.5" aria-hidden="true" />
                      Focus
                    </button>
                  </div>
                </div>

                {cameraMode === 'target' ? (
                  <>
                    {/* Quick Framing Presets */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="camera-front-view"
                        onClick={() =>
                          onSetCamera({
                            mode: 'target',
                            targetId: activeTargetId,
                            shot: 'close_up',
                            orbitYawDeg: 0,
                            orbitPitchDeg: 0,
                            distance: 4.0,
                            heightOffset: 0,
                            frontTracking: false,
                            movementMode: 'static',
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Front View
                      </button>
                      <button
                        type="button"
                        data-testid="camera-default-view"
                        onClick={() =>
                          onSetCamera({
                            mode: 'target',
                            targetId: activeTargetId,
                            shot: 'default',
                            orbitYawDeg: 0,
                            orbitPitchDeg: 0,
                            distance: 8.9,
                            heightOffset: 0,
                            zoomFactor: 1,
                            frontTracking: false,
                            tracking: false,
                            movementMode: 'static',
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Default View
                      </button>
                    </div>

                    {/* Distance & Height Controls */}
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
                      <SliderRow
                        label="Distance"
                        testId="camera-distance-slider"
                        value={currentDistance}
                        min={2}
                        max={28}
                        step={0.5}
                        displayValue={`${currentDistance.toFixed(1)}m`}
                        onDragStart={() => {
                          if (!camDragCommittedRef.current) {
                            onBeginDragHistory();
                            camDragCommittedRef.current = true;
                          }
                        }}
                        onChange={(val) =>
                          onSetCamera(
                            {
                              mode: 'target',
                              targetId: activeTargetId,
                              distance: val,
                            },
                            false,
                          )
                        }
                        onCommit={(val) => {
                          camDragCommittedRef.current = false;
                          onSetCamera(
                            {
                              mode: 'target',
                              targetId: activeTargetId,
                              distance: val,
                            },
                            true,
                          );
                        }}
                      />

                      <SliderRow
                        label="Height Offset"
                        testId="camera-height-slider"
                        value={currentHeightOffset}
                        min={-2.5}
                        max={10}
                        step={0.25}
                        displayValue={`${currentHeightOffset >= 0 ? '+' : ''}${currentHeightOffset.toFixed(2)}m`}
                        onDragStart={() => {
                          if (!camDragCommittedRef.current) {
                            onBeginDragHistory();
                            camDragCommittedRef.current = true;
                          }
                        }}
                        onChange={(val) =>
                          onSetCamera(
                            {
                              mode: 'target',
                              targetId: activeTargetId,
                              heightOffset: val,
                            },
                            false,
                          )
                        }
                        onCommit={(val) => {
                          camDragCommittedRef.current = false;
                          onSetCamera(
                            {
                              mode: 'target',
                              targetId: activeTargetId,
                              heightOffset: val,
                            },
                            true,
                          );
                        }}
                      />
                    </div>

                    <p className="text-[11px] leading-snug text-slate-500">
                      Drag canvas to orbit 360°, right-drag to pan, scroll to zoom.
                    </p>
                  </>
                ) : (
                  <div
                    data-testid="free-camera-controls"
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5"
                  >
                    <p className="text-[11px] leading-snug text-slate-600">
                      Free Flight: use <strong className="font-semibold">WASD</strong> / Arrows
                      to move, <strong className="font-semibold">E/Space</strong> up,{' '}
                      <strong className="font-semibold">Q/Shift</strong> down, drag canvas to
                      look around.
                    </p>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        data-testid="free-cam-up"
                        onClick={() => cameraHandleRef.current?.nudgeFreeMove(0, 0, 1.2)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        Up
                      </button>
                      <button
                        type="button"
                        data-testid="free-cam-forward"
                        onClick={() => cameraHandleRef.current?.nudgeFreeMove(1.6, 0, 0)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        Fwd
                      </button>
                      <button
                        type="button"
                        data-testid="free-cam-down"
                        onClick={() => cameraHandleRef.current?.nudgeFreeMove(0, 0, -1.2)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        Down
                      </button>

                      <button
                        type="button"
                        data-testid="free-cam-left"
                        onClick={() => cameraHandleRef.current?.nudgeFreeMove(0, -1.6, 0)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        Left
                      </button>
                      <button
                        type="button"
                        data-testid="free-cam-back"
                        onClick={() => cameraHandleRef.current?.nudgeFreeMove(-1.6, 0, 0)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        Back
                      </button>
                      <button
                        type="button"
                        data-testid="free-cam-right"
                        onClick={() => cameraHandleRef.current?.nudgeFreeMove(0, 1.6, 0)}
                        className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Right
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3" data-testid="face-alignment-controls">
                {!hasCustomFace ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                    <p className="text-xs font-medium text-slate-700">
                      No direct face image applied on {activeChar?.name || 'character'}.
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Attach an image below and ask to put it on the character&apos;s
                      face to fine-tune scale, position, rotation, and opacity here.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Face Image Placement
                      </span>
                      <button
                        type="button"
                        data-testid="face-reset-alignment"
                        onClick={() => onResetFaceAlignment(activeTargetId)}
                        className="text-[11px] font-medium text-slate-700 underline hover:text-slate-900"
                      >
                        Reset Align
                      </button>
                    </div>

                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
                      <SliderRow
                        label="Overall Scale"
                        testId="face-scale-slider"
                        value={activeChar?.face.fullFaceScale ?? 1}
                        min={0.35}
                        max={2.2}
                        step={0.02}
                        displayValue={`${Math.round((activeChar?.face.fullFaceScale ?? 1) * 100)}%`}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceScale: val }, false)
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceScale: val }, true)
                        }
                      />

                      <SliderRow
                        label="Width"
                        testId="face-width-slider"
                        value={activeChar?.face.fullFaceWidthScale ?? 1}
                        min={0.5}
                        max={1.8}
                        step={0.02}
                        displayValue={`${Math.round((activeChar?.face.fullFaceWidthScale ?? 1) * 100)}%`}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(
                            activeTargetId,
                            { fullFaceWidthScale: val },
                            false,
                          )
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(
                            activeTargetId,
                            { fullFaceWidthScale: val },
                            true,
                          )
                        }
                      />

                      <SliderRow
                        label="Height"
                        testId="face-height-slider"
                        value={activeChar?.face.fullFaceHeightScale ?? 1}
                        min={0.5}
                        max={1.8}
                        step={0.02}
                        displayValue={`${Math.round((activeChar?.face.fullFaceHeightScale ?? 1) * 100)}%`}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(
                            activeTargetId,
                            { fullFaceHeightScale: val },
                            false,
                          )
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(
                            activeTargetId,
                            { fullFaceHeightScale: val },
                            true,
                          )
                        }
                      />

                      <SliderRow
                        label="Horizontal X"
                        testId="face-offset-x-slider"
                        value={activeChar?.face.fullFaceOffsetX ?? 0}
                        min={-0.6}
                        max={0.6}
                        step={0.01}
                        displayValue={(activeChar?.face.fullFaceOffsetX ?? 0).toFixed(2)}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceOffsetX: val }, false)
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceOffsetX: val }, true)
                        }
                      />

                      <SliderRow
                        label="Vertical Y"
                        testId="face-offset-y-slider"
                        value={activeChar?.face.fullFaceOffsetY ?? 0}
                        min={-0.6}
                        max={0.6}
                        step={0.01}
                        displayValue={(activeChar?.face.fullFaceOffsetY ?? 0).toFixed(2)}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceOffsetY: val }, false)
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceOffsetY: val }, true)
                        }
                      />

                      <SliderRow
                        label="Rotation"
                        testId="face-rotation-slider"
                        value={activeChar?.face.fullFaceRotationDeg ?? 0}
                        min={-45}
                        max={45}
                        step={1}
                        displayValue={`${Math.round(activeChar?.face.fullFaceRotationDeg ?? 0)}°`}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(
                            activeTargetId,
                            { fullFaceRotationDeg: val },
                            false,
                          )
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(
                            activeTargetId,
                            { fullFaceRotationDeg: val },
                            true,
                          )
                        }
                      />

                      <SliderRow
                        label="Opacity"
                        testId="face-opacity-slider"
                        value={activeChar?.face.fullFaceOpacity ?? 1}
                        min={0.1}
                        max={1}
                        step={0.02}
                        displayValue={`${Math.round((activeChar?.face.fullFaceOpacity ?? 1) * 100)}%`}
                        onDragStart={onBeginDragHistory}
                        onChange={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceOpacity: val }, false)
                        }
                        onCommit={(val) =>
                          onUpdateFacePreview(activeTargetId, { fullFaceOpacity: val }, true)
                        }
                      />
                    </div>

                    <button
                      type="button"
                      data-testid="face-remove-image"
                      onClick={() => onRemoveFaceImage(activeTargetId)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove Applied Face Image
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
