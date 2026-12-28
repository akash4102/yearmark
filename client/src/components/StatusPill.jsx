import { Check } from 'lucide-react';
import { statusMeta } from '../data.js';

export default function StatusPill({ status, small = false }) {
  if (!status) return null;
  const meta = statusMeta(status.key);
  return (
    <span className={`status-pill status-${meta.className}${small ? ' status-pill-sm' : ''}`}>
      {status.key === 'completed' ? (
        <Check size={11} strokeWidth={3} aria-hidden="true" />
      ) : (
        <span className="status-dot" aria-hidden="true" />
      )}
      {status.label || meta.label}
    </span>
  );
}
