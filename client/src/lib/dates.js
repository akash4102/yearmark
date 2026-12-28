const DAY_MS = 86400000;

export const pad2 = (value) => String(value).padStart(2, '0');

export function toDateStr(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayStr() {
  return toDateStr(new Date());
}

/** Parse a YYYY-MM-DD string as local midnight (never UTC, to avoid off-by-one days). */
export function parseDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(value, amount) {
  const date = parseDate(value);
  date.setDate(date.getDate() + amount);
  return toDateStr(date);
}

export function daysBetween(from, to) {
  const a = parseDate(from);
  const b = parseDate(to);
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

export function daysInclusive(from, to) {
  return Math.max(0, daysBetween(from, to) + 1);
}

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year) {
  return isLeapYear(year) ? 366 : 365;
}

export function yearStart(year) {
  return `${year}-01-01`;
}

export function yearEnd(year) {
  return `${year}-12-31`;
}

export function clampDate(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function dayOfYear(value) {
  const year = Number(value.slice(0, 4));
  return daysBetween(yearStart(year), value) + 1;
}

export function dateFromDayOfYear(year, day) {
  return addDays(yearStart(year), Math.max(1, Math.min(daysInYear(year), day)) - 1);
}

export function monthShort(monthIndex) {
  return new Date(2000, monthIndex, 1).toLocaleDateString('en-GB', { month: 'short' });
}

export function monthLong(monthIndex) {
  return new Date(2000, monthIndex, 1).toLocaleDateString('en-GB', { month: 'long' });
}

/** e.g. "29 Dec 2026" */
export function formatDate(value, { year = 'numeric', month = 'short', day = 'numeric' } = {}) {
  if (!value) return '—';
  return parseDate(value).toLocaleDateString('en-GB', { day, month, year });
}

/** e.g. "29 Dec" */
export function formatShortDate(value) {
  if (!value) return '—';
  return parseDate(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** e.g. "29 December 2026" */
export function formatLongDate(value) {
  if (!value) return '—';
  return parseDate(value).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** e.g. "29 Dec 2026" (medium style, no weekday) */
export function formatDateWithWeekday(value) {
  if (!value) return '—';
  return parseDate(value).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function relativeDayLabel(value, today = todayStr()) {
  if (!value) return '';
  if (value === today) return 'Today';
  if (value === addDays(today, -1)) return 'Yesterday';
  if (value === addDays(today, 1)) return 'Tomorrow';
  return formatShortDate(value);
}

export function formatDateRange(start, end) {
  const a = parseDate(start);
  const b = parseDate(end);
  if (start === end) return formatDate(start);
  if (a.getFullYear() === b.getFullYear()) {
    if (a.getMonth() === b.getMonth()) {
      return `${a.getDate()}–${formatDate(end)}`;
    }
    return `${formatShortDate(start)} – ${formatDate(end)}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

/**
 * In December, plan for the year that is about to begin; otherwise default to the current year.
 */
export function getDefaultYear(today = todayStr()) {
  const year = Number(today.slice(0, 4));
  const monthIndex = Number(today.slice(5, 7)) - 1;
  return monthIndex === 11 ? year + 1 : year;
}
