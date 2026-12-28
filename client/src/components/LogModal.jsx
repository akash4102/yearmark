import { useMemo, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import Modal from './Modal.jsx';
import GoalIcon from './Icon.jsx';
import ProgressTrack from './ProgressTrack.jsx';
import { api } from '../api.js';
import { cadenceLabel, categoryMeta } from '../data.js';
import { clampDate, formatDate, todayStr } from '../lib/dates.js';
import { formatPct, formatValue, inputNumber } from '../lib/format.js';
import { round4 } from '../lib/metrics.js';

export default function LogModal({ goal, editingLog = null, onClose, onSaved }) {
  const isEdit = Boolean(editingLog);
  const isReduce = goal.mode === 'reduce';
  const meta = categoryMeta(goal.category);

  const baseAchieved = round4(goal.achieved - (editingLog?.amount || 0));
  const maxAmount = isReduce
    ? round4(Math.max(goal.targetValue - baseAchieved, 0))
    : null;

  const initialAmount = editingLog
    ? inputNumber(editingLog.amount)
    : inputNumber(
        isReduce ? Math.min(goal.quickAmount, maxAmount) : goal.quickAmount,
      );

  const [amount, setAmount] = useState(initialAmount);
  const [date, setDate] = useState(
    editingLog?.date || clampDate(todayStr(), goal.startDate, goal.endDate),
  );
  const [note, setNote] = useState(editingLog?.note || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const quickOptions = useMemo(() => {
    const base = goal.quickAmount;
    const options = [];
    const add = (value, label) => {
      const rounded = round4(value);
      if (!(rounded > 0)) return;
      if (isReduce && rounded > maxAmount + 1e-9) return;
      if (options.some((option) => Math.abs(option.amount - rounded) < 0.00005)) return;
      options.push({ amount: rounded, label: label || formatValue(rounded, goal.unit) });
    };
    add(base / 2);
    add(base);
    add(base * 2);
    if (isReduce && maxAmount > 0) add(maxAmount, `All ${formatValue(maxAmount, goal.unit)}`);
    return options;
  }, [goal.quickAmount, goal.unit, isReduce, maxAmount]);

  const amountNumber = Number(amount);
  const validAmount = Number.isFinite(amountNumber) && amountNumber > 0;
  const exceedsMax = isReduce && validAmount && amountNumber > maxAmount + 1e-9;

  const afterAchieved = round4(baseAchieved + (validAmount ? amountNumber : 0));
  const afterRemaining = round4(Math.max(goal.targetValue - afterAchieved, 0));
  const afterPct = Math.max(0, Math.min(100, (afterAchieved / goal.targetValue) * 100));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!validAmount) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!date) {
      setError('Pick a date for this entry.');
      return;
    }
    if (date < goal.startDate || date > goal.endDate) {
      setError(
        `Date must be between ${formatDate(goal.startDate)} and ${formatDate(goal.endDate)}.`,
      );
      return;
    }
    if (exceedsMax) {
      setError(
        isEdit
          ? `This entry can be at most ${formatValue(maxAmount, goal.unit)} so the balance stays covered.`
          : `That's more than the remaining balance of ${formatValue(maxAmount, goal.unit)}.`,
      );
      return;
    }

    setSaving(true);
    try {
      const payload = { amount: amountNumber, date, note: note.trim() };
      const result = isEdit
        ? await api.updateLog(editingLog.id, payload)
        : await api.addLog(goal.id, payload);
      onSaved(result, { isEdit });
    } catch (submitError) {
      if (submitError.data?.remaining !== undefined) {
        setError(
          `That's more than the remaining balance of ${formatValue(submitError.data.remaining, goal.unit)}.`,
        );
      } else {
        setError(submitError.message || 'Could not save this entry. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} size="sm" labelledBy="log-modal-title">
      <div className="modal-header">
        <div>
          <span className="eyebrow">
            {isEdit ? 'Edit entry' : isReduce ? 'Record a payment' : 'Check in'}
          </span>
          <h2 id="log-modal-title">
            {isEdit ? 'Edit this entry' : isReduce ? 'Log a payment' : 'Log your progress'}
          </h2>
        </div>
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close">
          <X size={19} />
        </button>
      </div>

      <form className="log-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div
            className="log-goal-chip"
            style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
          >
            <span className="log-goal-icon">
              <GoalIcon name={goal.icon} size={20} />
            </span>
            <div>
              <strong>{goal.title}</strong>
              <span>
                {meta.label} · {cadenceLabel(goal.cadence)}
              </span>
            </div>
          </div>

          <p className="log-current-line">
            {isEdit ? (
              'You’re editing a previous entry — totals will update automatically.'
            ) : isReduce ? (
              <>
                Balance right now: <strong>{formatValue(goal.remaining, goal.unit)} left</strong>
              </>
            ) : (
              <>
                Logged so far:{' '}
                <strong>
                  {formatValue(goal.achieved, goal.unit)} of{' '}
                  {formatValue(goal.targetValue, goal.unit)}
                </strong>
              </>
            )}
          </p>

          <div className={`log-preview${exceedsMax ? ' is-over' : ''}`}>
            <div className="log-preview-head">
              <span>
                {isReduce
                  ? isEdit
                    ? 'Balance after saving'
                    : 'Remaining after this payment'
                  : isEdit
                    ? 'Progress after saving'
                    : 'Progress after this entry'}
              </span>
              <strong>
                {isReduce ? formatValue(afterRemaining, goal.unit) : formatPct(afterPct)}
              </strong>
            </div>
            <ProgressTrack
              pct={afterPct}
              color={exceedsMax ? 'var(--danger)' : meta.color}
              size="md"
              showMarker={false}
              label="Progress after this entry"
            />
            <div className="log-preview-sub">
              {isReduce
                ? `${formatValue(afterAchieved, goal.unit)} paid of ${formatValue(goal.targetValue, goal.unit)}`
                : `${formatValue(afterAchieved, goal.unit)} of ${formatValue(goal.targetValue, goal.unit)} achieved`}
              {isReduce && !exceedsMax && afterAchieved >= goal.targetValue - 1e-9 && validAmount
                ? ' · Balance cleared'
                : ''}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="log-amount">
              Amount
            </label>
            <div className="amount-input-wrap">
              <input
                id="log-amount"
                className="input input-lg amount-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                autoFocus
              />
              <span className="amount-suffix">{goal.unit}</span>
            </div>
            {quickOptions.length > 0 && (
              <div className="quick-chips" aria-label="Quick amounts">
                {quickOptions.map((option) => {
                  const active =
                    validAmount && Math.abs(amountNumber - option.amount) < 0.00005;
                  return (
                    <button
                      key={option.amount}
                      type="button"
                      className={`quick-chip${active ? ' is-active' : ''}`}
                      onClick={() => setAmount(inputNumber(option.amount))}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="field-row field-row-2 log-meta-fields">
            <div className="field">
              <label className="field-label" htmlFor="log-date">
                Date
              </label>
              <input
                id="log-date"
                className="input"
                type="date"
                value={date}
                min={goal.startDate}
                max={goal.endDate}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="log-note">
                Note <span className="optional">optional</span>
              </label>
              <input
                id="log-note"
                className="input"
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="e.g. January EMI"
                maxLength={500}
                autoComplete="off"
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          {error && (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          <div className="modal-footer-row">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && <Loader2 size={16} className="spin" aria-hidden="true" />}
              {saving
                ? 'Saving…'
                : isEdit
                  ? 'Save changes'
                  : isReduce
                    ? 'Record payment'
                    : 'Add progress'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
