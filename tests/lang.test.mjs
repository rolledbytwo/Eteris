import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const data = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url), 'utf8'));
const files = readdirSync(new URL('../src/lang/', import.meta.url)).map((f) => f.slice(0, 2));
const langs = Object.fromEntries(await Promise.all(files.map(async (l) => [l, await import(`../src/lang/${l}.js`)])));
const shape = (x) => (typeof x === 'function' ? `f${x.length}` : Array.isArray(x) ? x.map(shape) : typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
test('every language says everything English does', () => {
  const menu = /tongues = \{(.*)\}/.exec(readFileSync(new URL('../src/scripts/tongue.js', import.meta.url), 'utf8'))[1];
  assert.deepEqual([...menu.matchAll(/(\w\w): '/g)].map((x) => x[1]).sort(), files.sort());
  for (const [l, x] of Object.entries(langs)) for (const part of ['ui', 'get']) assert.deepEqual(shape(x[part]), shape(langs.en[part]), `${l} ${part}`);
  for (const [l, x] of Object.entries(langs)) for (const v of Object.values(x.ui).flat()) if (typeof v === 'string') assert.ok(v.trim(), l);
});
test('every moment, genre and description has its words in every language', () => {
  const m = data('moments'), all = [...Object.values(m).flat(), ...Object.values(m).flat().flatMap((x) => x.stations), ...data('styles'), ...data('styles').flatMap((x) => x.items), ...data('kinds'), ...data('stations')];
  const used = new Set(all.map((x) => x.en).filter(Boolean));
  for (const [l, { names }] of Object.entries(langs)) if (!['en', 'lt'].includes(l)) assert.deepEqual(Object.keys(names).sort(), [...used].sort(), l);
});
test('short country names are real countries, and shorter than the full name', () => {
  for (const [l, { short }] of Object.entries(langs)) { const full = new Intl.DisplayNames(l, { type: 'region' }); for (const [c, n] of Object.entries(short)) { assert.notEqual(full.of(c), c); assert.ok(n.length < full.of(c).length && n.length <= 16, `${l} ${c} ${n} / ${full.of(c)}`); } }
});
test('the apps say the same words as the site', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), pc = JSON.parse(read('pc/words.json')); assert.deepEqual(Object.keys(pc).sort(), files.sort());
  for (const [l, { ui }] of Object.entries(langs)) {
    assert.equal(pc[l].length, 10, l); assert.deepEqual(pc[l].slice(1, 5), [ui.play, ui.stop, ui.next, ui.prev], l);
    const xml = read(`android/app/src/main/res/values${l === 'en' ? '' : `-${l === 'id' ? 'in' : l}`}/values.xml`), said = (k) => new RegExp(`name="${k}">([^<]*)`).exec(xml)?.[1].replaceAll("\\'", "'").replaceAll('&amp;', '&');
    assert.deepEqual(['play', 'next', 'prev', 'car', 'load', 'small'].map(said), [ui.play, ui.next, ui.prev, ui.car, ui.load, ui.pin2], l); if (l !== 'en') assert.equal(said('pause'), ui.stop, l);
  }
});
