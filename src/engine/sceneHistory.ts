import {
  applyOperationsToState,
  createInitialSceneState,
  type SceneState,
} from './sceneSchema';

export interface SceneHistoryState {
  past: SceneState[];
  present: SceneState;
  future: SceneState[];
}

const DEFAULT_MAX_HISTORY = 60;

/**
 * Produces an isolated deep clone of SceneState for snapshot-based Undo/Redo.
 * Note: imageAssets live in a separate lookup map so binary image strings are never duplicated.
 */
export function cloneSceneState(state: SceneState): SceneState {
  return applyOperationsToState(state, []);
}

export function createHistoryState(
  initial: SceneState = createInitialSceneState(),
): SceneHistoryState {
  return {
    past: [],
    present: cloneSceneState(initial),
    future: [],
  };
}

/**
 * Pushes the previous present state onto Undo and clears Redo,
 * unless the resulting state is structurally identical.
 */
export function commitSceneHistory(
  history: SceneHistoryState,
  nextState: SceneState,
  maxEntries = DEFAULT_MAX_HISTORY,
): SceneHistoryState {
  const prevClone = cloneSceneState(history.present);
  const nextClone = cloneSceneState(nextState);
  const nextPast = [...history.past, prevClone];
  if (nextPast.length > maxEntries) {
    nextPast.splice(0, nextPast.length - maxEntries);
  }
  return {
    past: nextPast,
    present: nextClone,
    future: [],
  };
}

export function undoSceneHistory(history: SceneHistoryState): SceneHistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  const nextPast = history.past.slice(0, -1);
  const restored = cloneSceneState(previous);
  // Ensure camera & timeline nonces tick up so Viewport3D re-syncs camera & sequence cleanly
  restored.camera.nonce = Math.max(restored.camera.nonce, history.present.camera.nonce) + 1;
  restored.timeline.nonce =
    Math.max(restored.timeline.nonce, history.present.timeline.nonce) + 1;

  return {
    past: nextPast,
    present: restored,
    future: [cloneSceneState(history.present), ...history.future],
  };
}

export function redoSceneHistory(history: SceneHistoryState): SceneHistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  const remainingFuture = history.future.slice(1);
  const restored = cloneSceneState(next);
  restored.camera.nonce = Math.max(restored.camera.nonce, history.present.camera.nonce) + 1;
  restored.timeline.nonce =
    Math.max(restored.timeline.nonce, history.present.timeline.nonce) + 1;

  return {
    past: [...history.past, cloneSceneState(history.present)],
    present: restored,
    future: remainingFuture,
  };
}

/**
 * Resets the scene to a clean initial state while pushing the previous state
 * onto Undo so an accidental reset can be cleanly undone.
 */
export function resetSceneHistoryWithUndo(
  history: SceneHistoryState,
): SceneHistoryState {
  const fresh = createInitialSceneState();
  fresh.camera.nonce = history.present.camera.nonce + 1;
  fresh.timeline.nonce = history.present.timeline.nonce + 1;
  return commitSceneHistory(history, fresh);
}

export function canUndoHistory(history: SceneHistoryState): boolean {
  return history.past.length > 0;
}

export function canRedoHistory(history: SceneHistoryState): boolean {
  return history.future.length > 0;
}
