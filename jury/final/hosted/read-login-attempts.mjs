import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loginAttemptNonce, loginAttemptPrefix, loginAttemptTag } from './login-attempt.mjs';
import { jurorNamesFromRoster } from './sheets-rows.mjs';

const moscow = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23'
});
const today = moscow.format(new Date()).split(' ')[0];
const [setup, date = today, ...extra] = process.argv.slice(2);
assert.ok(setup && !extra.length, 'Usage: node read-login-attempts.mjs PRIVATE_SETUP [YYYY-MM-DD]');
assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
const start = new Date(date + 'T00:00:00+03:00');
assert.equal(moscow.format(start).split(' ')[0], date, 'Invalid date in Moscow');
const now = Date.now();
const dayEnd = start.getTime() + 86400000;
assert.ok(now > start.getTime(), 'Date is in the future');
// Both password requests have a 12-second timeout. Keep both replies even across midnight.
const retryWindow = 30000;
const logStart = start.getTime() - retryWindow;
const logEnd = Math.min(now, dayEnd + retryWindow);
const ranges = [[logStart, Math.min(logEnd, logStart + 86400000)]];
if (ranges[0][1] < logEnd) ranges.push([ranges[0][1], logEnd]);

const project = JSON.parse(await readFile(join(setup, 'project.json'), 'utf8'));
assert.equal(project.name, 'a-house-mts-jury');
assert.match(project.ref, /^[a-z]{20}$/);
const names = jurorNamesFromRoster(await readFile(join(setup, 'jury-final-access.tsv'), 'utf8'));
const header = "log_attributes['request.headers.x_client_info']";
const sql = `
  SELECT ${header} AS tag, toString(min(timestamp)) AS started,
    arraySort(groupUniqArray(toInt32OrZero(log_attributes['response.status_code']))) AS statuses
  FROM logs
  WHERE source = 'edge_logs' AND log_attributes['request.path'] = '/auth/v1/token'
    AND log_attributes['request.method'] = 'POST'
    AND position(concat(log_attributes['request.search'], ' ', log_attributes['request.url']), 'grant_type=password') > 0
    AND startsWith(${header}, '${loginAttemptPrefix}')
  GROUP BY tag ORDER BY started
`;

function readLogs(from, to) {
  let output;
  try {
    output = JSON.parse(execFileSync(join(setup, 'google-sheets', 'supabase'), [
      'logs', `--remote=${project.ref}`, '--from', new Date(from).toISOString(), '--to', new Date(to).toISOString(),
      '--sql', sql, '--output-format', 'json'
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 45000, maxBuffer: 8 * 1024 * 1024 }));
  } catch {
    throw new Error('Не удалось прочитать журнал входа Supabase.');
  }
  const rows = Array.isArray(output) ? output : output.records?.flatMap(record => record.rows ?? []);
  assert.ok(Array.isArray(rows), 'Unexpected login log response');
  return rows;
}

const attempts = new Map();
for (const [from, to] of ranges) {
  for (const { tag, started, statuses } of readLogs(from, to)) {
    const time = Date.parse(started.replace(' ', 'T') + 'Z');
    assert.ok(Number.isFinite(time), 'Invalid login log timestamp');
    const attempt = attempts.get(tag) ?? { time, statuses: new Set() };
    attempt.time = Math.min(attempt.time, time);
    for (const status of statuses) attempt.statuses.add(status);
    attempts.set(tag, attempt);
  }
}

const failures = [];
for (const [tag, { time, statuses }] of attempts) {
  if (time < start.getTime() || time >= dayEnd || time > now - retryWindow) continue;
  const nonce = loginAttemptNonce(tag);
  const codes = [...statuses];
  if (!nonce || !codes.some(status => status >= 400) || codes.some(status => status >= 200 && status < 300)) continue;
  const candidates = await Promise.all([...names].map(async ([login, name]) =>
    tag === await loginAttemptTag(login, nonce) ? name : null));
  failures.push({ timeMoscow: moscow.format(new Date(time)), juror: candidates.find(Boolean) ?? null,
    httpStatuses: codes.sort((a, b) => a - b) });
}
console.log(JSON.stringify({ date, failures }, null, 2));
