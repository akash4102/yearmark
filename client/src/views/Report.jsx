import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Printer,
  Target,
  TrendingUp,
} from 'lucide-react';
import GoalIcon from '../components/Icon.jsx';
import MomentumPanel from '../components/MomentumPanel.jsx';
import ProgressTrack from '../components/ProgressTrack.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { cadenceLabel, categoryMeta } from '../data.js';
import {
  clampDate,
  dateFromDayOfYear,
  dayOfYear,
  formatDate,
  formatDateWithWeekday,
  monthShort,
  yearEnd,
  yearStart,
} from '../lib/dates.js';
import { formatPct, formatScore, formatValue } from '../lib/format.js';
import {
  buildMonthSummary,
  buildSeries,
  computeOnTrackDays,
  computeYearSummary,
  round2,
} from '../lib/metrics.js';

function scoreTone(score) {
  if (score === null || score === undefined) return 'na';
  if (score >= 100) return 'good';
  if (score >= 85) return 'ok';
  return 'low';
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export default function Report({ year, goals, today, onNewGoal }) {
  const start = yearStart(year);
  const end = yearEnd(year);
  const [asOf, setAsOf] = useState(() => clampDate(today, start, end));

  const dayNum = dayOfYear(asOf);
  const totalDays = dayOfYear(end);

  const summary = useMemo(
    () => computeYearSummary(goals, asOf, { countAllLogs: false }),
    [goals, asOf],
  );
  const series = useMemo(
    () => (goals.length ? buildSeries(goals, year, asOf) : []),
    [goals, year, asOf],
  );
  const months = useMemo(() => buildMonthSummary(goals, year, asOf), [goals, year, asOf]);
  const rows = useMemo(
    () =>
      summary.items.map(({ goal, stats }) => ({
        goal,
        stats,
        onTrack: computeOnTrackDays(goal, asOf),
      })),
    [summary.items, asOf],
  );

  const todayInYear = today >= start && today <= end;
  const jumpOptions = [];
  const addJump = (label, day) => {
    if (!jumpOptions.some((option) => option.day === day)) {
      jumpOptions.push({ label, day });
    }
  };
  addJump(
    todayInYear ? 'Today' : today < start ? 'Day 1' : 'Year end',
    Math.max(1, Math.min(totalDays, dayOfYear(clampDate(today, start, end)))),
  );
  addJump('Day 100', 100);
  addJump('Halfway', Math.ceil(totalDays / 2));
  addJump('Year end', totalDays);

  const setDay = (day) => {
    const safe = Math.max(1, Math.min(totalDays, Number(day)));
    setAsOf(dateFromDayOfYear(year, safe));
  };

  const handleDateChange = (value) => {
    if (!value) return;
    if (value.slice(0, 4) !== String(year)) return;
    setAsOf(clampDate(value, start, end));
  };

  const diffPts = summary.actualPct - summary.expectedPct;
  const sliderProgress = ((dayNum - 1) / Math.max(1, totalDays - 1)) * 100;

  const handleExport = () => {
    const headers = [
      'Goal',
      'Category',
      'Mode',
      'Target',
      'Unit',
      'Achieved',
      'Remaining',
      'Completion %',
      'Expected value',
      'Expected %',
      'Score %',
      'On-pace days',
      'Elapsed days',
      'Status',
      'As-of date',
    ];
    const lines = rows.map(({ goal, stats, onTrack }) => [
      goal.title,
      categoryMeta(goal.category).label,
      goal.mode === 'reduce' ? 'Pay down' : 'Build up',
      goal.targetValue,
      goal.unit,
      round2(stats.achieved),
      round2(stats.remaining),
      round2(stats.progressPct),
      round2(stats.expectedValue),
      round2(stats.expectedPct),
      stats.score === null ? '' : Math.round(stats.score * 10) / 10,
      onTrack.elapsed > 0 ? onTrack.onTrack : '',
      onTrack.elapsed,
      stats.status.label,
      asOf,
    ]);
    const csv = [headers, ...lines]
      .map((row) => row.map(csvEscape).join(','))
      .join('\r\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `yearmark-report-${year}-day-${dayNum}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="view report-view">
      <div className="page-intro report-intro">
        <div>
          <span className="eyebrow">{year} · Progress report</span>
          <h1>Your progress report</h1>
          <p>
            Pick any day of {year} to compare what a steady pace would have produced with what
            you’ve actually done — goal by goal.
          </p>
        </div>
        {goals.length > 0 && (
          <div className="report-actions no-print">
            <button type="button" className="btn btn-secondary" onClick={handleExport}>
              <Download size={16} aria-hidden="true" />
              Export CSV
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              <Printer size={16} aria-hidden="true" />
              Print / PDF
            </button>
          </div>
        )}
      </div>

      {goals.length === 0 ? (
        <div className="empty-panel">
          <span className="empty-panel-icon"><Target size={26} /></span>
          <h2>No goals to report on yet</h2>
          <p>
            Create a few goals for {year}, log your progress, and this page will turn it into a
            day-by-day progress report.
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={onNewGoal}>
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            Create a goal
          </button>
        </div>
      ) : (
        <>
          <section className="panel report-controls no-print" aria-label="Report date">
            <div className="report-controls-head">
              <div className="report-controls-title">
                <span className="field-label">Report date</span>
                <div className="report-date-line">
                  <strong>{formatDateWithWeekday(asOf)}</strong>
                  <span className="report-day-pill">
                    Day {dayNum} of {totalDays}
                  </span>
                </div>
              </div>
              <div className="report-controls-tools">
                <div className="jump-buttons" role="group" aria-label="Jump to a day">
                  {jumpOptions.map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      className={`jump-btn${dayNum === option.day ? ' is-active' : ''}`}
                      onClick={() => setDay(option.day)}
                      aria-pressed={dayNum === option.day}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <label className="date-picker">
                  <CalendarDays size={15} aria-hidden="true" />
                  <span className="sr-only">As-of date</span>
                  <input
                    type="date"
                    value={asOf}
                    min={start}
                    max={end}
                    onChange={(event) => handleDateChange(event.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="report-slider-wrap">
              <input
                type="range"
                className="report-slider"
                min={1}
                max={totalDays}
                step={1}
                value={dayNum}
                onChange={(event) => setDay(event.target.value)}
                aria-label={`Day of ${year}`}
                aria-valuetext={`Day ${dayNum} of ${totalDays}, ${formatDate(asOf)}`}
                style={{ '--range-progress': `${sliderProgress}%` }}
              />
              <div className="report-slider-labels" aria-hidden="true">
                <span>Day 1</span>
                <span>Day {Math.ceil(totalDays / 2)}</span>
                <span>Day {totalDays}</span>
              </div>
            </div>
          </section>

          <section className="stat-grid stat-grid-5 report-stats" aria-label="Report summary">
            <div className="stat-card stat-card-compact">
              <div className="stat-head">
                <span className="stat-label">Expected by day {dayNum}</span>
                <span className="stat-icon"><Clock size={16} /></span>
              </div>
              <div className="stat-value">{formatPct(summary.expectedPct)}</div>
              <div className="stat-help">If every goal stayed on a steady pace</div>
            </div>
            <div className="stat-card stat-card-compact">
              <div className="stat-head">
                <span className="stat-label">Achieved so far</span>
                <span className="stat-icon"><TrendingUp size={16} /></span>
              </div>
              <div className="stat-value">{formatPct(summary.actualPct)}</div>
              <div className="stat-help">Average across {summary.total} goal{summary.total === 1 ? '' : 's'}</div>
            </div>
            <div className="stat-card stat-card-compact stat-card-highlight">
              <div className="stat-head">
                <span className="stat-label">Pace score</span>
                <span className="stat-icon"><Target size={16} /></span>
              </div>
              <div className="stat-value">{formatScore(summary.score)}</div>
              <div className="stat-help">
                {summary.score === null
                  ? 'No pace expected yet'
                  : `${diffPts >= 0 ? 'Ahead of' : 'Behind'} plan by ${formatPct(Math.abs(diffPts))} pts`}
              </div>
            </div>
            <div className="stat-card stat-card-compact">
              <div className="stat-head">
                <span className="stat-label">Goals on track</span>
                <span className="stat-icon"><CheckCircle2 size={16} /></span>
              </div>
              <div className="stat-value">
                {summary.healthy}
                <small>/ {summary.total}</small>
              </div>
              <div className="stat-help">
                {summary.completed} completed · {summary.needsAttention} need attention
              </div>
            </div>
            <div className="stat-card stat-card-compact">
              <div className="stat-head">
                <span className="stat-label">Check-ins</span>
                <span className="stat-icon"><CalendarDays size={16} /></span>
              </div>
              <div className="stat-value">{summary.checkins}</div>
              <div className="stat-help">
                Across {summary.activeDays} active day{summary.activeDays === 1 ? '' : 's'} by this date
              </div>
            </div>
          </section>

          <MomentumPanel
            title="Expected vs actual"
            subtitle={`Average progress across all goals, by day, up to ${formatDate(asOf)}.`}
            data={series}
            height={300}
          />

          <section className="panel months-panel">
            <div className="panel-head">
              <div>
                <h2>Month by month</h2>
                <p>
                  Each month measured against the pace at that point. Future months show the plan
                  still ahead.
                </p>
              </div>
              <div className="chart-legend" aria-label="Month legend">
                <span><i className="legend-dot expected" />Plan</span>
                <span><i className="legend-dot actual" />Done</span>
              </div>
            </div>
            <div className="months-grid">
              {months.map((month) => {
                const isFuture = month.state === 'future';
                const tone = scoreTone(month.score);
                return (
                  <div
                    key={month.month}
                    className={`month-card month-${month.state} tone-${tone}`}
                  >
                    <div className="month-card-top">
                      <strong>{monthShort(month.month)}</strong>
                      {isFuture ? (
                        <span className="month-tag">Planned</span>
                      ) : (
                        <span className={`month-score score-${tone}`}>
                          {month.score === null ? '—' : formatScore(month.score)}
                        </span>
                      )}
                    </div>
                    <div className="month-values">
                      <span>Plan {formatPct(month.expected)}</span>
                      <span>{isFuture ? 'Done —' : `Done ${formatPct(month.actual)}`}</span>
                    </div>
                    <div className="month-bars" aria-hidden="true">
                      <span className="month-bar-track">
                        <i
                          className="month-bar-plan"
                          style={{ width: `${Math.max(0, Math.min(100, month.expected))}%` }}
                        />
                      </span>
                      <span className="month-bar-track">
                        {!isFuture && (
                          <i
                            className="month-bar-done"
                            style={{ width: `${Math.max(0, Math.min(100, month.actual || 0))}%` }}
                          />
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel report-table-panel">
            <div className="panel-head">
              <div>
                <h2>Goal-by-goal</h2>
                <p>
                  Expected value is what a steady pace would have produced by {formatDate(asOf)}.
                </p>
              </div>
              <span className="panel-badge">{rows.length} goal{rows.length === 1 ? '' : 's'}</span>
            </div>
            <div className="table-scroll">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Goal</th>
                    <th>Target</th>
                    <th>Expected by day {dayNum}</th>
                    <th>Achieved</th>
                    <th>Remaining</th>
                    <th>On pace</th>
                    <th>Score</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ goal, stats, onTrack }) => {
                    const meta = categoryMeta(goal.category);
                    const tone = scoreTone(stats.score);
                    return (
                      <tr key={goal.id} style={{ '--cat': meta.color, '--cat-soft': meta.soft }}>
                        <td>
                          <div className="report-goal">
                            <span className="report-goal-icon">
                              <GoalIcon name={goal.icon} size={17} />
                            </span>
                            <div>
                              <strong>{goal.title}</strong>
                              <span>
                                {meta.label} · {cadenceLabel(goal.cadence)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="num-cell">{formatValue(goal.targetValue, goal.unit)}</td>
                        <td>
                          <div className="report-cell-stack">
                            <strong>{formatValue(stats.expectedValue, goal.unit)}</strong>
                            <span>{formatPct(stats.expectedPct)} of target</span>
                          </div>
                        </td>
                        <td>
                          <div className="report-cell-stack">
                            <strong>{formatValue(stats.achieved, goal.unit)}</strong>
                            <ProgressTrack
                              pct={stats.progressPct}
                              color={meta.color}
                              size="sm"
                              showMarker={false}
                              label={`${goal.title} progress at ${formatDate(asOf)}`}
                            />
                            <span>{formatPct(stats.progressPct)} complete</span>
                          </div>
                        </td>
                        <td className="num-cell">{formatValue(stats.remaining, goal.unit)}</td>
                        <td>
                          {onTrack.elapsed > 0 ? (
                            <div className="report-cell-stack">
                              <strong>
                                {onTrack.onTrack} <span className="onpace-of">/ {onTrack.elapsed} days</span>
                              </strong>
                              <span>at or above pace</span>
                            </div>
                          ) : (
                            <span className="muted-dash">—</span>
                          )}
                        </td>
                        <td>
                          <span className={`score-pill score-${tone}`}>
                            {formatScore(stats.score)}
                          </span>
                        </td>
                        <td>
                          <StatusPill status={stats.status} small />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="table-footnote">
              On pace counts the days up to {formatDate(asOf)} when cumulative progress was at or
              above the steady-pace line. Check-ins dated after the report date are not included.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
