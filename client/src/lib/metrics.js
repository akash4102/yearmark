import {
  addDays,
  daysBetween,
  daysInYear,
  daysInclusive,
  pad2,
  parseDate,
  toDateStr,
  yearEnd,
  yearStart,
} from './dates.js';

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
export const round4 = (value) => Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
export const clamp01 = (value) => Math.max(0, Math.min(1, value));

export function goalWindowDays(goal) {
  return Math.max(1, daysInclusive(goal.startDate, goal.endDate));
}

/**
 * Fraction of the goal's timeline that should be complete by the end of `date`.
 * Uses inclusive day counting: on the final day the expected fraction is 1.
 */
export function expectedFractionAt(goal, date) {
  if (date < goal.startDate) return 0;
  if (date >= goal.endDate) return 1;
  const elapsed = daysBetween(goal.startDate, date) + 1;
  return clamp01(elapsed / goalWindowDays(goal));
}

export function logsFor(goal, asOf, countAllLogs = false) {
  if (countAllLogs) return goal.logs;
  return goal.logs.filter((log) => log.date <= asOf);
}

export function achievedFromLogs(logs) {
  return round4(logs.reduce((sum, log) => sum + log.amount, 0));
}

function deriveStatus({ goal, achieved, target, actualFrac, expectedFrac, score, asOf }) {
  if (achieved >= target - 1e-9) {
    return { key: 'completed', label: 'Completed' };
  }
  if (asOf < goal.startDate) {
    return achieved > 0
      ? { key: 'ahead', label: 'Early start' }
      : { key: 'upcoming', label: 'Upcoming' };
  }
  if (asOf > goal.endDate) {
    return { key: 'missed', label: 'Missed' };
  }

  const daysIn = daysBetween(goal.startDate, asOf) + 1;
  if (score !== null && score >= 110) {
    return { key: 'ahead', label: 'Ahead' };
  }
  if (daysIn <= 1) {
    // Day one is a grace day: there is no reason to be "behind" before it ends.
    return { key: 'on_track', label: 'On track' };
  }
  if (score !== null && score >= 85) {
    return { key: 'on_track', label: 'On track' };
  }
  if (score !== null && score >= 55) {
    return { key: 'behind', label: 'Behind' };
  }
  return { key: 'at_risk', label: 'Off track' };
}

/**
 * Full set of pacing metrics for one goal at a moment in time.
 *
 * - `asOf` is the date expectations are measured against.
 * - `countAllLogs` decides whether "achieved" ignores the as-of cutoff. The dashboard counts every
 *   logged entry (so a check-in for a future-dated goal shows up immediately), while the report is
 *   strictly "as of" the chosen day.
 */
export function computeGoalStats(goal, asOf, { countAllLogs = false } = {}) {
  const logs = logsFor(goal, asOf, countAllLogs);
  const target = goal.targetValue;
  const achieved = achievedFromLogs(logs);
  const remaining = round4(Math.max(target - achieved, 0));
  const actualFrac = clamp01(achieved / target);
  const expectedFrac = expectedFractionAt(goal, asOf);
  const windowDays = goalWindowDays(goal);
  const progressPct = actualFrac * 100;
  const expectedPct = expectedFrac * 100;
  const expectedValue = round4(target * expectedFrac);
  const score = expectedFrac > 0 ? (actualFrac / expectedFrac) * 100 : null;
  const status = deriveStatus({ goal, achieved, target, actualFrac, expectedFrac, score, asOf });

  const activeDays = new Set(logs.map((log) => log.date));
  let daysLeft;
  if (asOf < goal.startDate) daysLeft = windowDays;
  else if (asOf >= goal.endDate) daysLeft = 0;
  else daysLeft = daysBetween(asOf, goal.endDate) + 1;

  const neededPerDay = remaining > 0 && daysLeft > 0 ? remaining / daysLeft : null;
  const elapsedWindowDays =
    asOf < goal.startDate
      ? 0
      : Math.min(windowDays, daysBetween(goal.startDate, asOf) + 1);
  const lastLog = logs.length ? logs[logs.length - 1] : null;

  return {
    logs,
    achieved,
    remaining,
    target,
    actualFrac,
    expectedFrac,
    progressPct,
    expectedPct,
    expectedValue,
    score,
    status,
    logCount: logs.length,
    activeDays: activeDays.size,
    lastLog,
    lastLogged: lastLog?.date || null,
    daysLeft,
    neededPerDay,
    diffPts: progressPct - expectedPct,
    windowDays,
    elapsedWindowDays,
  };
}

export function computeYearSummary(goals, asOf, { countAllLogs = false } = {}) {
  const items = goals.map((goal) => ({ goal, stats: computeGoalStats(goal, asOf, { countAllLogs }) }));
  const total = items.length;

  const actualPct = total ? items.reduce((sum, item) => sum + item.stats.progressPct, 0) / total : 0;
  const expectedPct = total
    ? items.reduce((sum, item) => sum + item.stats.expectedPct, 0) / total
    : 0;
  const score = total && expectedPct > 1e-9 ? (actualPct / expectedPct) * 100 : null;

  const completed = items.filter((item) => item.stats.status.key === 'completed').length;
  const healthy = items.filter((item) =>
    ['completed', 'ahead', 'on_track'].includes(item.stats.status.key),
  ).length;
  const needsAttention = items.filter((item) =>
    ['behind', 'at_risk', 'missed'].includes(item.stats.status.key),
  ).length;
  const upcoming = items.filter((item) => item.stats.status.key === 'upcoming').length;

  const activeDays = new Set();
  const checkins = items.reduce((sum, item) => {
    for (const log of item.stats.logs) activeDays.add(log.date);
    return sum + item.stats.logCount;
  }, 0);

  return {
    items,
    total,
    actualPct,
    expectedPct,
    score,
    completed,
    healthy,
    needsAttention,
    upcoming,
    checkins,
    activeDays: activeDays.size,
  };
}

/**
 * Number of days (up to asOf) on which cumulative progress was at or above the steady pace.
 */
export function computeOnTrackDays(goal, asOf) {
  const lastDay = asOf < goal.endDate ? asOf : goal.endDate;
  if (lastDay < goal.startDate) return { onTrack: 0, elapsed: 0 };

  const daily = new Map();
  for (const log of goal.logs) {
    if (log.date >= goal.startDate && log.date <= lastDay) {
      daily.set(log.date, (daily.get(log.date) || 0) + log.amount);
    }
  }

  const windowDays = goalWindowDays(goal);
  let cumulative = 0;
  let onTrack = 0;
  let elapsed = 0;
  let cursor = goal.startDate;
  while (cursor <= lastDay) {
    elapsed += 1;
    cumulative += daily.get(cursor) || 0;
    const expectedValue = (elapsed / windowDays) * goal.targetValue;
    if (cumulative >= expectedValue - 1e-6) onTrack += 1;
    cursor = addDays(cursor, 1);
  }
  return { onTrack, elapsed };
}

/**
 * Average actual vs expected percentage for every day of the year. `actual` is null after asOf.
 */
export function buildSeries(goals, year, asOf) {
  const start = yearStart(year);
  const totalDays = daysInYear(year);
  if (!goals.length) return [];

  const states = goals.map((goal) => ({
    goal,
    logs: goal.logs.filter((log) => log.date <= asOf),
    index: 0,
    cumulative: 0,
    windowDays: goalWindowDays(goal),
  }));

  const points = [];
  let cursor = start;
  for (let day = 1; day <= totalDays; day += 1) {
    const hasActual = cursor <= asOf;
    let expectedSum = 0;
    let actualSum = 0;

    for (const state of states) {
      expectedSum += expectedFractionAt(state.goal, cursor) * 100;
      if (hasActual) {
        while (state.index < state.logs.length && state.logs[state.index].date <= cursor) {
          state.cumulative += state.logs[state.index].amount;
          state.index += 1;
        }
        actualSum += clamp01(state.cumulative / state.goal.targetValue) * 100;
      }
    }

    points.push({
      date: cursor,
      day,
      expected: round2(expectedSum / states.length),
      actual: hasActual ? round2(actualSum / states.length) : null,
    });
    cursor = addDays(cursor, 1);
  }
  return points;
}

/** Daily actual vs expected series for a single goal. */
export function buildGoalSeries(goal, year, asOf) {
  const start = yearStart(year);
  const totalDays = daysInYear(year);
  const logs = goal.logs.filter((log) => log.date <= asOf);
  let index = 0;
  let cumulative = 0;
  const points = [];
  let cursor = start;
  for (let day = 1; day <= totalDays; day += 1) {
    while (index < logs.length && logs[index].date <= cursor) {
      cumulative += logs[index].amount;
      index += 1;
    }
    points.push({
      date: cursor,
      day,
      expected: round2(expectedFractionAt(goal, cursor) * 100),
      actual: cursor <= asOf ? round2(clamp01(cumulative / goal.targetValue) * 100) : null,
    });
    cursor = addDays(cursor, 1);
  }
  return points;
}

/** Twelve mini summaries: expected vs actual at each month (or asOf within the current month). */
export function buildMonthSummary(goals, year, asOf) {
  const months = [];
  for (let month = 0; month < 12; month += 1) {
    const monthStart = `${year}-${pad2(month + 1)}-01`;
    const monthEnd = toDateStr(new Date(year, month + 1, 0));

    if (asOf < monthStart || !goals.length) {
      const expected = goals.length
        ? goals.reduce((sum, goal) => sum + expectedFractionAt(goal, monthEnd) * 100, 0) / goals.length
        : 0;
      months.push({
        month,
        monthStart,
        monthEnd,
        state: 'future',
        expected: round2(expected),
        actual: null,
        score: null,
        effectiveDate: null,
      });
      continue;
    }

    const effectiveDate = asOf < monthEnd ? asOf : monthEnd;
    let expectedSum = 0;
    let actualSum = 0;
    for (const goal of goals) {
      expectedSum += expectedFractionAt(goal, effectiveDate) * 100;
      let achieved = 0;
      for (const log of goal.logs) {
        if (log.date > effectiveDate) break;
        achieved += log.amount;
      }
      actualSum += clamp01(achieved / goal.targetValue) * 100;
    }
    const expected = expectedSum / goals.length;
    const actual = actualSum / goals.length;
    months.push({
      month,
      monthStart,
      monthEnd,
      state: asOf >= monthEnd ? 'past' : 'current',
      expected: round2(expected),
      actual: round2(actual),
      score: expected > 1e-9 ? (actual / expected) * 100 : null,
      effectiveDate,
    });
  }
  return months;
}

export function getRecentLogs(goals, { asOf = null, countAllLogs = true, limit = 6 } = {}) {
  const rows = [];
  for (const goal of goals) {
    for (const log of goal.logs) {
      if (!countAllLogs && asOf && log.date > asOf) continue;
      rows.push({ ...log, goal });
    }
  }
  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });
  return rows.slice(0, limit);
}

export function uniqueLogDates(goals) {
  const dates = new Set();
  for (const goal of goals) {
    for (const log of goal.logs) dates.add(log.date);
  }
  return [...dates].sort();
}

/** Small helper for the day count copy ("Day 181 of 365"). */
export function yearDayInfo(year, today) {
  const start = yearStart(year);
  const end = yearEnd(year);
  const totalDays = daysInYear(year);
  if (today < start) {
    return { state: 'before', elapsed: 0, totalDays, remaining: daysBetween(today, start), start, end };
  }
  if (today > end) {
    return { state: 'after', elapsed: totalDays, totalDays, remaining: 0, start, end };
  }
  const elapsed = daysBetween(start, today) + 1;
  return { state: 'during', elapsed, totalDays, remaining: totalDays - elapsed, start, end };
}
