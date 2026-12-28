import { useMemo, useState } from 'react';
import { Plus, Search, Target, X } from 'lucide-react';
import GoalCard from '../components/GoalCard.jsx';
import { CATEGORY_LIST, categoryMeta } from '../data.js';
import { formatPct } from '../lib/format.js';
import { computeYearSummary } from '../lib/metrics.js';

const STATUS_PRIORITY = {
  at_risk: 0,
  behind: 1,
  missed: 2,
  on_track: 3,
  ahead: 4,
  upcoming: 5,
  completed: 6,
};

const SORT_OPTIONS = [
  { value: 'priority', label: 'Needs attention first' },
  { value: 'newest', label: 'Newest first' },
  { value: 'progress', label: 'Most progress' },
  { value: 'alpha', label: 'A to Z' },
];

export default function Goals({
  year,
  goals,
  today,
  onOpenGoal,
  onQuickLog,
  onNewGoal,
  quickBusyId,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('priority');

  const summary = useMemo(
    () => computeYearSummary(goals, today, { countAllLogs: true }),
    [goals, today],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map();
    for (const goal of goals) counts.set(goal.category, (counts.get(goal.category) || 0) + 1);
    return counts;
  }, [goals]);

  const visibleCategories = useMemo(
    () => CATEGORY_LIST.filter((item) => (categoryCounts.get(item.key) || 0) > 0),
    [categoryCounts],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const items = summary.items.filter(({ goal }) => {
      if (category !== 'all' && goal.category !== category) return false;
      if (!query) return true;
      const haystack = [
        goal.title,
        goal.description,
        goal.unit,
        categoryMeta(goal.category).label,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    const sorted = [...items];
    sorted.sort((a, b) => {
      if (sort === 'newest') return b.goal.id - a.goal.id;
      if (sort === 'alpha') return a.goal.title.localeCompare(b.goal.title);
      if (sort === 'progress') {
        return b.stats.progressPct - a.stats.progressPct || a.goal.title.localeCompare(b.goal.title);
      }
      const priority =
        (STATUS_PRIORITY[a.stats.status.key] ?? 9) - (STATUS_PRIORITY[b.stats.status.key] ?? 9);
      return priority !== 0 ? priority : b.goal.id - a.goal.id;
    });
    return sorted;
  }, [summary.items, search, category, sort]);

  const hasFilters = search.trim() !== '' || category !== 'all';
  const activeCount = summary.total - summary.completed;

  const clearFilters = () => {
    setSearch('');
    setCategory('all');
  };

  return (
    <div className="view goals-view">
      <div className="page-intro">
        <div>
          <span className="eyebrow">{year} · Goal library</span>
          <h1>All goals</h1>
          <p>
            {summary.total === 0
              ? `No goals in ${year} yet. Create one and start building momentum.`
              : `${summary.total} goal${summary.total === 1 ? '' : 's'} across ${visibleCategories.length} life area${
                  visibleCategories.length === 1 ? '' : 's'
                } · ${activeCount} active · ${summary.completed} completed · avg ${formatPct(
                  summary.actualPct,
                )} complete`}
          </p>
        </div>
        {summary.total > 0 && (
          <button type="button" className="btn btn-primary" onClick={onNewGoal}>
            <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
            New goal
          </button>
        )}
      </div>

      {summary.total === 0 ? (
        <div className="empty-panel">
          <span className="empty-panel-icon"><Target size={26} /></span>
          <h2>Your {year} starts here</h2>
          <p>
            Add goals for your health, money, learning, career and relationships. You can log
            progress daily, weekly or whenever it suits you.
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={onNewGoal}>
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            Create your first goal
          </button>
        </div>
      ) : (
        <>
          <section className="toolbar" aria-label="Filter and sort goals">
            <div className="toolbar-row">
              <div className="search-box">
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search goals…"
                  aria-label="Search goals"
                />
                {search && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <div className="toolbar-right">
                <span className="toolbar-count">
                  Showing {filtered.length} of {summary.total}
                </span>
                <label className="sort-select">
                  <span className="sr-only">Sort goals</span>
                  <select value={sort} onChange={(event) => setSort(event.target.value)}>
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="filter-chips" role="group" aria-label="Filter by life area">
              <button
                type="button"
                className={`filter-chip${category === 'all' ? ' is-active' : ''}`}
                onClick={() => setCategory('all')}
                aria-pressed={category === 'all'}
              >
                All
                <span>{summary.total}</span>
              </button>
              {visibleCategories.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`filter-chip${category === item.key ? ' is-active' : ''}`}
                  style={{ '--cat': item.color, '--cat-soft': item.soft }}
                  onClick={() => setCategory(item.key)}
                  aria-pressed={category === item.key}
                >
                  <i className="filter-chip-dot" aria-hidden="true" />
                  {item.label}
                  <span>{categoryCounts.get(item.key) || 0}</span>
                </button>
              ))}
            </div>
          </section>

          {filtered.length === 0 ? (
            <div className="empty-panel empty-panel-sm">
              <span className="empty-panel-icon"><Search size={24} /></span>
              <h2>No goals match those filters</h2>
              <p>Try a different search term or clear the filters to see every goal again.</p>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="goal-grid goals-grid">
              {filtered.map(({ goal, stats }) => (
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

          {hasFilters && filtered.length > 0 && (
            <div className="filter-foot">
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
                <X size={14} aria-hidden="true" />
                Clear filters
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
