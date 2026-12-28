import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';

let db;
let server;
let baseUrl;

test.before(async () => {
  db = createDb(':memory:');
  const app = createApp({ db });
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function api(path, { method = 'GET', body, rawBody } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (rawBody !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await response.json();
  } catch {
    // no body
  }
  return { status: response.status, json };
}

const waterGoal = {
  year: 2027,
  title: 'Drink 4L water daily',
  description: 'Stay hydrated every single day.',
  category: 'health',
  icon: 'droplet',
  mode: 'build',
  targetValue: 1460,
  unit: 'L',
  cadence: 'daily',
  startDate: '2027-01-01',
  endDate: '2027-12-31',
};

test('health endpoint responds', async () => {
  const { status, json } = await api('/api/health');
  assert.equal(status, 200);
  assert.equal(json.ok, true);
});

test('creates a build goal and derives a daily quick-log amount', async () => {
  const { status, json } = await api('/api/goals', { method: 'POST', body: waterGoal });
  assert.equal(status, 201);
  assert.equal(json.title, 'Drink 4L water daily');
  assert.equal(json.quickAmount, 4);
  assert.equal(json.achieved, 0);
  assert.equal(json.remaining, 1460);
  assert.equal(json.progressPct, 0);
  assert.deepEqual(json.logs, []);
});

test('validates goal input and reports helpful errors', async () => {
  const missingTitle = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, title: '   ' },
  });
  assert.equal(missingTitle.status, 422);
  assert.match(missingTitle.json.error, /title/i);

  const badQuick = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, quickAmount: 5000 },
  });
  assert.equal(badQuick.status, 422);
  assert.match(badQuick.json.error, /Quick-log/i);

  const badYearDates = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, startDate: '2026-12-01' },
  });
  assert.equal(badYearDates.status, 422);
  assert.match(badYearDates.json.error, /inside the goal year/i);

  const reversedDates = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, startDate: '2027-06-01', endDate: '2027-05-01' },
  });
  assert.equal(reversedDates.status, 422);

  const badCategory = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, category: 'nonsense' },
  });
  assert.equal(badCategory.status, 422);
});

test('logs progress, aggregates logs, and supports quick custom amounts', async () => {
  const created = await api('/api/goals', { method: 'POST', body: waterGoal });
  const id = created.json.id;

  const first = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 4, date: '2027-01-01', note: 'Morning + afternoon' },
  });
  assert.equal(first.status, 201);
  assert.equal(first.json.goal.achieved, 4);
  assert.equal(first.json.goal.remaining, 1456);
  assert.equal(first.json.goal.logCount, 1);
  assert.equal(first.json.log.note, 'Morning + afternoon');

  const second = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: '1.5', date: '2027-01-01' },
  });
  assert.equal(second.status, 201);
  assert.equal(second.json.goal.achieved, 5.5);
  assert.equal(second.json.goal.logCount, 2);
  assert.equal(second.json.goal.lastLogged, '2027-01-01');

  const list = await api('/api/goals?year=2027');
  assert.equal(list.status, 200);
  const found = list.json.find((goal) => goal.id === id);
  assert.equal(found.achieved, 5.5);
  assert.equal(found.logs.length, 1 + 1);
});

test('rejects logs outside the goal window and invalid amounts', async () => {
  const created = await api('/api/goals', { method: 'POST', body: waterGoal });
  const id = created.json.id;

  const outside = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 4, date: '2028-01-01' },
  });
  assert.equal(outside.status, 422);
  assert.match(outside.json.error, /inside the goal dates/i);

  const zero = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 0, date: '2027-02-01' },
  });
  assert.equal(zero.status, 422);

  const badDate = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 1, date: '2027-02-30' },
  });
  assert.equal(badDate.status, 422);
});

test('reduce goals lower the remaining balance and refuse overpayment', async () => {
  const created = await api('/api/goals', {
    method: 'POST',
    body: {
      year: 2027,
      title: 'Pay off car loan EMI',
      category: 'finance',
      icon: 'car',
      mode: 'reduce',
      targetValue: 120000,
      unit: '₹',
      cadence: 'monthly',
      startDate: '2027-01-01',
      endDate: '2027-12-31',
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.quickAmount, 10000);
  assert.equal(created.json.remaining, 120000);
  const id = created.json.id;

  const pay = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 10000, date: '2027-01-05', note: 'January EMI' },
  });
  assert.equal(pay.status, 201);
  assert.equal(pay.json.goal.achieved, 10000);
  assert.equal(pay.json.goal.remaining, 110000);
  assert.equal(pay.json.goal.progressPct, 8.33);

  const tooMuch = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 110001, date: '2027-01-06' },
  });
  assert.equal(tooMuch.status, 422);
  assert.match(tooMuch.json.error, /remaining balance/i);
  assert.equal(tooMuch.json.remaining, 110000);

  const exact = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 110000, date: '2027-02-05' },
  });
  assert.equal(exact.status, 201);
  assert.equal(exact.json.goal.remaining, 0);
  assert.equal(exact.json.goal.progressPct, 100);

  const targetTooLow = await api(`/api/goals/${id}`, {
    method: 'PUT',
    body: {
      year: 2027,
      title: 'Pay off car loan EMI',
      category: 'finance',
      icon: 'car',
      mode: 'reduce',
      targetValue: 50000,
      unit: '₹',
      cadence: 'monthly',
      startDate: '2027-01-01',
      endDate: '2027-12-31',
    },
  });
  assert.equal(targetTooLow.status, 422);
  assert.match(targetTooLow.json.error, /already logged/i);
});

test('edits and deletes logs while keeping aggregates correct', async () => {
  const created = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, title: 'Read 1000 pages', category: 'education', icon: 'book-open', targetValue: 1000, unit: 'pages', quickAmount: 10 },
  });
  const id = created.json.id;
  const log = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 10, date: '2027-01-02' },
  });
  const logId = log.json.log.id;

  const edited = await api(`/api/logs/${logId}`, {
    method: 'PUT',
    body: { amount: 25, note: 'Read two chapters', date: '2027-01-03' },
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.json.goal.achieved, 25);
  assert.equal(edited.json.log.note, 'Read two chapters');
  assert.equal(edited.json.log.date, '2027-01-03');

  const invalidDate = await api(`/api/logs/${logId}`, {
    method: 'PUT',
    body: { date: '2028-01-01' },
  });
  assert.equal(invalidDate.status, 422);

  const removed = await api(`/api/logs/${logId}`, { method: 'DELETE' });
  assert.equal(removed.status, 200);
  assert.equal(removed.json.goal.achieved, 0);
  assert.equal(removed.json.goal.logCount, 0);
});

test('editing goal dates is blocked while logs would fall outside', async () => {
  const created = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, title: 'Journal daily', category: 'personal', icon: 'pencil', targetValue: 365, unit: 'days', quickAmount: 1 },
  });
  const id = created.json.id;
  const log = await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 1, date: '2027-01-15' },
  });

  const shorten = await api(`/api/goals/${id}`, {
    method: 'PUT',
    body: {
      ...waterGoal,
      title: 'Journal daily',
      category: 'personal',
      icon: 'pencil',
      targetValue: 365,
      unit: 'days',
      quickAmount: 1,
      startDate: '2027-02-01',
      endDate: '2027-12-31',
    },
  });
  assert.equal(shorten.status, 422);
  assert.match(shorten.json.error, /outside the new goal dates/i);

  // Remove the log, then the same edit should work, and quick amount should recompute.
  await api(`/api/logs/${log.json.log.id}`, { method: 'DELETE' });
  const updated = await api(`/api/goals/${id}`, {
    method: 'PUT',
    body: {
      ...waterGoal,
      title: 'Journal daily',
      category: 'personal',
      icon: 'pencil',
      targetValue: 334,
      unit: 'days',
      cadence: 'daily',
      startDate: '2027-02-01',
      endDate: '2027-12-31',
    },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.title, 'Journal daily');
  assert.equal(updated.json.quickAmount, 1);

  const invalidUpdate = await api(`/api/goals/${id}`, {
    method: 'PUT',
    body: { ...waterGoal, title: 'Journal daily', startDate: '2027-12-31', endDate: '2027-01-01' },
  });
  assert.equal(invalidUpdate.status, 422);
});

test('deleting a goal removes its logs and year filtering stays isolated', async () => {
  const otherYear = await api('/api/goals', {
    method: 'POST',
    body: {
      ...waterGoal,
      year: 2028,
      title: '2028 water',
      startDate: '2028-01-01',
      endDate: '2028-12-31',
    },
  });
  assert.equal(otherYear.status, 201);

  const created = await api('/api/goals', {
    method: 'POST',
    body: { ...waterGoal, title: 'Temporary goal' },
  });
  const id = created.json.id;
  await api(`/api/goals/${id}/logs`, {
    method: 'POST',
    body: { amount: 4, date: '2027-03-01' },
  });

  const removed = await api(`/api/goals/${id}`, { method: 'DELETE' });
  assert.equal(removed.status, 200);

  const missing = await api(`/api/goals/${id}`);
  assert.equal(missing.status, 404);

  const remainingLogs = db.prepare('SELECT COUNT(*) AS count FROM logs WHERE goal_id = ?').get(id);
  assert.equal(remainingLogs.count, 0);

  const list2028 = await api('/api/goals?year=2028');
  assert.equal(list2028.json.length, 1);
  assert.equal(list2028.json[0].title, '2028 water');

  const list2027 = await api('/api/goals?year=2027');
  assert.ok(list2027.json.every((goal) => goal.year === 2027));
});

test('handles missing resources, malformed JSON, and unknown routes cleanly', async () => {
  assert.equal((await api('/api/goals/999999')).status, 404);
  assert.equal((await api('/api/goals/abc')).status, 404);

  const badJson = await api('/api/goals', { method: 'POST', body: undefined, rawBody: '{not-json' });
  assert.equal(badJson.status, 400);
  assert.match(badJson.json.error, /Invalid JSON/i);

  const unknown = await api('/api/nope');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.json.error, 'API route not found.');
});
