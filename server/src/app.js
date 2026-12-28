import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { CATEGORIES, ICONS, CADENCES, MODES } from './constants.js';

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 1e12;

const round4 = (value) => Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function parseDateUtc(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

function daysInclusive(start, end) {
  return Math.round((parseDateUtc(end) - parseDateUtc(start)) / 86400000) + 1;
}

function calendarMonths(start, end) {
  const [sy, sm] = start.split('-').map(Number);
  const [ey, em] = end.split('-').map(Number);
  return Math.max(1, (ey - sy) * 12 + (em - sm) + 1);
}

function suggestQuickAmount(targetValue, cadence, startDate, endDate) {
  const days = daysInclusive(startDate, endDate);
  let periods = 1;
  if (cadence === 'daily') periods = days;
  else if (cadence === 'weekly') periods = Math.max(1, days / 7);
  else if (cadence === 'monthly') periods = calendarMonths(startDate, endDate);
  return round4(Math.max(targetValue / periods, 0.0001));
}

function readNumber(raw, field, { min = 0, max = MAX_AMOUNT, exclusiveMin = true } = {}) {
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean') {
    throw new HttpError(422, `${field} is required.`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new HttpError(422, `${field} must be a number.`);
  }
  if (exclusiveMin ? value <= min : value < min) {
    throw new HttpError(422, `${field} must be greater than ${min}.`);
  }
  if (value > max) {
    throw new HttpError(422, `${field} is too large.`);
  }
  return value;
}

function normalizeGoalPayload(body, { achieved = 0 } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'Goal details are required.');
  }

  const year = Number(body.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new HttpError(422, 'Year must be a valid four-digit year.');
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title) throw new HttpError(422, 'Goal title is required.');
  if (title.length > 120) throw new HttpError(422, 'Goal title must be 120 characters or fewer.');

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 600) {
    throw new HttpError(422, 'Description must be 600 characters or fewer.');
  }

  const category = String(body.category || '').toLowerCase();
  if (!CATEGORIES.includes(category)) throw new HttpError(422, 'Choose a valid category.');

  const icon = String(body.icon || 'target').toLowerCase();
  if (!ICONS.includes(icon)) throw new HttpError(422, 'Choose a valid icon.');

  const mode = String(body.mode || '').toLowerCase();
  if (!MODES.includes(mode)) throw new HttpError(422, 'Choose whether this goal builds up or pays down.');

  const targetValue = round4(readNumber(body.targetValue, 'Target value'));

  const unit = typeof body.unit === 'string' ? body.unit.trim() : '';
  if (!unit) throw new HttpError(422, 'Unit is required.');
  if (unit.length > 16) throw new HttpError(422, 'Unit must be 16 characters or fewer.');

  const cadence = String(body.cadence || '').toLowerCase();
  if (!CADENCES.includes(cadence)) throw new HttpError(422, 'Choose a valid check-in rhythm.');

  const startDate = body.startDate || `${year}-01-01`;
  const endDate = body.endDate || `${year}-12-31`;
  if (!parseDateUtc(startDate)) throw new HttpError(422, 'Start date must be a valid date (YYYY-MM-DD).');
  if (!parseDateUtc(endDate)) throw new HttpError(422, 'End date must be a valid date (YYYY-MM-DD).');
  if (startDate > endDate) throw new HttpError(422, 'Start date must be on or before the end date.');
  if (startDate.slice(0, 4) !== String(year) || endDate.slice(0, 4) !== String(year)) {
    throw new HttpError(422, 'Start and end dates must fall inside the goal year.');
  }

  let quickAmount;
  if (body.quickAmount === undefined || body.quickAmount === null || body.quickAmount === '') {
    quickAmount = suggestQuickAmount(targetValue, cadence, startDate, endDate);
  } else {
    quickAmount = round4(readNumber(body.quickAmount, 'Quick-log amount'));
    if (quickAmount > targetValue) {
      throw new HttpError(422, 'Quick-log amount cannot be greater than the target.');
    }
  }

  if (mode === 'reduce' && achieved > targetValue + 1e-9) {
    throw new HttpError(
      422,
      'Target cannot be lower than the amount already logged toward this goal.',
    );
  }

  return {
    year,
    title,
    description,
    category,
    icon,
    mode,
    targetValue,
    unit,
    cadence,
    quickAmount,
    startDate,
    endDate,
  };
}

function normalizeLogInput(body, existing = null) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'Log details are required.');
  }

  const rawAmount = body.amount !== undefined ? body.amount : existing?.amount;
  const amount = round4(readNumber(rawAmount, 'Amount'));

  const date = body.date !== undefined ? body.date : existing?.date;
  if (!parseDateUtc(date)) throw new HttpError(422, 'Date must be a valid date (YYYY-MM-DD).');

  let rawNote = body.note !== undefined ? body.note : existing?.note ?? '';
  if (rawNote === null) rawNote = '';
  if (typeof rawNote !== 'string') throw new HttpError(422, 'Note must be text.');
  const note = rawNote.trim();
  if (note.length > 500) throw new HttpError(422, 'Note must be 500 characters or fewer.');

  return { amount, date, note };
}

function serializeLog(row) {
  return {
    id: row.id,
    goalId: row.goal_id,
    date: row.date,
    amount: row.amount,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeGoal(row, logRows = []) {
  const logs = logRows.map(serializeLog);
  const achieved = round4(logs.reduce((sum, log) => sum + log.amount, 0));
  const target = row.target_value;
  return {
    id: row.id,
    year: row.year,
    title: row.title,
    description: row.description,
    category: row.category,
    icon: row.icon,
    mode: row.mode,
    targetValue: target,
    unit: row.unit,
    cadence: row.cadence,
    quickAmount: row.quick_amount,
    startDate: row.start_date,
    endDate: row.end_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    achieved,
    remaining: round4(Math.max(target - achieved, 0)),
    progressPct: round2(Math.min(achieved / target, 1) * 100),
    logCount: logs.length,
    lastLogged: logs.length ? logs[logs.length - 1].date : null,
    logs,
  };
}

function parseId(raw, label = 'Goal') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, `${label} not found.`);
  return id;
}

export function createApp({ db, clientDist = null } = {}) {
  if (!db) throw new Error('createApp requires a database connection.');

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // The API is local-first; allow calls from the Vite dev server as well.
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    return next();
  });

  // ---------- helpers bound to this db ----------
  const q = {
    goalById: db.prepare('SELECT * FROM goals WHERE id = ?'),
    logsByGoal: db.prepare('SELECT * FROM logs WHERE goal_id = ? ORDER BY date ASC, id ASC'),
    logById: db.prepare('SELECT * FROM logs WHERE id = ?'),
    achievedForGoal: db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM logs WHERE goal_id = ?'),
    logsOutsideRange: db.prepare(
      'SELECT COUNT(*) AS count FROM logs WHERE goal_id = ? AND (date < ? OR date > ?)',
    ),
    touchGoal: db.prepare("UPDATE goals SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"),
  };

  function loadGoal(id) {
    const row = q.goalById.get(id);
    if (!row) return null;
    const logs = q.logsByGoal.all(id);
    return serializeGoal(row, logs);
  }

  function getGoalRowOr404(id) {
    const row = q.goalById.get(id);
    if (!row) throw new HttpError(404, 'Goal not found.');
    return row;
  }

  // ---------- routes ----------
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, name: 'yearmark-api' });
  });

  app.get('/api/goals', (req, res) => {
    const year = req.query.year === undefined ? new Date().getFullYear() : Number(req.query.year);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new HttpError(422, 'Year must be a valid four-digit year.');
    }

    const goalRows = db.prepare('SELECT * FROM goals WHERE year = ? ORDER BY id ASC').all(year);
    const logRows = db
      .prepare(
        `SELECT l.* FROM logs l
         JOIN goals g ON g.id = l.goal_id
         WHERE g.year = ?
         ORDER BY l.date ASC, l.id ASC`,
      )
      .all(year);

    const logsByGoal = new Map();
    for (const log of logRows) {
      if (!logsByGoal.has(log.goal_id)) logsByGoal.set(log.goal_id, []);
      logsByGoal.get(log.goal_id).push(log);
    }

    res.json(goalRows.map((row) => serializeGoal(row, logsByGoal.get(row.id) || [])));
  });

  app.post('/api/goals', (req, res) => {
    const goal = normalizeGoalPayload(req.body);
    const result = db
      .prepare(
        `INSERT INTO goals
          (year, title, description, category, icon, mode, target_value, unit, cadence, quick_amount, start_date, end_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        goal.year,
        goal.title,
        goal.description,
        goal.category,
        goal.icon,
        goal.mode,
        goal.targetValue,
        goal.unit,
        goal.cadence,
        goal.quickAmount,
        goal.startDate,
        goal.endDate,
      );

    const created = loadGoal(Number(result.lastInsertRowid));
    res.status(201).json(created);
  });

  app.get('/api/goals/:id', (req, res) => {
    const goal = loadGoal(parseId(req.params.id));
    if (!goal) throw new HttpError(404, 'Goal not found.');
    res.json(goal);
  });

  app.put('/api/goals/:id', (req, res) => {
    const id = parseId(req.params.id);
    getGoalRowOr404(id);
    const achieved = q.achievedForGoal.get(id).total;
    const goal = normalizeGoalPayload(req.body, { achieved });

    const outside = q.logsOutsideRange.get(id, goal.startDate, goal.endDate).count;
    if (outside > 0) {
      throw new HttpError(
        422,
        `${outside} existing log${outside === 1 ? '' : 's'} fall outside the new goal dates. Adjust or delete those entries first.`,
      );
    }

    db.prepare(
      `UPDATE goals SET
        year = ?, title = ?, description = ?, category = ?, icon = ?, mode = ?,
        target_value = ?, unit = ?, cadence = ?, quick_amount = ?, start_date = ?, end_date = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).run(
      goal.year,
      goal.title,
      goal.description,
      goal.category,
      goal.icon,
      goal.mode,
      goal.targetValue,
      goal.unit,
      goal.cadence,
      goal.quickAmount,
      goal.startDate,
      goal.endDate,
      id,
    );

    res.json(loadGoal(id));
  });

  app.delete('/api/goals/:id', (req, res) => {
    const id = parseId(req.params.id);
    const result = db.prepare('DELETE FROM goals WHERE id = ?').run(id);
    if (result.changes === 0) throw new HttpError(404, 'Goal not found.');
    res.json({ ok: true, id });
  });

  app.post('/api/goals/:id/logs', (req, res) => {
    const goalId = parseId(req.params.id);
    const goalRow = getGoalRowOr404(goalId);
    const input = normalizeLogInput(req.body);

    if (input.date < goalRow.start_date || input.date > goalRow.end_date) {
      throw new HttpError(422, 'Log date must fall inside the goal dates.');
    }

    if (goalRow.mode === 'reduce') {
      const achieved = q.achievedForGoal.get(goalId).total;
      const remaining = round4(Math.max(goalRow.target_value - achieved, 0));
      if (input.amount > remaining + 1e-9) {
        throw new HttpError(422, 'Amount exceeds the remaining balance.', { remaining });
      }
    }

    const result = db
      .prepare('INSERT INTO logs (goal_id, date, amount, note) VALUES (?, ?, ?, ?)')
      .run(goalId, input.date, input.amount, input.note);
    q.touchGoal.run(goalId);

    res.status(201).json({
      log: serializeLog(q.logById.get(Number(result.lastInsertRowid))),
      goal: loadGoal(goalId),
    });
  });

  app.put('/api/logs/:id', (req, res) => {
    const id = parseId(req.params.id, 'Log');
    const logRow = q.logById.get(id);
    if (!logRow) throw new HttpError(404, 'Log not found.');

    const goalRow = q.goalById.get(logRow.goal_id);
    if (!goalRow) throw new HttpError(404, 'Goal not found.');

    const input = normalizeLogInput(req.body, {
      amount: logRow.amount,
      date: logRow.date,
      note: logRow.note,
    });

    if (input.date < goalRow.start_date || input.date > goalRow.end_date) {
      throw new HttpError(422, 'Log date must fall inside the goal dates.');
    }

    if (goalRow.mode === 'reduce') {
      const achieved = q.achievedForGoal.get(goalRow.id).total;
      const otherAchieved = achieved - logRow.amount;
      const remainingBeforeThis = round4(Math.max(goalRow.target_value - otherAchieved, 0));
      if (input.amount > remainingBeforeThis + 1e-9) {
        throw new HttpError(422, 'Amount exceeds the remaining balance.', {
          remaining: remainingBeforeThis,
        });
      }
    }

    db.prepare(
      `UPDATE logs SET amount = ?, date = ?, note = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
    ).run(input.amount, input.date, input.note, id);
    q.touchGoal.run(goalRow.id);

    res.json({
      log: serializeLog(q.logById.get(id)),
      goal: loadGoal(goalRow.id),
    });
  });

  app.delete('/api/logs/:id', (req, res) => {
    const id = parseId(req.params.id, 'Log');
    const logRow = q.logById.get(id);
    if (!logRow) throw new HttpError(404, 'Log not found.');

    db.prepare('DELETE FROM logs WHERE id = ?').run(id);
    q.touchGoal.run(logRow.goal_id);

    res.json({ ok: true, id, goal: loadGoal(logRow.goal_id) });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve the built client when it exists (production mode).
  const indexFile = clientDist ? path.join(clientDist, 'index.html') : null;
  if (clientDist && indexFile && fs.existsSync(indexFile)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => res.sendFile(indexFile));
  }

  // Central error handler.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, ...err.extra });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}
