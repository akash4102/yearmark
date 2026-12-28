import GoalIcon from './Icon.jsx';
import ProgressTrack from './ProgressTrack.jsx';
import { categoryMeta } from '../data.js';
import { formatPct } from '../lib/format.js';

export default function CategoryBreakdown({ items }) {
  const groups = new Map();
  for (const { goal, stats } of items) {
    if (!groups.has(goal.category)) {
      groups.set(goal.category, {
        category: goal.category,
        meta: categoryMeta(goal.category),
        count: 0,
        progressSum: 0,
        expectedSum: 0,
        completed: 0,
      });
    }
    const group = groups.get(goal.category);
    group.count += 1;
    group.progressSum += stats.progressPct;
    group.expectedSum += stats.expectedPct;
    if (stats.status.key === 'completed') group.completed += 1;
  }

  const rows = [...groups.values()]
    .map((group) => ({
      ...group,
      avgProgress: group.progressSum / group.count,
      avgExpected: group.expectedSum / group.count,
    }))
    .sort((a, b) => b.count - a.count || b.avgProgress - a.avgProgress);

  return (
    <section className="panel categories-panel">
      <div className="panel-head">
        <div>
          <h2>Life areas</h2>
          <p>Where your goals live, and how each area is tracking.</p>
        </div>
      </div>
      <div className="category-list">
        {rows.map((row) => (
          <div
            key={row.category}
            className="category-row"
            style={{ '--cat': row.meta.color, '--cat-soft': row.meta.soft }}
          >
            <span className="category-row-icon">
              <GoalIcon name={row.meta.icon} size={17} />
            </span>
            <div className="category-row-main">
              <div className="category-row-top">
                <strong>{row.meta.label}</strong>
                <span>
                  {row.count} goal{row.count === 1 ? '' : 's'}
                  {row.completed > 0 ? ` · ${row.completed} done` : ''}
                </span>
                <em>{formatPct(row.avgProgress)}</em>
              </div>
              <ProgressTrack
                pct={row.avgProgress}
                expectedPct={row.avgExpected}
                color={row.meta.color}
                size="md"
                label={`${row.meta.label} average progress`}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
