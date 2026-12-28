import { useMemo } from 'react';
import {
  CheckCircle2,
  Flag,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import Modal from './Modal.jsx';
import GoalIcon from './Icon.jsx';
import MomentumChart from './MomentumChart.jsx';
import StatusPill from './StatusPill.jsx';
import { cadenceLabel, categoryMeta } from '../data.js';
import {
  clampDate,
  daysBetween,
  formatDate,
  formatDateRange,
  formatShortDate,
  monthShort,
  parseDate,
  relativeDayLabel,
  yearEnd,
  yearStart,
} from '../lib/dates.js';
import { formatPct, formatScore, formatValue } from '../lib/format.js';
import {
  buildGoalSeries,
  computeGoalStats,
  computeOnTrackDays,
} from '../lib/metrics.js';

function buildPaceNote(goal, stats, today) {
  const isReduce = goal.mode === 'reduce';
  const unit = goal.unit;
  const verb = isReduce ? 'Paying' : 'Logging';
  const verbNoun = isReduce ? 'pay' : 'log';

  if (stats.status.key === 'completed') {
    return {
      tone: 'good',
      text: `Goal complete — ${formatValue(goal.targetValue, unit)} ${
        isReduce ? 'paid off' : 'achieved'
      }. Anything you add next is a bonus.`,
    };
  }

  if (today < goal.startDate) {
    const daysAway = daysBetween(today, goal.startDate);
    const lead =
      daysAway > 0
        ? `Starts on ${formatDate(goal.startDate)} — ${daysAway} day${daysAway === 1 ? '' : 's'} to go.`
        : `Starts today, ${formatDate(goal.startDate)}.`;
    const steady =
      stats.neededPerDay !== null
        ? ` A steady pace is ${formatValue(stats.neededPerDay, unit)} per day.`
        : '';
    const early =
      stats.achieved > 0
        ? ` You’ve already logged ${formatValue(stats.achieved, unit)} early.`
        : '';
    return { tone: 'neutral', text: `${lead}${steady}${early}` };
  }

  if (today > goal.endDate) {
    return {
      tone: 'warn',
      text: `The goal window ended on ${formatDate(goal.endDate)} at ${formatPct(
        stats.progressPct,
      )} complete${
        stats.remaining > 0 ? ` — ${formatValue(stats.remaining, unit)} short of target` : ''
      }. You can still add entries dated inside the window.`,
    };
  }

  const daysWord = `${stats.daysLeft} remaining day${stats.daysLeft === 1 ? '' : 's'}`;
  const finishLine =
    stats.neededPerDay !== null
      ? `${verb} about ${formatValue(stats.neededPerDay, unit)} per day for the ${daysWord} keeps you on track.`
      : '';

  if (stats.score !== null && stats.score >= 110) {
    return {
      tone: 'good',
      text: `Ahead of pace by ${formatPct(Math.abs(stats.diffPts))} points. ${finishLine}`,
    };
  }
  if (stats.score !== null && stats.score >= 85) {
    return {
      tone: 'good',
      text: `Right on pace for ${goal.year}.${finishLine ? ` ${finishLine}` : ''}`,
    };
  }
  if (stats.score !== null && stats.score >= 55) {
    return {
      tone: 'warn',
      text: `Behind pace by ${formatPct(Math.abs(stats.diffPts))} points. ${finishLine}`,
    };
  }
  return {
    tone: 'warn',
    text: `Off track — ${formatPct(Math.abs(stats.diffPts))} points behind pace. ${finishLine} You can ${verbNoun} a little more to close the gap.`,
  };
}

export default function GoalDetailModal({
  goal,
  today,
  onClose,
  onLog,
  onEdit,
  onEditLog,
  onDeleteLog,
  onDeleteGoal,
}) {
  const meta = categoryMeta(goal.category);
  const isReduce = goal.mode === 'reduce';
  const isPaidOff = isReduce && goal.remaining <= 0;

  const stats = useMemo(
    () => computeGoalStats(goal, today, { countAllLogs: true }),
    [goal, today],
  );
  const onTrack = useMemo(() => computeOnTrackDays(goal, today), [goal, today]);

  const seriesAsOf = useMemo(() => {
    const latest = goal.lastLogged && goal.lastLogged > today ? goal.lastLogged : today;
    return clampDate(latest, yearStart(goal.year), yearEnd(goal.year));
  }, [goal.lastLogged, goal.year, today]);
  const series = useMemo(
    () => buildGoalSeries(goal, goal.year, seriesAsOf),
    [goal, seriesAsOf],
  );

  const pace = buildPaceNote(goal, stats, today);
  const recentLogs = useMemo(
    () =>
      [...goal.logs].sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return b.id - a.id;
      }),
    [goal.logs],
  );

  const expectedHelper =
    stats.expectedPct <= 0
      ? 'Not started yet'
      : `${formatPct(stats.expectedPct)} of target by ${formatShortDate(today)}`;

  const scoreHelper =
    stats.score === null
      ? 'No pace expected yet'
      : `${stats.diffPts >= 0 ? '+' : ''}${formatPct(stats.diffPts)} points vs expected`;

  const daysHelper =
    onTrack.elapsed > 0
      ? 'elapsed days at or above pace'
      : today > goal.endDate
        ? 'Goal window closed'
        : 'Pace tracking starts with the goal';

  const checkinHelper =
    goal.logCount > 0
      ? `${stats.activeDays} active day${stats.activeDays === 1 ? '' : 's'} · last ${formatShortDate(goal.lastLogged)}`
      : 'No check-ins yet';

  return (
    <Modal onClose={onClose} size="lg" labelledBy="goal-detail-title">
      <div className="modal-header detail-header">
        <div className="detail-heading">
          <span
            className="detail-icon"
            style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
          >
            <GoalIcon name={goal.icon} size={26} />
          </span>
          <div className="detail-title-block">
            <span className="eyebrow">
              {meta.label} · {cadenceLabel(goal.cadence)}
            </span>
            <h2 id="goal-detail-title">{goal.title}</h2>
            <div className="detail-heading-meta">
              <StatusPill status={stats.status} />
              <span className="detail-dates">
                {formatDateRange(goal.startDate, goal.endDate)}
              </span>
            </div>
          </div>
        </div>
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close">
          <X size={19} />
        </button>
      </div>

      <div className="modal-body detail-body">
        {goal.description && <p className="detail-description">{goal.description}</p>}

        <div className="detail-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onLog(goal)}
            disabled={isPaidOff}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            {isPaidOff ? 'Balance paid off' : isReduce ? 'Record a payment' : 'Log progress'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onEdit(goal)}>
            <Pencil size={15} aria-hidden="true" />
            Edit goal
          </button>
          <button
            type="button"
            className="btn btn-ghost detail-delete"
            onClick={() => onDeleteGoal(goal)}
          >
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </button>
        </div>

        <div className="detail-stats">
          <div className="detail-stat">
            <span className="detail-stat-label">{isReduce ? 'Paid so far' : 'Achieved'}</span>
            <strong className="detail-stat-value">{formatValue(stats.achieved, goal.unit)}</strong>
            <span className="detail-stat-help">{formatPct(stats.progressPct)} complete</span>
          </div>
          <div className="detail-stat">
            <span className="detail-stat-label">
              {isReduce ? 'Still remaining' : 'Still to go'}
            </span>
            <strong className="detail-stat-value">{formatValue(stats.remaining, goal.unit)}</strong>
            <span className="detail-stat-help">
              {stats.remaining <= 0
                ? isReduce
                  ? 'Balance cleared'
                  : 'Target reached'
                : `of ${formatValue(goal.targetValue, goal.unit)} target`}
            </span>
          </div>
          <div className="detail-stat">
            <span className="detail-stat-label">Expected by today</span>
            <strong className="detail-stat-value">
              {formatValue(stats.expectedValue, goal.unit)}
            </strong>
            <span className="detail-stat-help">{expectedHelper}</span>
          </div>
          <div className="detail-stat">
            <span className="detail-stat-label">Pace score</span>
            <strong className="detail-stat-value">{formatScore(stats.score)}</strong>
            <span className="detail-stat-help">{scoreHelper}</span>
          </div>
          <div className="detail-stat">
            <span className="detail-stat-label">Days on pace</span>
            <strong className="detail-stat-value">
              {onTrack.elapsed > 0 ? (
                <>
                  {onTrack.onTrack} <small>/ {onTrack.elapsed} days</small>
                </>
              ) : (
                '—'
              )}
            </strong>
            <span className="detail-stat-help">{daysHelper}</span>
          </div>
          <div className="detail-stat">
            <span className="detail-stat-label">Check-ins</span>
            <strong className="detail-stat-value">{goal.logCount}</strong>
            <span className="detail-stat-help">{checkinHelper}</span>
          </div>
        </div>

        <div className={`pace-note pace-${pace.tone}`}>
          {pace.tone === 'good' ? (
            <CheckCircle2 size={18} aria-hidden="true" />
          ) : (
            <Flag size={18} aria-hidden="true" />
          )}
          <p>{pace.text}</p>
        </div>

        <section className="detail-chart">
          <div className="detail-section-head">
            <div>
              <h3>Progress over {goal.year}</h3>
              <p>How your actual progress compares with a steady pace.</p>
            </div>
            <div className="chart-legend" aria-label="Chart legend">
              <span><i className="legend-dot expected" />Expected</span>
              <span><i className="legend-dot actual" />Actual</span>
            </div>
          </div>
          <MomentumChart data={series} height={200} />
        </section>

        <section className="history">
          <div className="detail-section-head">
            <div>
              <h3>History</h3>
              <p>Every check-in and payment, newest first.</p>
            </div>
            <span className="history-count">
              {goal.logCount} {goal.logCount === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {recentLogs.length === 0 ? (
            <div className="history-empty">
              <p>No entries yet. Your first check-in will show up here.</p>
            </div>
          ) : (
            <ul className="history-list">
              {recentLogs.map((log) => {
                const date = parseDate(log.date);
                const relative = relativeDayLabel(log.date, today);
                const dateLine =
                  relative === formatShortDate(log.date)
                    ? formatDate(log.date)
                    : `${relative} · ${formatDate(log.date)}`;
                return (
                  <li key={log.id} className="history-item">
                    <span className="history-date" aria-hidden="true">
                      <strong>{date.getDate()}</strong>
                      <span>{monthShort(date.getMonth())}</span>
                    </span>
                    <div className="history-copy">
                      <strong className="history-amount">
                        +{formatValue(log.amount, goal.unit)}
                      </strong>
                      <span className={`history-note${log.note ? '' : ' is-empty'}`}>
                        {log.note || (isReduce ? 'Payment recorded' : 'Progress logged')}
                      </span>
                      <span className="history-date-line">{dateLine}</span>
                    </div>
                    <div className="history-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onEditLog(goal, log)}
                        aria-label={`Edit entry of ${formatValue(log.amount, goal.unit)} from ${formatDate(log.date)}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => onDeleteLog(goal, log)}
                        aria-label={`Delete entry of ${formatValue(log.amount, goal.unit)} from ${formatDate(log.date)}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  );
}
