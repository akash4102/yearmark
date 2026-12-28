import { BarChart3, LayoutDashboard, Target } from 'lucide-react';
import BrandMark from './BrandMark.jsx';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'report', label: 'Report', icon: BarChart3 },
];

export default function Sidebar({ view, onNavigate, year, completionPct, goalCount, dayInfo }) {
  const ringPct = Math.max(0, Math.min(100, completionPct || 0));
  const subline =
    dayInfo.state === 'before'
      ? `Starts in ${dayInfo.remaining} day${dayInfo.remaining === 1 ? '' : 's'}`
      : dayInfo.state === 'after'
        ? 'Year complete'
        : `${dayInfo.remaining} day${dayInfo.remaining === 1 ? '' : 's'} to go`;

  return (
    <aside className="sidebar">
      <div className="brand">
        <BrandMark size={42} />
        <div>
          <div className="brand-name">Yearmark</div>
          <div className="brand-tag">Make it count</div>
        </div>
      </div>

      <div className="sidebar-label">Workspace</div>
      <nav className="nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item${active ? ' active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
            >
              <span className="nav-icon">
                <Icon size={18} strokeWidth={2} />
              </span>
              <span className="nav-text">{item.label}</span>
              {item.id === 'goals' && goalCount > 0 && <span className="nav-count">{goalCount}</span>}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-spacer" />

      <div className="sidebar-year-card" aria-label={`${year} progress`}>
        <div
          className="ring"
          style={{
            background: `conic-gradient(var(--gold) ${ringPct * 3.6}deg, rgba(255,255,255,0.14) 0deg)`,
          }}
        >
          <div className="ring-inner">{Math.round(ringPct)}%</div>
        </div>
        <div className="sidebar-year-text">
          <strong>{year} progress</strong>
          <span>{subline}</span>
        </div>
      </div>

      <p className="sidebar-quote">
        Small steps, repeated daily, become a different year.
      </p>
    </aside>
  );
}
