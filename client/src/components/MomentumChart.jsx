import { useId, useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate, monthShort } from '../lib/dates.js';
import { formatPct } from '../lib/format.js';

function MomentumTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0].payload;
  const actual = point.actual;
  const expected = point.expected;
  const diff = actual !== null && actual !== undefined ? actual - expected : null;

  return (
    <div className="chart-tooltip">
      <span className="chart-tooltip-date">{formatDate(point.date)}</span>
      <div className="chart-tooltip-row">
        <span><i className="legend-dot actual" />Your progress</span>
        <strong>{actual !== null && actual !== undefined ? formatPct(actual) : '—'}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span><i className="legend-dot expected" />Expected pace</span>
        <strong>{formatPct(expected)}</strong>
      </div>
      {diff !== null && (
        <div className={`chart-tooltip-diff ${diff >= 0 ? 'is-up' : 'is-down'}`}>
          {diff >= 0 ? '+' : ''}
          {formatPct(diff)} vs pace
        </div>
      )}
    </div>
  );
}

export default function MomentumChart({ data, height = 280 }) {
  const rawId = useId();
  const gradientId = `momentum-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;

  const { monthTicks, monthLabels, totalDays } = useMemo(() => {
    const labels = new Map();
    const ticks = [];
    let lastMonth = '';
    for (const point of data) {
      const month = point.date.slice(0, 7);
      if (month !== lastMonth) {
        lastMonth = month;
        labels.set(point.day, monthShort(Number(point.date.slice(5, 7)) - 1));
        ticks.push(point.day);
      }
    }
    return {
      monthTicks: ticks,
      monthLabels: labels,
      totalDays: data.length ? data[data.length - 1].day : 365,
    };
  }, [data]);

  const actualPoints = data.filter(
    (point) => point.actual !== null && point.actual !== undefined,
  ).length;

  if (!data.length) {
    return <div className="chart-empty" style={{ height }}>No goal data to chart yet.</div>;
  }

  return (
    <div className="chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F5B45" stopOpacity={0.26} />
              <stop offset="100%" stopColor="#1F5B45" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#ECE7DC" strokeDasharray="3 5" />
          <XAxis
            dataKey="day"
            type="number"
            scale="linear"
            domain={[1, totalDays]}
            ticks={monthTicks}
            interval={0}
            tickFormatter={(value) => monthLabels.get(value) || ''}
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            tick={{ fill: '#7A8279', fontSize: 11, fontWeight: 600 }}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(value) => `${value}%`}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#7A8279', fontSize: 11, fontWeight: 600 }}
            width={50}
          />
          <Tooltip
            content={<MomentumTooltip />}
            cursor={{ stroke: '#C7D0C8', strokeWidth: 1, strokeDasharray: '4 4' }}
            wrapperStyle={{ outline: 'none' }}
          />
          <Line
            type="monotone"
            dataKey="expected"
            name="Expected pace"
            stroke="#9AA79E"
            strokeWidth={2}
            strokeDasharray="5 5"
            dot={false}
            activeDot={{ r: 4, fill: '#9AA79E', stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="actual"
            name="Your progress"
            stroke="#1F5B45"
            strokeWidth={2.6}
            fill={`url(#${gradientId})`}
            connectNulls={false}
            dot={
              actualPoints > 0 && actualPoints <= 16
                ? { r: 3, fill: '#1F5B45', stroke: '#fff', strokeWidth: 1.5 }
                : false
            }
            activeDot={{ r: 5, fill: '#1F5B45', stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
