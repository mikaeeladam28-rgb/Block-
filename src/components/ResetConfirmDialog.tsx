import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ResetConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ResetConfirmDialog({
  open,
  onCancel,
  onConfirm,
}: ResetConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-dialog-title"
        aria-describedby="reset-dialog-desc"
        data-testid="reset-confirm-dialog"
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="reset-dialog-title"
              className="text-base font-semibold text-slate-900"
            >
              Reset 3D Scene?
            </h2>
            <p
              id="reset-dialog-desc"
              className="mt-1 text-sm leading-relaxed text-slate-600"
            >
              This returns the scene to the single neutral character and clears
              props, animations, and camera framing. You can still Undo right
              afterward.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            data-testid="reset-cancel-button"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            data-testid="reset-confirm-button"
            className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-red-700"
          >
            Reset Scene
          </button>
        </div>
      </div>
    </div>
  );
}
