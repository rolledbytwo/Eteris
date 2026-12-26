import test from 'node:test';
import assert from 'node:assert/strict';
import { sharing } from '../src/scripts/share.js';
import { add, empty, rank } from '../src/scripts/stats.js';
import { gathered, grown, restored, together } from '../src/data/hours.js';
import worker from '../worker/songs.mjs';
import { Lists } from '../worker/lists.mjs';
const all = new Map(), make = () => { const m = new Map(); return new Lists({ storage: { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAlarm: async () => {}, deleteAll: async () => m.clear() } }); };
const env = { LISTS: { idFromName: (x) => x, get: (id) => ({ fetch: (u, o) => { if (!all.has(id)) all.set(id, make()); return all.get(id).fetch(new Request(u, o)); } }) } };
let ip = 0, down = false; globalThis.fetch = (u, o) => (down ? Promise.reject(new Error('no net')) : worker.fetch(new Request(u, { ...o, headers: { origin: 'https://rolledbytwo.github.io', 'cf-connecting-ip': 'h' + ip++ } }), env));
const wait = (t = 3) => new Promise((r) => setTimeout(r, t));
function device() {
  let m = {}; const keep = { get: (k, d) => structuredClone(m[k]) ?? d, set: (k, v) => { m[k] = structuredClone(v); } }, st = () => ({ ...empty(), ...keep.get('stats', {}) }), put = (x) => keep.set('stats', x);
  const s = sharing(keep, () => [], () => {}, { own(r) { const x = st(); if (!x.me) { x.me = r(6); put(x); } return x; }, back: (x) => put(restored(st(), x)), clear: () => put(empty()), news() {} });
  return Object.assign(s, { play(id, sec) { put(add(st(), id, sec)); }, own: () => st().all, sum: () => Math.floor(together(st(), keep.get('hours', null)).sum), top: (p) => Object.fromEntries(rank(together(st(), keep.get('hours', null)), p)),
    emptied() { m = {}; }, clear() { put(empty()); s.wipe(); }, copy: () => structuredClone(m), paste(x) { m = structuredClone(x); } });
}
const round = async (...d) => { for (let i = 0; i < 2; i++) for (const x of d) await x.sync(); };
const two = async () => { const a = device(), b = device(); a.play('m1', 100); b.play('m1', 200.7); b.play('zip', 300); await b.join(await a.open()); await round(a, b); return [a, b]; };

test('two devices show the time of both, each keeps its own', async () => {
  const [a, b] = await two(); for (const x of [a, b]) { assert.equal(x.sum(), 600); assert.deepEqual(x.top('week'), x.top()); assert.deepEqual(Object.keys(x.top()), ['m1', 'zip']); assert.ok(Math.abs(x.top().m1 - 300) < 1); }
  a.play('m1', 50); for (let i = 0; i < 9; i++) await round(a, b); assert.equal(a.sum(), 650); assert.equal(b.sum(), 650); assert.deepEqual(a.own(), { m1: 150 });
});
test('unlinked and linked again, over and over: nothing twice, nothing lost', async () => {
  const [a, b] = await two(); const key = a.key;
  for (let i = 0; i < 5; i++) { await b.leave(); assert.equal(b.sum(), 500 + 10 * i); b.play('zip', 10); b.play('zip', -5); await a.sync(); await b.join(key); await round(a, b); b.play('zip', -1); assert.equal(a.sum(), 610 + 10 * i); assert.equal(b.sum(), a.sum()); await b.leave(); assert.equal(b.sum(), 510 + 10 * i); await b.join(key); }
});
test('emptied by the browser and linked again: the old time comes back once', async () => {
  const [a, b] = await two(); const key = a.key;
  for (let i = 0; i < 4; i++) { b.emptied(); assert.equal(b.sum(), 0); b.play('rc', 60); await b.join(key); await round(a, b); assert.equal(b.sum(), 660 + 60 * i); assert.equal(a.sum(), b.sum()); }
  await b.leave(); b.emptied(); await b.join(key); await round(a, b); assert.equal(a.sum(), 840); assert.equal(b.sum(), 840);
});
test('an older copy put back, or the same copy on two devices, never doubles', async () => {
  const [a, b] = await two(); const old = b.copy(); b.play('zip', 400); await round(a, b); assert.equal(a.sum(), 1000); b.paste(old); await round(a, b); assert.equal(b.sum(), 1000); assert.equal(a.sum(), 1000);
  const c = device(); c.paste(b.copy()); await round(a, b, c); for (const x of [a, b, c]) assert.equal(x.sum(), 1000);
});
test('cleared on one is cleared on all, and stays so', async () => {
  const [a, b] = await two(); b.play('rc', 70); a.clear(); assert.equal(a.sum(), 0); await wait(20); await round(b, a); assert.equal(a.sum(), 0); assert.equal(b.sum(), 0);
  b.play('zip', 80); await round(b, a); assert.equal(a.sum(), 80);
  down = true; a.clear(); await wait(10); a.play('m1', 5); await assert.rejects(a.sync()); assert.equal(a.sum(), 5); down = false; await round(a, b); assert.equal(a.sum(), 5); assert.equal(b.sum(), 5); // cleared without a connection
  const c = device(); c.play('rc', 90); await c.join(a.key); await round(a, b, c); for (const x of [a, b, c]) assert.equal(x.sum(), 95); // who comes later loses nothing
});
test('two lists put together', async () => {
  const [a, b] = await two(), [c, d] = await two(); c.clear(); await wait(20); await round(c, d); c.play('lietus', 40); await round(c, d); await a.join(c.key); await round(a, b, c, d); await round(a, b, c, d);
  for (const x of [a, b, c, d]) assert.equal(x.sum(), 640);
});
test('nonsense is not counted, and a list stays small', () => {
  const now = Date.now(); assert.deepEqual(grown(null, { since: 'x', sum: -4, all: { m1: 'a', '<b>': 5, zip: 7.9, __proto__: 5 }, days: { x: { m1: 5 }, '2001-01-01': { m1: 5 } } }, now), { since: 0, sum: 7, all: { zip: 7 }, days: {} });
  const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['device' + i, { since: now, all: Object.fromEntries(Array.from({ length: 300 }, (_, k) => ['w-' + '0'.repeat(32) + String(1000 + k), 1000 + i])), days: {} }]));
  const g = gathered({}, many, now); assert.equal(Object.keys(g).length, 16); assert.ok(JSON.stringify(g).length < 2e5); assert.deepEqual(gathered({}, { 'no good': { all: { m1: 5 } }, abcdef: 5 }, now), {});
});
