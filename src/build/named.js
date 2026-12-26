// The stations that get a page and a picture of their own, so that a shared link says which station it is: ours, those in the moments,
// and the most listened of the world list. Without the world list (it is asked for only when the site is published) the first two stay.
import own from '../data/stations.json';
import moments from '../data/moments.json';
import letters from '../data/letters.json';
import { blocked } from '../data/blocked.js';
import { mend } from '../data/genres.js';
import { nameOf, paintOf, slugs, tidied } from '../scripts/names.js';
const PAGES = 12000, PICTURES = 6000;
async function world() {
  if (!process.env.CI) return [];
  for (const h of ['de1', 'fi1', 'de1']) {
    try { const r = await fetch(`https://${h}.api.radio-browser.info/json/stations/search?hidebroken=true&is_https=true&order=clickcount&reverse=true&limit=${PAGES}`, { signal: AbortSignal.timeout(60e3), headers: { 'User-Agent': 'Eteris/1' } }); if (r.ok) return await r.json(); } catch (e) { console.warn('stations:', h, e.message); }
  }
  return [];
}
async function gather() {
  const all = own.map(({ id, name, bg, ink }) => ({ id, name, bg, ink })), painted = (id, name) => { const [bg, ink] = paintOf(id.slice(2)); return { id, name, bg, ink }; };
  const listed = new Map((await world()).filter((x) => !blocked(x)).map(mend).map((r) => ['w-' + r.stationuuid, nameOf(tidied(r))]));
  for (const list of Object.values(moments)) for (const m of list) for (const s of m.stations ?? []) if (s.name && s.id.startsWith('w-')) all.push(painted(s.id, listed.get(s.id) || s.name));
  for (const [id, name] of listed) if (name) all.push(painted(id, name));
  const took = new Map(), out = []; let pictures = 0;
  for (const s of all) {
    const slug = slugs(s).find((x) => !took.has(x) || took.get(x) === s.id); if (!slug || took.has(slug)) continue; took.set(slug, s.id);
    const pic = pictures < PICTURES && [...s.name].every((c) => letters[c]); if (pic) pictures++;
    out.push({ ...s, slug, pic });
  }
  console.log(`stations with a page: ${out.length}, with a picture: ${pictures}`); return out;
}
let job; export const named = () => (job ??= gather());
