import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { holds, settle } from '../src/scripts/old.js';
test('widths are read in both ways of writing', () => {
  assert.ok(holds('(min-width:560px) and (max-width:799px)', 600)); assert.ok(!holds('(min-width:560px) and (max-width:799px)', 800));
  assert.ok(holds('(width>=560px) and (width<=799px)', 799)); assert.ok(!holds('(width<=300px)', 301)); assert.ok(!holds('(height>=1px)', 5));
});
test('container parts are put in place or left out, others stay', () => {
  const css = 'a{b:c}@container head (width<=520px){.x{max-width:calc(100cqw - 10px)}@media all{.y{d:e}}}z{q:r}@container (width>=900px){.w{d:e}}';
  assert.equal(settle(css, (name) => (name === 'head' ? 400 : 700)), 'a{b:c}.x{max-width:calc(400px - 10px)}@media all{.y{d:e}}z{q:r}');
});
test('nothing of the kind is left in the real styles', () => {
  const css = fs.readFileSync(new URL('../src/styles/site.css', import.meta.url), 'utf8');
  for (const w of [280, 500, 700, 960, 1400]) { const out = settle(css, () => w); assert.ok(!/@container|cqw/.test(out)); assert.equal(out.split('{').length, out.split('}').length); }
});
