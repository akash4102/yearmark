const CURRENCY_UNITS = new Set(['₹', '$', '€', '£', '¥']);

const SINGULAR_UNITS = {
  pages: 'page',
  days: 'day',
  times: 'time',
  hours: 'hour',
  servings: 'serving',
  steps: 'step',
  books: 'book',
  courses: 'course',
  calls: 'call',
  projects: 'project',
  sessions: 'session',
  entries: 'entry',
};

export function isCurrencyUnit(unit) {
  return CURRENCY_UNITS.has(String(unit || '').trim());
}

function localeForUnit(unit) {
  return unit === '₹' ? 'en-IN' : 'en-US';
}

export function formatNumber(value, { maxDecimals } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';

  const abs = Math.abs(number);
  let decimals;
  if (maxDecimals !== undefined) {
    decimals = maxDecimals;
  } else if (Math.abs(number - Math.round(number)) < 1e-9) {
    decimals = 0;
  } else if (abs < 1) {
    decimals = 4;
  } else if (abs < 10) {
    decimals = 2;
  } else {
    decimals = 2;
  }

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(number);
}

export function formatValue(value, unit, { withUnit = true } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const rawUnit = String(unit || '').trim();
  const cleanUnit =
    Math.abs(number) === 1 && SINGULAR_UNITS[rawUnit] ? SINGULAR_UNITS[rawUnit] : rawUnit;

  if (isCurrencyUnit(cleanUnit)) {
    const abs = Math.abs(number);
    let maxDecimals;
    if (Math.abs(number - Math.round(number)) < 1e-9) maxDecimals = 0;
    else if (abs < 1) maxDecimals = 4;
    else maxDecimals = 2;
    const formatted = new Intl.NumberFormat(localeForUnit(cleanUnit), {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    }).format(number);
    return withUnit ? `${cleanUnit}${formatted}` : formatted;
  }

  const formatted = formatNumber(number);
  if (!withUnit || !cleanUnit) return formatted;
  if (cleanUnit === '%') return `${formatted}%`;
  return `${formatted} ${cleanUnit}`;
}

/** Format a percentage with a sensible number of decimals and a % sign. */
export function formatPct(value, digits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const abs = Math.abs(number);
  let d = digits;
  if (abs === 0) return '0%';
  if (abs >= 100) d = 0;
  else if (abs >= 10) d = Math.min(d, 1);
  else if (abs < 1) d = Math.max(d, 2);
  const rounded = Number(number.toFixed(d));
  return `${rounded.toLocaleString('en-US')}%`;
}

export function formatScore(score) {
  if (score === null || score === undefined || !Number.isFinite(Number(score))) return '—';
  const rounded = Math.round(Number(score));
  if (rounded > 999) return '999%+';
  return `${rounded.toLocaleString('en-US')}%`;
}

/** A number for an input's value or auto placeholder, without thousands separators. */
export function inputNumber(value, { maxDecimals = 4 } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return String(Number(number.toFixed(maxDecimals)));
}
