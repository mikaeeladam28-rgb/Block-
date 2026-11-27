import { useCallback, useEffect, useRef, useState } from 'react';
import CommandBar, { type ImageAttachment } from './components/CommandBar';
import ResetConfirmDialog from './components/ResetConfirmDialog';
import StudioControls from './components/StudioControls';
import Viewport3D, { type ViewportCameraHandle } from './components/Viewport3D';
import {
  canRedoHistory,
  canUndoHistory,
  commitSceneHistory,
  createHistoryState,
  redoSceneHistory,
  resetSceneHistoryWithUndo,
  undoSceneHistory,
  type SceneHistoryState,
} from './engine/sceneHistory';
import {
  applyOperationsToState,
  createInitialSceneState,
  type FaceState,
  type SceneOperation,
  type SceneState,
} from './engine/sceneSchema';

interface QueuedCommand {
  instruction: string;
  images: ImageAttachment[];
  resolve: (ok: boolean) => void;
}

export default function App() {
  const [history, setHistory] = useState<SceneHistoryState>(() =>
    createHistoryState(createInitialSceneState()),
  );
  const historyRef = useRef<SceneHistoryState>(history);
  historyRef.current = history;

  const sceneState = history.present;
  const sceneStateRef = useRef<SceneState>(sceneState);
  sceneStateRef.current = sceneState;

  const dragBaseSnapshotRef = useRef<SceneState | null>(null);

  const [imageAssets, setImageAssets] = useState<Record<string, string>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraHandleRef = useRef<ViewportCameraHandle | null>(null);

  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const [feedback, setFeedback] = useState<{
    kind: 'info' | 'error';
    text: string;
  } | null>(null);

  // Command queue so instructions submitted while busy are safely processed in order
  const queueRef = useRef<QueuedCommand[]>([]);
  const processingRef = useRef(false);
  const lastSubmittedKeyRef = useRef<{ key: string; ts: number }>({
    key: '',
    ts: 0,
  });

  // Real WebGL Canvas MediaRecorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (recordedVideoUrl) URL.revokeObjectURL(recordedVideoUrl);
    };
  }, [recordedVideoUrl]);

  const commitNextSceneState = useCallback((next: SceneState) => {
    const nextHistory = commitSceneHistory(historyRef.current, next);
    historyRef.current = nextHistory;
    sceneStateRef.current = nextHistory.present;
    setHistory(nextHistory);
  }, []);

  const handleUndo = useCallback(() => {
    if (!canUndoHistory(historyRef.current)) return;
    const nextHistory = undoSceneHistory(historyRef.current);
    historyRef.current = nextHistory;
    sceneStateRef.current = nextHistory.present;
    setHistory(nextHistory);
    setFeedback({ kind: 'info', text: 'Undid last scene change.' });
  }, []);

  const handleRedo = useCallback(() => {
    if (!canRedoHistory(historyRef.current)) return;
    const nextHistory = redoSceneHistory(historyRef.current);
    historyRef.current = nextHistory;
    sceneStateRef.current = nextHistory.present;
    setHistory(nextHistory);
    setFeedback({ kind: 'info', text: 'Redid scene change.' });
  }, []);

  const handleConfirmReset = useCallback(() => {
    const nextHistory = resetSceneHistoryWithUndo(historyRef.current);
    historyRef.current = nextHistory;
    sceneStateRef.current = nextHistory.present;
    setHistory(nextHistory);
    setIsResetDialogOpen(false);
    setFeedback({
      kind: 'info',
      text: 'Scene reset to default. Press Undo to restore.',
    });
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z for Undo, Ctrl/Cmd+Shift+Z or Ctrl+Y for Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'TEXTAREA' ||
          (target.tagName === 'INPUT' &&
            (target as HTMLInputElement).type !== 'range') ||
          target.isContentEditable);
      if (isTextInput) return;

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleBeginDragHistory = useCallback(() => {
    dragBaseSnapshotRef.current = historyRef.current.present;
  }, []);

  const handleSetCamera = useCallback(
    (patch: Partial<SceneState['camera']>, commitToHistory = true) => {
      const op: SceneOperation = {
        type: 'set_camera',
        mode: patch.mode,
        shot: patch.shot,
        targetId: patch.targetId,
        movementMode: patch.movementMode,
        distance: patch.distance,
        heightOffset: patch.heightOffset,
        zoomFactor: patch.zoomFactor,
        orbitYawDeg: patch.orbitYawDeg,
        orbitPitchDeg: patch.orbitPitchDeg,
        orbitSpeedDeg: patch.orbitSpeedDeg,
        tracking: patch.tracking,
        frontTracking: patch.frontTracking,
        freePosition: patch.freePosition,
        freeYawDeg: patch.freeYawDeg,
        freePitchDeg: patch.freePitchDeg,
      };
      const next = applyOperationsToState(historyRef.current.present, [op]);
      if (!commitToHistory) {
        const preview = { ...historyRef.current, present: next };
        historyRef.current = preview;
        sceneStateRef.current = next;
        setHistory(preview);
        return;
      }

      if (dragBaseSnapshotRef.current) {
        const base = dragBaseSnapshotRef.current;
        dragBaseSnapshotRef.current = null;
        const committed = commitSceneHistory(
          { ...historyRef.current, present: base },
          next,
        );
        historyRef.current = committed;
        sceneStateRef.current = committed.present;
        setHistory(committed);
      } else {
        commitNextSceneState(next);
      }
    },
    [commitNextSceneState],
  );

  const handleUpdateFacePreview = useCallback(
    (
      targetId: string,
      facePatch: Partial<FaceState>,
      commitToHistory: boolean,
    ) => {
      const op: SceneOperation = {
        type: 'set_face',
        targetId,
        ...facePatch,
      };
      const next = applyOperationsToState(historyRef.current.present, [op]);
      if (!commitToHistory) {
        const preview = { ...historyRef.current, present: next };
        historyRef.current = preview;
        sceneStateRef.current = next;
        setHistory(preview);
        return;
      }

      const base = dragBaseSnapshotRef.current ?? historyRef.current.present;
      dragBaseSnapshotRef.current = null;
      const committed = commitSceneHistory(
        { ...historyRef.current, present: base },
        next,
      );
      historyRef.current = committed;
      sceneStateRef.current = committed.present;
      setHistory(committed);
    },
    [],
  );

  const handleResetFaceAlignment = useCallback(
    (targetId: string) => {
      const next = applyOperationsToState(historyRef.current.present, [
        {
          type: 'set_face',
          targetId,
          fullFaceScale: 1,
          fullFaceWidthScale: 1,
          fullFaceHeightScale: 1,
          fullFaceOffsetX: 0,
          fullFaceOffsetY: 0,
          fullFaceRotationDeg: 0,
          fullFaceOpacity: 1,
        },
      ]);
      commitNextSceneState(next);
    },
    [commitNextSceneState],
  );

  const handleRemoveFaceImage = useCallback(
    (targetId: string) => {
      const next = applyOperationsToState(historyRef.current.present, [
        {
          type: 'set_face',
          targetId,
          fullFaceImageId: '',
          fullFaceReplaceMode: false,
          fullFaceScale: 1,
          fullFaceWidthScale: 1,
          fullFaceHeightScale: 1,
          fullFaceOffsetX: 0,
          fullFaceOffsetY: 0,
          fullFaceRotationDeg: 0,
          fullFaceOpacity: 1,
        },
      ]);
      commitNextSceneState(next);
    },
    [commitNextSceneState],
  );

  const executeSingleCommand = useCallback(
    async (instruction: string, images: ImageAttachment[]): Promise<boolean> => {
      if (images.length > 0) {
        setImageAssets((prev) => {
          const next = { ...prev };
          for (const img of images) {
            next[img.id] = img.dataUrl;
          }
          return next;
        });
      }

      try {
        const response = await fetch('/api/ai/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction,
            sceneState: sceneStateRef.current,
            images: images.map((img) => ({
              id: img.id,
              name: img.name,
              mimeType: img.mimeType,
              base64: img.base64,
            })),
          }),
        });

        const data = (await response.json()) as {
          summary?: string;
          clarification?: string;
          operations?: SceneOperation[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(data.error || 'Could not process scene command.');
        }

        if (data.clarification) {
          setFeedback({ kind: 'info', text: data.clarification });
          return true;
        }

        const ops = Array.isArray(data.operations) ? data.operations : [];
        if (ops.length > 0) {
          const next = applyOperationsToState(sceneStateRef.current, ops);
          commitNextSceneState(next);
        }

        if (data.summary) {
          setFeedback({ kind: 'info', text: data.summary });
        }
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Could not reach the scene AI.';
        setFeedback({ kind: 'error', text: message });
        return false;
      }
    },
    [commitNextSceneState],
  );

  const drainQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    setIsLoading(true);
    setFeedback(null);

    while (queueRef.current.length > 0) {
      const nextItem = queueRef.current.shift()!;
      setQueuedCount(queueRef.current.length);
      const ok = await executeSingleCommand(
        nextItem.instruction,
        nextItem.images,
      );
      nextItem.resolve(ok);
    }

    processingRef.current = false;
    setQueuedCount(0);
    setIsLoading(false);
  }, [executeSingleCommand]);

  const handleCommand = useCallback(
    (instruction: string, images: ImageAttachment[]): Promise<boolean> => {
      const dedupKey = `${instruction}::${images.map((i) => i.name).join(',')}`;
      const now = Date.now();
      if (
        processingRef.current &&
        lastSubmittedKeyRef.current.key === dedupKey &&
        now - lastSubmittedKeyRef.current.ts < 1200
      ) {
        return Promise.resolve(true);
      }
      lastSubmittedKeyRef.current = { key: dedupKey, ts: now };

      return new Promise<boolean>((resolve) => {
        queueRef.current.push({ instruction, images, resolve });
        setQueuedCount(
          processingRef.current
            ? queueRef.current.length
            : Math.max(0, queueRef.current.length - 1),
        );
        void drainQueue();
      });
    },
    [drainQueue],
  );

  const handleToggleRecording = useCallback(() => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    if (
      !canvas ||
      typeof canvas.captureStream !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setFeedback({
        kind: 'error',
        text: 'Video recording is not supported in this browser.',
      });
      return;
    }

    try {
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
        setRecordedVideoUrl(null);
      }

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3500000 })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, {
          type: recorder.mimeType || 'video/webm',
        });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setRecordedVideoUrl(url);
          setFeedback({ kind: 'info', text: 'Scene recording ready to save.' });
        }
        stream.getTracks().forEach((t) => t.stop());
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Could not start canvas video recording.',
      });
    }
  }, [isRecording, recordedVideoUrl]);

  const handleReplayTimeline = useCallback(() => {
    setHistory((prev) => ({
      ...prev,
      present: {
        ...prev.present,
        timeline: {
          ...prev.present.timeline,
          active: true,
          nonce: prev.present.timeline.nonce + 1,
        },
      },
    }));
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#b8bec7]">
      <Viewport3D
        ref={cameraHandleRef}
        sceneState={sceneState}
        imageAssets={imageAssets}
        onCanvasReady={(canvas) => {
          canvasRef.current = canvas;
        }}
      />

      <StudioControls
        sceneState={sceneState}
        canUndo={canUndoHistory(history)}
        canRedo={canRedoHistory(history)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onRequestReset={() => setIsResetDialogOpen(true)}
        onSetCamera={handleSetCamera}
        onUpdateFacePreview={handleUpdateFacePreview}
        onBeginDragHistory={handleBeginDragHistory}
        onResetFaceAlignment={handleResetFaceAlignment}
        onRemoveFaceImage={handleRemoveFaceImage}
        cameraHandleRef={cameraHandleRef}
      />

      <ResetConfirmDialog
        open={isResetDialogOpen}
        onCancel={() => setIsResetDialogOpen(false)}
        onConfirm={handleConfirmReset}
      />

      <CommandBar
        onSubmit={handleCommand}
        isLoading={isLoading}
        queuedCount={queuedCount}
        feedback={feedback}
        onDismissFeedback={() => setFeedback(null)}
        isRecording={isRecording}
        recordingSeconds={recordingSeconds}
        recordedVideoUrl={recordedVideoUrl}
        onToggleRecording={handleToggleRecording}
        onDismissRecording={() => {
          if (recordedVideoUrl) URL.revokeObjectURL(recordedVideoUrl);
          setRecordedVideoUrl(null);
        }}
        hasTimeline={sceneState.timeline.steps.length > 0}
        onReplayTimeline={handleReplayTimeline}
      />
    </main>
  );
}
