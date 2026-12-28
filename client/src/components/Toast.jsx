import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Toast({ toast, onDismiss, onUndo, undoBusy = false }) {
  if (!toast) return null;
  const tone = toast.tone || 'success';
  return (
    <div className={`toast toast-${tone}`} role={tone === 'error' ? 'alert' : 'status'} aria-live="polite">
      <span className="toast-icon">
        {tone === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
      </span>
      <span className="toast-message">{toast.message}</span>
      {toast.undo && onUndo && (
        <button type="button" className="toast-action" onClick={onUndo} disabled={undoBusy}>
          {undoBusy ? 'Undoing…' : 'Undo'}
        </button>
      )}
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss notification">
        <X size={15} />
      </button>
    </div>
  );
}
