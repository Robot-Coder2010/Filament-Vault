import { CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-4 right-4 z-50 mx-auto max-w-md animate-sheet-up sm:bottom-24 sm:left-6 sm:right-auto sm:mx-0"
    >
      <div className="flex items-center gap-3 rounded-lg border-2 border-[var(--vault-nav-border)] bg-[var(--vault-nav-bg)] px-3.5 py-2.5 text-sm text-[var(--vault-band-alt-ink)] shadow-lg">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--vault-highlight)]" />
        <span className="flex-1 leading-snug">{toast.text}</span>
        {toast.onUndo && (
          <button
            type="button"
            onClick={() => {
              toast.onUndo?.();
              onDismiss();
            }}
            className="shrink-0 rounded-md bg-[var(--vault-highlight)] px-2.5 py-1 text-xs font-semibold text-[var(--vault-highlight-ink)] hover:bg-[var(--vault-highlight-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-highlight)]"
          >
            {toast.undoLabel ?? 'Undo'}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-75 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-highlight)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
