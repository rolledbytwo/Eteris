import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { sums } from '../src/scripts/sums.js';
import { COUNTED, when } from '../src/data/counted.js';
import { Plays } from '../worker/plays.mjs';
import worker from '../worker/songs.mjs';
const HOME = 'https://rolledbytwo.github.io', T = Date.parse('2026-12-23T10:00:00Z'), DAY = 864e5; // a Wednesday
const box = () => {
  const db = new DatabaseSync(':memory:'), p = new Plays({ storage: { sql: { exec: (q, ...a) => { if (a.length) db.prepare(q).run(...a); else db.exec(q); } } } });
  return Object.assign(p, { all: (what) => db.prepare(`SELECT * FROM ${what}`).all().map((r) => Object.values(r)) });
};
const person = (at, over = {}) => { const m = {}, keep = { get: (k, d) => m[k] ?? d, set: (k, v) => { m[k] = structuredClone(v); } }, out = []; return { m, out, ...sums(keep, 'https://h/songs', { live: true, now: () => at.t, send: async (u, o) => { out.push([u, JSON.parse(o.body)]); return over.answer?.() ?? { ok: true }; }, beacon: (u, b) => { out.push([u, JSON.parse(b)]); return over.beacon ?? true; } }) }; };
test('days, weeks from Monday and months, by the clock in Vilnius', () => {
  assert.deepEqual(when(Date.parse('2026-12-27T22:30:00Z')), { day: '2026-12-28', week: '2026-12-28', month: '2026-12' });
  assert.deepEqual(when(Date.parse('2027-01-03T12:00:00Z')), { day: '2027-01-03', week: '2026-12-28', month: '2027-01' });
});
test('one person counts once a day, a week and a month, and is new only once', async () => {
  const at = { t: T }, p = person(at); await p.flush(); await p.flush(); assert.deepEqual(p.out, [['https://h/sums', { fresh: ['day', 'week', 'month', 'ever'], sums: {} }]]);
  at.t += DAY; await p.flush(); at.t += 5 * DAY; await p.flush(); at.t += 5 * DAY; await p.flush(); assert.deepEqual(p.out.slice(1).map((x) => x[1].fresh), [['day'], ['day', 'week'], ['day', 'week', 'month']].map((x, i) => (i === 2 ? x.filter((k) => k !== 'week' || when(at.t).week !== when(at.t - 5 * DAY).week) : x)));
});
test('each thing counts once a day, minutes add up and nothing is lost', async () => {
  const at = { t: T }; let ok = false; const p = person(at, { answer: () => ({ ok, status: 502 }) });
  p.did('feature', 'search'); p.did('feature', 'search'); for (let i = 0; i < 30; i++) p.listened(5); await p.flush();
  assert.equal(p.out[0][1].sums['feature:search'], 1); assert.equal(p.out[0][1].sums['listen:minutes'], 2);
  ok = true; await p.flush(); assert.deepEqual(p.out[1][1], p.out[0][1]); for (let i = 0; i < 6; i++) p.listened(5); p.did('feature', 'search'); await p.flush(); assert.deepEqual(p.out[2][1].sums, { 'listen:minutes': 1 });
  at.t += DAY; p.did('feature', 'search'); p.leave(); assert.equal(p.out[3][1].sums['feature:search'], 1); p.leave(); assert.equal(p.out.length, 4);
});
const ask = (env, body, { origin = HOME, ua = 'Mozilla', method = 'POST', cc = 'LT' } = {}) => { const r = new Request('https://h/sums', { method, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined, headers: { origin, 'user-agent': ua, 'cf-connecting-ip': '1.2.3.4' } }); Object.defineProperty(r, 'cf', { value: { country: cc } }); return worker.fetch(r, env).then((x) => x.status); };
test('only known words are written, never anything else', async () => {
  const p = box(), env = { PLAYS: { idFromName: (x) => x, get: () => ({ fetch: (u) => p.fetch(new Request(u)) }) } };
  assert.equal(await ask(env, { fresh: ['day', 'week', 'month', 'ever'], sums: { 'feature:search': 9, 'feature:my secret': 1, 'moment:chill': 1, 'language:lt': 1, 'listen:minutes': 90, 'listen:people': 1, 'silent station:m1': 1, 'constructor:x': 1, 'name:Jonas': 1 } }), 204);
  assert.equal(await ask(env, { fresh: ['day'], sums: { 'device:tv': 1 } }, { cc: 'DE' }), 204);
  assert.deepEqual(p.all('sums').map((r) => r.slice(1).join()).sort(), ['country,DE,1', 'country,LT,1', 'device,tv,1', 'feature,search,1', 'language,lt,1', 'listen,minutes,90', 'listen,people,1', 'moment,chill,1', 'silent station,M-1,1']);
  assert.deepEqual(p.all('people_days').map((r) => r.slice(1)), [[2, 1, 1]]); assert.deepEqual(p.all('people_weeks').map((r) => r.slice(1)), [[1, 1, 0]]); assert.deepEqual(p.all('listening').map((r) => r.slice(1)), [[1.5, 1]]);
  assert.ok(p.all('report').some((r) => r.join() === 'feature,search,1,1')); assert.ok(!JSON.stringify([...p.all('sums'), ...p.all('people')]).includes('1.2.3.4'));
  for (const [body, how] of [['{', {}], [{}, {}], ['x'.repeat(7000), {}], [{ fresh: ['day'] }, { origin: 'https://example.com' }], [undefined, { method: 'GET' }]]) assert.equal(await ask(env, body, how), 400);
  assert.equal(await ask(env, { fresh: ['day'] }, { ua: 'Googlebot' }), 204); assert.equal(p.all('people_days')[0][1], 2);
});
test('one address can not flood it', () => { const p = box(); let n = 0; for (let i = 0; i < 300; i++) if (p.note({ fresh: [], sums: [['feature', 'search', 1]] }, 'a', T + i)) n++; assert.equal(n, 200); assert.ok(p.note({ fresh: [], sums: [] }, 'a', T + 3700e3)); });
test('the site counts only words the helper knows', async () => {
  const { readFileSync } = await import('node:fs'), app = readFileSync(new URL('../src/scripts/app.js', import.meta.url), 'utf8'), used = /const USED = \{(.*?)\};/s.exec(app)[1];
  for (const [, a, b] of used.matchAll(/(?:'([^']+)'|(\w+)): '/g)) assert.ok(COUNTED.feature.includes(a ?? b), a ?? b);
});
