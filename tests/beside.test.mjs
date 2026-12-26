import test from 'node:test';
import assert from 'node:assert/strict';
import { hearts, later } from '../src/scripts/beside.js';
function side(...favs) { const m = { favs }, keep = { get: (k, d) => structuredClone(m[k]) ?? d, set: (k, v) => { m[k] = structuredClone(v); } }, b = hearts(keep, () => m.favs); return { b, favs: () => [...m.favs].sort().join(), like(id) { const on = !m.favs.includes(id); m.favs = on ? [...m.favs, id] : m.favs.filter((x) => x !== id); b.mark(id, on); }, hear(map) { const { on, off } = b.blend(map); m.favs = [...m.favs.filter((x) => !off.includes(x)), ...on]; } }; }
const meet = (a, b) => { b.hear(a.b.read()); a.hear(b.b.read()); }, wait = () => new Promise((r) => setTimeout(r, 3));
test('site and small player: the first time both lists are put together, after that the later word wins', async () => {
  const a = side('m1', 'rc'), b = side('zip'); meet(a, b); assert.equal(a.favs(), 'm1,rc,zip'); assert.equal(b.favs(), a.favs()); await wait();
  a.like('m1'); b.like('lietus'); meet(a, b); assert.equal(a.favs(), 'lietus,rc,zip'); assert.equal(b.favs(), a.favs()); await wait();
  b.like('m1'); meet(a, b); assert.equal(a.favs(), 'lietus,m1,rc,zip'); meet(a, b); assert.equal(b.favs(), a.favs());
});
test('nonsense changes nothing', () => { const a = side('m1'); a.hear({ x: 1, y: [1], constructor: 'a' }); a.hear(null); assert.equal(a.favs(), 'm1'); });
test('the station chosen last wins, and half a station never does', () => { const s = { id: 'm1', name: 'M-1', streams: [] }; assert.ok(later({ s, at: 5 }, 4)); assert.ok(!later({ s, at: 5 }, 5)); assert.ok(!later({ s, at: 0 }, undefined)); for (const x of [null, undefined, {}, { s: null, at: 9 }, { s: { id: 'x' }, at: 9 }, { s, at: 'soon' }]) assert.ok(!later(x, 1)); });
