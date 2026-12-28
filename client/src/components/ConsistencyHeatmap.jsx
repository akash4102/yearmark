import { useMemo } from 'react';
import {
  addDays,
  clampDate,
  formatDate,
  monthShort,
  parseDate,
  yearEnd,
  yearStart,
} from '../lib/dates.js';

const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

function levelFor(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
}

export default function ConsistencyHeatmap({ year, goals, asOf }) {
  const start = yearStart(year);
  const end = yearEnd(year);
  const cutoff = clampDate(asOf || end, start, end);

  const { cells, monthLabels, activeDays, totalCheckins } = useMemo(() => {
    const counts = new Map();
    for (const goal of goals) {
      for (const log of goal.logs) {
        if (log.date > cutoff || log.date < start || log.date > end) continue;
        counts.set(log.date, (counts.get(log.date) || 0) + 1);
      }
    }

    const offset = (parseDate(start).getDay() + 6) % 7; // Monday-first grid
    const list = [];
    for (let i = 0; i < offset; i += 1) list.push(null);

    let cursor = start;
    while (cursor <= end) {
      list.push({
        date: cursor,
        count: counts.get(cursor) || 0,
        future: cursor > cutoff,
      });
      cursor = addDays(cursor, 1);
    }
    while (list.length % 7 !== 0) list.push(null);

    const labels = [];
    list.forEach((cell, index) => {
      if (cell && cell.date.endsWith('-01')) {
        labels.push({
          week: Math.floor(index / 7),
          label: monthShort(Number(cell.date.slice(5, 7)) - 1),
        });
      }
    });

    let active = 0;
    let total = 0;
    for (const count of counts.values()) {
      if (count > 0) active += 1;
      total += count;
    }

    return { cells: list, monthLabels: labels, activeDays: active, totalCheckins: total };
  }, [goals, start, end, cutoff]);

  const weekCount = cells.length / 7;

  return (
    <section className="panel heatmap-panel">
      <div className="panel-head">
        <div>
          <h2>Consistency</h2>
          <p>Every square is a day. Darker squares mean more check-ins.</p>
        </div>
        <div className="heatmap-meta">
          <span>
            <strong>{activeDays}</strong> active day{activeDays === 1 ? '' : 's'} ·{' '}
            <strong>{totalCheckins}</strong> check-in{totalCheckins === 1 ? '' : 's'}
          </span>
          <span className="heatmap-scale" aria-hidden="true">
            Less
            <i className="heat-cell level-0" />
            <i className="heat-cell level-1" />
            <i className="heat-cell level-2" />
            <i className="heat-cell level-3" />
            <i className="heat-cell level-4" />
            More
          </span>
        </div>
      </div>

      <div className="heatmap-layout">
        <div className="heatmap-day-labels" aria-hidden="true">
          {DAY_LABELS.map((label, index) => (
            <span key={index}>{label}</span>
          ))}
        </div>
        <div className="heatmap-scroll">
          <div
            className="heatmap-months"
            style={{ gridTemplateColumns: `repeat(${weekCount}, 12px)` }}
            aria-hidden="true"
          >
            {monthLabels.map((item) => (
              <span key={item.label} style={{ gridColumnStart: item.week + 1, gridRowStart: 1 }}>
                {item.label}
              </span>
            ))}
          </div>
          <div
            className="heatmap-weeks"
            role="img"
            aria-label={`${year} check-in calendar: ${totalCheckins} check-ins across ${activeDays} active days`}
            style={{
              gridAutoFlow: 'column',
              gridTemplateColumns: `repeat(${weekCount}, 12px)`,
              gridTemplateRows: 'repeat(7, 12px)',
            }}
          >
            {cells.map((cell, index) =>
              cell ? (
                <span
                  key={cell.date}
                  className={`heat-cell level-${levelFor(cell.count)}${cell.future ? ' is-future' : ''}`}
                  title={`${formatDate(cell.date)} — ${cell.count} check-in${cell.count === 1 ? '' : 's'}`}
                />
              ) : (
                <span key={`empty-${index}`} className="heat-cell is-empty" aria-hidden="true" />
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
