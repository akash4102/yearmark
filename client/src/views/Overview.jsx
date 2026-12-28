import { useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import GoalCard from '../components/GoalCard.jsx';
import GoalIcon from '../components/Icon.jsx';
import CategoryBreakdown from '../components/CategoryBreakdown.jsx';
import ConsistencyHeatmap from '../components/ConsistencyHeatmap.jsx';
import MomentumPanel from '../components/MomentumPanel.jsx';
import {
  POPULAR_TEMPLATE_IDS,
  TEMPLATES,
  categoryMeta,
  resolveTemplate,
  templateSummary,
} from '../data.js';
import {
  clampDate,
  daysBetween,
  formatShortDate,
  relativeDayLabel,
  yearEnd,
  yearStart,
} from '../lib/dates.js';
import { formatPct, formatScore, formatValue } from '../lib/format.js';
import {
  buildSeries,
  computeYearSummary,
  getRecentLogs,
  round4,
  yearDayInfo,
} from '../lib/metrics.js';

const TEMPLATE_BY_ID = new Map(TEMPLATES.map((template) => [template.id, template]));
const STATUS_PRIORITY = {
  at_risk: 0,
  behind: 1,
  missed: 2,
  on_track: 3,
  ahead: 4,
  upcoming: 5,
  completed: 6,
};

function quickAmountFor(goal, stats) {
  if (goal.mode === 'reduce') {
    return round4(Math.min(goal.quickAmount, Math.max(stats.remaining, 0)));
  }
  return goal.quickAmount;
}

export default function Overview({
  year,
  goals,
  today,
  onNewGoal,
  onOpenGoal,
  onQuickLog,
  onAddTemplate,
  onViewAll,
  onViewReport,
  quickBusyId,
  addingTemplateId,
}) {
  const dayInfo = useMemo(() => yearDayInfo(year, today), [year, today]);
  const summary = useMemo(
    () => computeYearSummary(goals, today, { countAllLogs: true }),
    [goals, today],
  );

  const isFuture = today < yearStart(year);
  const isPast = today > yearEnd(year);
  const start = yearStart(year);
  const end = yearEnd(year);
  const chartAsOf = clampDate(today, start, end);

  const series = useMemo(
    () => (goals.length ? buildSeries(goals, year, chartAsOf) : []),
    [goals, year, chartAsOf],
  );
  const recentLogs = useMemo(() => getRecentLogs(goals, { limit: 5, countAllLogs: true }), [goals]);

  const previewItems = useMemo(
    () =>
      [...summary.items]
        .sort((a, b) => {
          const priority =
            (STATUS_PRIORITY[a.stats.status.key] ?? 9) - (STATUS_PRIORITY[b.stats.status.key] ?? 9);
          return priority !== 0 ? priority : b.goal.id - a.goal.id;
        })
        .slice(0, 6),
    [summary.items],
  );

  const focus = useMemo(() => {
    if (isPast) {
      const unfinished = summary.items
        .filter((item) => item.stats.remaining > 0)
        .sort(
          (a, b) =>
            (STATUS_PRIORITY[a.stats.status.key] ?? 9) - (STATUS_PRIORITY[b.stats.status.key] ?? 9),
        );
      return {
        title: 'Left unfinished',
        subtitle: `Goals that didn’t reach 100% by the end of ${year}.`,
        date: end,
        items: unfinished,
        activeCount: unfinished.length,
        emptyCopy: 'Every goal made it across the finish line. That’s a year to remember.',
      };
    }

    const focusDate = clampDate(today, start, end);
    const activeItems = summary.items.filter(
      (item) => item.goal.startDate <= focusDate && item.goal.endDate >= focusDate,
    );
    const pending = activeItems
      .filter((item) => !item.goal.logs.some((log) => log.date === focusDate))
      .sort(
        (a, b) =>
          (STATUS_PRIORITY[a.stats.status.key] ?? 9) - (STATUS_PRIORITY[b.stats.status.key] ?? 9),
      );

    return {
      title: isFuture ? 'Day-one checklist' : 'Today’s focus',
      subtitle: isFuture
        ? `Goals waiting for their first check-in on ${formatShortDate(start)}.`
        : 'A quick check-in keeps these moving.',
      date: focusDate,
      items: pending,
      activeCount: activeItems.length,
      emptyCopy: isFuture
        ? 'Nothing waiting for day one. Your first check-ins are already in.'
        : activeItems.length === 0
          ? 'No goals are active today. Upcoming or finished goals live in the Goals view.'
          : 'All caught up — every active goal has a check-in today.',
    };
  }, [summary.items, isPast, isFuture, today, start, end, year]);

  const ringPct = Math.max(0, Math.min(100, summary.actualPct));
  const radius = 68;
  const circumference = 2 * Math.PI * radius;

  const daysToStart = daysBetween(today, start);
  let heroLead;
  if (isFuture) {
    const away = daysToStart === 1 ? 'tomorrow' : `in ${daysToStart} days`;
    heroLead =
      goals.length === 0
        ? `${year} begins ${away}. Set your intentions now and start strong on day one.`
        : `${year} begins ${away}. You’ve set ${goals.length} goal${
            goals.length === 1 ? '' : 's'
          } — add a few early check-ins to build a head start.`;
  } else if (isPast) {
    heroLead =
      goals.length === 0
        ? `${year} has come to a close. Switch the year above to start planning what’s next.`
        : `${year} is in the books — ${dayInfo.totalDays} days, ${goals.length} goal${
            goals.length === 1 ? '' : 's'
          } and ${summary.checkins} check-in${summary.checkins === 1 ? '' : 's'}. Here’s how it all added up.`;
  } else if (goals.length === 0) {
    heroLead = `Day ${dayInfo.elapsed} of ${dayInfo.totalDays}. There’s still time to set a goal that makes ${year} matter — pick a template below or create your own.`;
  } else {
    heroLead =
      dayInfo.remaining === 0
        ? `Day ${dayInfo.elapsed} of ${dayInfo.totalDays} — the final day of ${year}. Finish strong.`
        : `Day ${dayInfo.elapsed} of ${dayInfo.totalDays} — ${dayInfo.remaining} day${
            dayInfo.remaining === 1 ? '' : 's'
          } left to close the gap.`;
  }

  const heroStatusLine =
    summary.total === 0
      ? 'Add a goal to start your ring.'
      : isFuture
        ? `Starts in ${daysToStart} day${daysToStart === 1 ? '' : 's'}`
        : isPast
          ? 'Final result'
          : `Expected by today · ${formatPct(summary.expectedPct)}`;

  const scoreHelper =
    summary.total === 0
      ? isFuture
        ? `Year starts in ${daysToStart} day${daysToStart === 1 ? '' : 's'}`
        : 'Add a goal to see your pace'
      : summary.score === null
        ? isFuture
          ? `Year starts in ${daysToStart} day${daysToStart === 1 ? '' : 's'}`
          : 'No pace expected yet'
        : `${formatPct(summary.actualPct)} achieved vs ${formatPct(summary.expectedPct)} expected`;

  return (
    <div className="view overview-view">
      <section className="hero">
        <div className="hero-content">
          <span className="hero-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            {isFuture ? `${year} · A fresh start` : isPast ? `${year} · Year in review` : `${year} · Your year in motion`}
          </span>
          <h1>
            Make {year} <em>count.</em>
          </h1>
          <p>{heroLead}</p>
          <div className="hero-actions">
            <button type="button" className="btn btn-cream btn-lg" onClick={onNewGoal}>
              <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
              {goals.length === 0 ? 'Create your first goal' : 'Add a goal'}
            </button>
            {goals.length > 0 && (
              <button type="button" className="btn btn-hero-ghost btn-lg" onClick={onViewReport}>
                <BarChart3 size={17} aria-hidden="true" />
                View report
              </button>
            )}
          </div>
        </div>

        <div className="hero-side">
          <div className="hero-ring">
            <svg viewBox="0 0 160 160" className="hero-ring-svg" aria-hidden="true">
              <circle cx="80" cy="80" r={radius} fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="11" />
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#E6B64A"
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - ringPct / 100)}
                transform="rotate(-90 80 80)"
              />
            </svg>
            <div className="hero-ring-center">
              <strong>{formatPct(ringPct)}</strong>
              <span>complete</span>
            </div>
          </div>
          <span className="hero-ring-caption">{heroStatusLine}</span>
        </div>
      </section>

      <section className="stat-grid" aria-label={`${year} summary`}>
        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">Avg. completion</span>
            <span className="stat-icon"><Trophy size={17} /></span>
          </div>
          <div className="stat-value">{summary.total ? formatPct(summary.actualPct) : '—'}</div>
          <div className="stat-help">
            {summary.total
              ? `Across ${summary.total} goal${summary.total === 1 ? '' : 's'} · ${formatPct(summary.expectedPct)} expected`
              : 'No goals yet for this year'}
          </div>
        </div>

        <div className="stat-card stat-card-highlight">
          <div className="stat-head">
            <span className="stat-label">Pace score</span>
            <span className="stat-icon"><TrendingUp size={17} /></span>
          </div>
          <div className="stat-value">{summary.score === null ? '—' : formatScore(summary.score)}</div>
          <div className="stat-help">{scoreHelper}</div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">On track</span>
            <span className="stat-icon"><CheckCircle2 size={17} /></span>
          </div>
          <div className="stat-value">
            {summary.healthy}
            <small>/ {summary.total} goals</small>
          </div>
          <div className="stat-help">
            {summary.total === 0
              ? 'Add a goal to start tracking'
              : summary.needsAttention > 0
                ? `${summary.needsAttention} need${summary.needsAttention === 1 ? 's' : ''} attention · ${summary.completed} completed`
                : `${summary.completed} completed · nothing off track`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">Check-ins</span>
            <span className="stat-icon"><CalendarDays size={17} /></span>
          </div>
          <div className="stat-value">{summary.checkins}</div>
          <div className="stat-help">
            {summary.activeDays > 0
              ? `${summary.activeDays} active day${summary.activeDays === 1 ? '' : 's'} logged in ${year}`
              : `No check-ins logged in ${year} yet`}
          </div>
        </div>
      </section>

      <section className="section goals-section">
        <div className="section-head">
          <div>
            <h2>Your goals</h2>
            <p>
              {goals.length
                ? `${goals.length} goal${goals.length === 1 ? '' : 's'} shaping ${year}.`
                : `Nothing here yet — start with one that matters.`}
            </p>
          </div>
          {goals.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onViewAll}>
              View all {goals.length}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {goals.length === 0 ? (
          <div className="onboarding-card">
            <div className="onboarding-head">
              <div>
                <h3>A year is built one small win at a time.</h3>
                <p>
                  Pick a starter goal to add it to {year} instantly, or build your own from scratch.
                </p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={onNewGoal}>
                <Plus size={16} aria-hidden="true" />
                Create from scratch
              </button>
            </div>
            <div className="onboarding-grid">
              {POPULAR_TEMPLATE_IDS.map((id) => {
                const template = resolveTemplate(TEMPLATE_BY_ID.get(id), year);
                if (!template) return null;
                const meta = categoryMeta(template.category);
                const busy = addingTemplateId === template.id;
                return (
                  <button
                    key={template.id}
                    type="button"
                    className="onboarding-template"
                    style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
                    onClick={() => onAddTemplate(template)}
                    disabled={Boolean(addingTemplateId)}
                  >
                    <span className="onboarding-template-icon">
                      <GoalIcon name={template.icon} size={20} />
                    </span>
                    <span className="onboarding-template-copy">
                      <span className="onboarding-template-cat">{meta.label}</span>
                      <strong>{template.title}</strong>
                      <small>{templateSummary(TEMPLATE_BY_ID.get(id), year)}</small>
                    </span>
                    <span className="onboarding-template-add">
                      {busy ? (
                        <Loader2 size={16} className="spin" aria-hidden="true" />
                      ) : (
                        <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="goal-grid">
            {previewItems.map(({ goal, stats }) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                stats={stats}
                onOpen={onOpenGoal}
                onQuickLog={onQuickLog}
                busy={quickBusyId === goal.id}
              />
            ))}
          </div>
        )}
      </section>

      {goals.length > 0 && (
        <div className="overview-analytics">
          <div className="analytics-top-grid">
            <MomentumPanel data={series} height={284} />

            <section className="panel focus-panel">
              <div className="panel-head">
                <div>
                  <h2>{focus.title}</h2>
                  <p>{focus.subtitle}</p>
                </div>
                {focus.items.length > 0 && (
                  <span className="panel-badge">{focus.items.length} to go</span>
                )}
              </div>

              {focus.items.length === 0 ? (
                <div className="focus-empty">
                  <span className="focus-empty-icon"><CheckCircle2 size={22} /></span>
                  <p>{focus.emptyCopy}</p>
                </div>
              ) : (
                <>
                  <ul className="focus-list">
                    {focus.items.slice(0, 5).map(({ goal, stats }) => {
                      const meta = categoryMeta(goal.category);
                      const isReduce = goal.mode === 'reduce';
                      const quick = quickAmountFor(goal, stats);
                      const isPaidOff = isReduce && stats.remaining <= 0;
                      const busy = quickBusyId === goal.id;
                      const sub = isPast
                        ? `${formatPct(stats.progressPct)} complete · ${formatValue(stats.remaining, goal.unit)} short`
                        : isFuture
                          ? `${formatValue(stats.achieved, goal.unit)} logged · first check-in pending`
                          : `${formatPct(stats.progressPct)} done · ${formatPct(stats.expectedPct)} expected`;
                      return (
                        <li
                          key={goal.id}
                          className="focus-row"
                          style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
                        >
                          <span className="focus-icon">
                            <GoalIcon name={goal.icon} size={18} />
                          </span>
                          <button
                            type="button"
                            className="focus-copy"
                            onClick={() => onOpenGoal(goal)}
                          >
                            <strong>{goal.title}</strong>
                            <span>{sub}</span>
                          </button>
                          <button
                            type="button"
                            className="focus-quick"
                            onClick={() => onQuickLog(goal)}
                            disabled={busy || isPaidOff || quick <= 0}
                            aria-label={`Quick log ${formatValue(quick, goal.unit)} for ${goal.title}`}
                          >
                            {busy ? (
                              <Loader2 size={14} className="spin" aria-hidden="true" />
                            ) : (
                              <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
                            )}
                            {formatValue(quick, goal.unit)}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {focus.items.length > 5 && (
                    <p className="focus-more">
                      + {focus.items.length - 5} more waiting in the Goals view
                    </p>
                  )}
                </>
              )}
            </section>
          </div>

          <div className="analytics-mid-grid">
            <CategoryBreakdown items={summary.items} />

            <section className="panel activity-panel">
              <div className="panel-head">
                <div>
                  <h2>Recent activity</h2>
                  <p>The latest check-ins across all your goals.</p>
                </div>
              </div>

              {recentLogs.length === 0 ? (
                <div className="activity-empty">
                  <span className="focus-empty-icon"><Sparkles size={20} /></span>
                  <p>No check-ins yet. Log your first one and it will show up here.</p>
                </div>
              ) : (
                <ul className="activity-list">
                  {recentLogs.map((log) => {
                    const meta = categoryMeta(log.goal.category);
                    return (
                      <li
                        key={log.id}
                        className="activity-item"
                        style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
                      >
                        <span className="activity-icon">
                          <GoalIcon name={log.goal.icon} size={17} />
                        </span>
                        <button
                          type="button"
                          className="activity-copy"
                          onClick={() => onOpenGoal(log.goal)}
                        >
                          <strong>{log.goal.title}</strong>
                          <span>
                            {log.note ? `${log.note} · ` : ''}
                            {relativeDayLabel(log.date, today)}
                          </span>
                        </button>
                        <span className="activity-amount">
                          +{formatValue(log.amount, log.goal.unit)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <ConsistencyHeatmap year={year} goals={goals} asOf={end} />
        </div>
      )}
    </div>
  );
}
