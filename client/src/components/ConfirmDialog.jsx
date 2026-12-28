import { AlertTriangle, Loader2 } from 'lucide-react';
import Modal from './Modal.jsx';

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  error = '',
  onConfirm,
  onClose,
}) {
  return (
    <Modal onClose={onClose} size="sm" labelledBy="confirm-title">
      <div className="confirm-body">
        <span className={`confirm-icon confirm-icon-${tone}`}>
          <AlertTriangle size={21} aria-hidden="true" />
        </span>
        <h2 id="confirm-title">{title}</h2>
        <div className="confirm-message">{message}</div>
      </div>
      <div className="modal-footer">
        {error && (
          <div className="form-error" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        <div className="modal-footer-row">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <Loader2 size={16} className="spin" aria-hidden="true" />}
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
