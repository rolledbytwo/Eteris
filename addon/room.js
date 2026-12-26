// The stations of a moment, picked by hand in data/moments.json. Used by the player with the lists and by the one nobody sees.
import { called, here } from '../src/scripts/words.js';
import * as globe from '../src/scripts/world.js';
import stations from '../src/data/stations.json';
import moments from '../src/data/moments.json';
import * as keep from './keep.js';

const met = new Map(stations.map((s) => [s.id, s]));
export async function stationsOf(m) {
  const need = m.stations.map((x) => x.id).filter((id) => !met.has(id)); if (need.length) for (const s of await globe.some(need)) met.set(s.id, s);
  const favs = keep.get('favs', []), kept = (x) => favs.some((s) => s.id === x.id), ours = (x) => !x.id.startsWith('w-');
  const all = (moments.dig.includes(m) ? m.stations : [...m.stations].sort((a, b) => kept(b) - kept(a) || (here === 'LT' ? ours(b) - ours(a) : ours(a) - ours(b)))).filter((x) => met.has(x.id))
    .map((x) => ({ ...met.get(x.id), ...(x.name ? { name: x.name } : {}), ...(x.en ? { about: called(x) } : {}), ...(m.id === 'sleep' ? { bg: '#14213a', ink: '#d9cdb4' } : {}) }));
  if (!all.length) throw 0; return all;
}
/** Any station of any moment but the one for falling asleep: chosen by hand, so it is worth hearing and it answers. */
export async function surprise(not) {
  const any = Object.values(moments).flat().filter((m) => m.id !== 'sleep'), m = any[Math.floor(Math.random() * any.length)];
  const all = await stationsOf(m), left = all.filter((s) => s.id !== not); return { m, all, s: left[Math.floor(Math.random() * left.length)] ?? all[0] };
}
