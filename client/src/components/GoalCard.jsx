import { ArrowUpRight, Check, Loader2, Plus } from 'lucide-react';
import GoalIcon from './Icon.jsx';
import ProgressTrack from './ProgressTrack.jsx';
import StatusPill from './StatusPill.jsx';
import { cadenceLabel, categoryMeta } from '../data.js';
import { formatPct, formatValue } from '../lib/format.js';
import { round4 } from '../lib/metrics.js';

export default function GoalCard({ goal, stats, onOpen, onQuickLog, busy = false }) {
  const meta = categoryMeta(goal.category);
  const isReduce = goal.mode === 'reduce';
  const isPaidOff = isReduce && stats.remaining <= 0;
  const quickAmount = isReduce
    ? round4(Math.min(goal.quickAmount, Math.max(stats.remaining, 0)))
    : goal.quickAmount;
  const canQuickLog = !busy && !isPaidOff && quickAmount > 0;
  const quickLabel = isPaidOff
    ? 'Paid off'
    : `${isReduce ? 'Pay' : 'Log'} ${formatValue(quickAmount, goal.unit)}`;

  const expectedLabel =
    stats.expectedPct <= 0 ? 'Not started yet' : `Expected ${formatPct(stats.expectedPct)}`;
  const remainingLabel = isReduce
    ? stats.remaining <= 0
      ? 'Balance cleared'
      : `${formatValue(stats.remaining, goal.unit)} left`
    : `${formatValue(stats.remaining, goal.unit)} to go`;

  return (
    <article
      className="goal-card"
      style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
    >
      <button
        type="button"
        className="goal-card-main"
        onClick={() => onOpen(goal)}
        aria-label={`Open details for ${goal.title}`}
      >
        <div className="goal-card-top">
          <span className="goal-icon">
            <GoalIcon name={goal.icon} size={21} />
          </span>
          <div className="goal-headings">
            <span className="goal-cat">
              {meta.label} · {cadenceLabel(goal.cadence)}
            </span>
            <h3 title={goal.title}>{goal.title}</h3>
          </div>
          <StatusPill status={stats.status} />
        </div>

        <div className="goal-metrics">
          <div className="goal-primary">
            <span className="goal-achieved">{formatValue(stats.achieved, goal.unit)}</span>
            <span className="goal-target">of {formatValue(goal.targetValue, goal.unit)}</span>
          </div>
          <span className={`goal-remaining${stats.remaining <= 0 ? ' is-done' : ''}`}>
            {remainingLabel}
          </span>
        </div>

        <div className="goal-progress">
          <ProgressTrack
            pct={stats.progressPct}
            expectedPct={stats.expectedPct > 0 ? stats.expectedPct : null}
            color={meta.color}
            size="lg"
            label={`${goal.title} progress`}
          />
          <div className="goal-progress-meta">
            <span>
              <strong>{formatPct(stats.progressPct)}</strong> complete
            </span>
            <span>{expectedLabel}</span>
          </div>
        </div>
      </button>

      <div className="goal-card-actions">
        <button
          type="button"
          className="btn btn-soft btn-sm goal-quick-btn"
          onClick={() => onQuickLog(goal)}
          disabled={!canQuickLog}
          aria-label={
            isPaidOff ? `${goal.title} is paid off` : `${quickLabel} toward ${goal.title}`
          }
        >
          {busy ? (
            <Loader2 size={15} className="spin" aria-hidden="true" />
          ) : isPaidOff ? (
            <Check size={15} strokeWidth={2.6} aria-hidden="true" />
          ) : (
            <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
          )}
          {quickLabel}
        </button>
        <button
          type="button"
          className="icon-btn goal-open-btn"
          onClick={() => onOpen(goal)}
          aria-label={`View ${goal.title}`}
        >
          <ArrowUpRight size={18} />
        </button>
      </div>
    </article>
  );
}
