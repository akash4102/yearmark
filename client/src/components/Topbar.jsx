import { CalendarDays, ChevronDown, Plus } from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import { formatLongDate } from '../lib/dates.js';

export default function Topbar({ today, year, years, onYearChange, onNewGoal, onHome }) {
  return (
    <header className="topbar">
      <button type="button" className="topbar-mobile-brand" onClick={onHome} aria-label="Go to overview">
        <BrandMark size={32} />
        <span>Yearmark</span>
      </button>
      <div className="topbar-date">
        <CalendarDays size={16} aria-hidden="true" />
        <span>{formatLongDate(today)}</span>
      </div>

      <div className="topbar-actions">
        <label className="year-select">
          <span className="sr-only">Goal year</span>
          <CalendarDays size={15} aria-hidden="true" className="year-select-icon left" />
          <select value={year} onChange={(event) => onYearChange(Number(event.target.value))}>
            {years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" className="year-select-icon right" />
        </label>
        <button type="button" className="btn btn-primary" onClick={onNewGoal}>
          <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
          <span>New goal</span>
        </button>
      </div>
    </header>
  );
}
