// Stations of the whole world, from the free Radio Browser list (radio-browser.info).
import local from '../data/stations.json';
import { EMPTY, describe, kindOf, mend, plays, suits, talks, wants } from '../data/genres.js';
import { blocked } from '../data/blocked.js';
import off from '../data/shaky.json';
import { english, lang, t } from './words.js';
import { nameOf, paintOf, plain, tidied } from './names.js';

const HOSTS = ['de1', 'fi1'];
const GONE = new Set('DD FX SU TP YU ZR CS BU AN NT UK EU UN EZ ZZ QO XA XB'.split(' ')); // old or special codes
const namesIn = (l) => new Intl.DisplayNames(l, { type: 'region' });
let named;
export const OTHER = 'XX'; // stations nobody knows the country of
export const landName = (c) => { if (c === OTHER) return t.other; try { return named.of(c); } catch { return c; } };
export { plain };
const codes = [], knows = new Set();
// Names of countries in the language of the page, once more after it changes.
export function speaks() { named = namesIn(lang); for (const l of ['lt', 'en', lang]) { if (knows.has(l)) continue; knows.add(l); const n = namesIn(l);
  for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b), x = n.of(c); if (x && x !== c && !GONE.has(c)) codes.push([plain(x), c]); } } }
speaks();
const ALSO = { anglija: 'GB', britanija: 'GB', england: 'GB', scotland: 'GB', skotija: 'GB', uk: 'GB', jk: 'GB', olandija: 'NL', holland: 'NL', koreja: 'KR', korea: 'KR', amerika: 'US', america: 'US', usa: 'US', jav: 'US', cekija: 'CZ', czechia: 'CZ', turkey: 'TR', turkija: 'TR', emyratai: 'AE' };
for (const [n, c] of Object.entries(ALSO)) codes.push([n, c]);
const root = (w) => w.replace(/(ijoje|ijos|ijoj|ijai|ija|oje|os|oj|ai|a)$/, '');
// "Prancuzija", "prancuzijos" and "France" all mean FR, but "indie" and "folk" are not countries.
export function landOf(q) {
  const p = plain(q), r = root(p);
  return (codes.find(([n]) => n === p) ?? (r.length > 2 && r !== p ? codes.find(([n]) => n !== root(n) && root(n) === r) : null)
    ?? (p.length > 4 ? codes.find(([n]) => n.startsWith(p) && p.length / n.length > 0.6) : null))?.[1] ?? null;
}

const mine = new Set(local.flatMap((s) => s.streams));
const bare = (n) => plain(n).replace(/radijas|radio|\bfm\b|\blt\b|[^\p{L}\p{N}]/gu, '');
const homes = new Set(local.map((s) => bare(s.name)));
export function tidy(r) {
  const url = r.url_resolved || r.url;
  if (!/^https:\/\//.test(url) || mine.has(url)) return null;
  const raw = tidied(r);
  const name = nameOf(raw);
  if (!name || (r.countrycode === 'LT' && homes.has(bare(name)))) return null;
  const [bg, ink] = paintOf(r.stationuuid);
  const about = describe(r);
  // Many names carry the station's frequency, such as "Radio ZET 107.5".
  const f = +(/(?:^|[^\d.,])(8[7-9]|9\d|10[0-8])[.,](\d)(?!\d)/.exec(raw)?.slice(1).join('.') ?? 0);
  return { id: 'w-' + r.stationuuid, name, about: about ? about[0].toUpperCase() + about.slice(1) : t.radio, bare: !about, talk: talks(r), cc: r.countrycode || '', mhz: f >= 87.5 && f <= 108 ? f : 0, fm: {}, tags: [], bg, ink, streams: [url], hls: !!r.hls };
}
// Browsers refuse a server whose certificate is wrong. The list marks most of these; SHUT holds servers it missed.
const SHUT = ['157.254.194.202'];
const safe = (r) => !r.ssl_error && !SHUT.some((h) => (r.url_resolved || r.url).startsWith(`https://${h}/`));
// These answer in Germany and refuse elsewhere: the list's own checks from Finland fail every time. So they never stand in front, nor come up at random.
const SHY = /^https?:\/\/([^/:]+\.)?(rautemusik\.fm|breakz\.fm|radioho\.st|technolovers\.fm|epic-(piano|lounge|classical)\.com)[/:]/i;
// And those that missed at least two of the list's checks in the two weeks before Christmas 2026, out of the 2300 most played.
const OFF = new Set(off);
export const shy = (r) => SHY.test(r.url_resolved || r.url) || OFF.has(r.stationuuid?.slice(0, 8));
export const shaky = (s) => shy({ url: s.streams[0], stationuuid: s.id.slice(2) });
export function clean(list) {
  const seen = new Set();
  return [...list.filter((r) => !shy(r)), ...list.filter(shy)].filter(safe).map(tidy).filter((s) => { if (!s) return false; const k = plain(s.name) + s.cc; if (seen.has(k)) return false; seen.add(k); return true; });
}

const SNAP = import.meta.env.PUBLIC_PREVIEW, baked = SNAP ? JSON.parse(SNAP).pages ?? {} : null;
const pages = new Map();
async function load(path) {
  if (baked) return baked[path] ?? [];
  for (const h of HOSTS) {
    try { const r = await fetch(`https://${h}.api.radio-browser.info/json/${path}`, { signal: within(8000) }); if (r.ok) { const l = await r.json(); return path.startsWith('stations') ? Object.assign(l.filter((x) => !blocked(x)).map(mend), { asked: l.length }) : l; } } catch {}
  }
  throw new Error('offline');
}
function get(path) {
  if (!pages.has(path)) { const job = load(path); pages.set(path, job); job.catch(() => pages.delete(path)); }
  return pages.get(path);
}
// Older TVs and phones lack AbortSignal.timeout.
function within(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }
const best = (n, from = 0) => `hidebroken=true&is_https=true&order=clickcount&reverse=true&limit=${n}${from ? '&offset=' + from : ''}`;
const PAGE = 80, WIDE = 200; // a music type drops many stations, so it asks for more

export async function countries() {
  if (baked) return Object.keys(baked).map((k) => /countrycode=(..)/.exec(k)?.[1]).filter(Boolean);
  return (await get('countrycodes')).filter((c) => c.name?.length === 2 && c.stationcount > 0 && !GONE.has(c.name.toUpperCase()) && !EMPTY.has(c.name.toUpperCase()) && c.name.toUpperCase() !== 'KP').map((c) => c.name.toUpperCase());
}
// `kind` is a music type from kinds.json. One page of a country (or of the whole world when cc is empty), most listened first.
export async function browse(cc, kind, page = 0) {
  if (cc === OTHER) {
    // Those without a country, and those whose country was only a wrong guess.
    const done = await Promise.allSettled(['', 'AF', ...EMPTY].map((c) => get(`stations/search?countrycode=${c}&${best(500)}`)));
    if (done.every((d) => d.status === 'rejected')) throw new Error('offline');
    return { list: clean(done.flatMap((d) => d.value ?? []).filter((r) => !r.countrycode && (!kind || plays(r, kind.id))).sort((a, b) => b.clickcount - a.clickcount)), more: false };
  }
  const land = cc ? `countrycode=${cc}&` : '', size = kind ? WIDE : PAGE;
  const lists = await Promise.all((kind?.tags ?? ['']).map((g) => get(`stations/search?${land}${g ? `tag=${encodeURIComponent(g)}&` : ''}${best(size, page * size)}`)));
  const all = lists.length > 1 ? lists.flat().sort((a, b) => b.clickcount - a.clickcount) : lists[0];
  return { list: clean(all.filter((r) => (!cc || r.countrycode === cc) && (!kind || plays(r, kind.id)))), more: lists.some((l) => l.asked === size) };
}
// Everything of one style from data/styles.json, the surest and most listened first. Asked for by tag and by name.
export async function styled(cc, style) {
  const land = cc ? `countrycode=${cc}&` : '', w = wants(style).map(encodeURIComponent);
  const done = await Promise.allSettled([...w.map((x) => `tag=${x}&${best(WIDE)}`), ...w.slice(0, 2).map((x) => `name=${x}&${best(PAGE)}`)].map((x) => get(`stations/search?${land}${x}`)));
  if (done.every((d) => d.status === 'rejected')) throw new Error('offline');
  const all = new Map(done.flatMap((d) => d.value ?? []).filter((r) => !cc || r.countrycode === cc).map((r) => [r.stationuuid, r]));
  return clean([...all.values()].map((r) => [suits(r, style) * Math.sqrt(1 + r.clickcount), r]).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, r]) => r));
}
// Random stations for the random button. Those hardly anyone opens are left out, as many of them no longer play.
export async function deal(cc, kind) {
  if (baked || cc === OTHER) return [];
  const tag = kind?.tags?.length ? kind.tags[Math.floor(Math.random() * kind.tags.length)] : '';
  const ask = (from) => load(`stations/search?${cc ? `countrycode=${cc}&` : ''}${tag ? `tag=${encodeURIComponent(tag)}&` : ''}hidebroken=true&is_https=true&order=random&limit=150&offset=${from}`);
  let l = await ask(Math.floor(Math.random() * (cc || tag ? 200 : 5000))); if (l.length < 40) l = await ask(0);
  return clean(l.filter((r) => r.clickcount > 2 && !shy(r) && !r.hls && (!cc || r.countrycode === cc) && (!kind || plays(r, kind.id)))).sort(() => Math.random() - 0.5);
}
export async function search(q) {
  if (baked) { const land = landOf(q); return clean(Object.entries(baked).filter(([k]) => k.startsWith('stations')).flatMap(([, v]) => v)).filter((s) => s.cc === land || plain(s.name + s.about).includes(plain(q))); }
  const land = landOf(q), e = encodeURIComponent(q), tag = english(q), kind = kindOf(tag);
  const jobs = [get(`stations/search?name=${e}&${best(60)}`), land ? get(`stations/search?countrycode=${land}&${best(60)}`).then((l) => l.filter((r) => r.countrycode === land)) : get(`stations/search?tag=${encodeURIComponent(tag)}&${best(60)}`).then((l) => (kind ? l.filter((r) => plays(r, kind)) : l))];
  const done = await Promise.allSettled(land ? jobs.reverse() : jobs);
  if (done.every((d) => d.status === 'rejected')) throw new Error('offline');
  return clean(done.flatMap((d) => d.value ?? []));
}
// The same search inside one country, by name and by what is played. A small country would drown in the answers of the whole world.
export async function near(q, cc) {
  if (baked) return (await search(q)).filter((s) => s.cc === cc);
  const e = encodeURIComponent(q), tag = encodeURIComponent(english(q)), done = await Promise.allSettled([`name=${e}`, `tag=${tag}`].map((x) => get(`stations/search?${x}&countrycode=${cc}&${best(60)}`)));
  if (done.every((d) => d.status === 'rejected')) throw new Error('offline');
  return clean(done.flatMap((d) => d.value ?? []).filter((r) => r.countrycode === cc));
}
// The same station is often listed more than once. When it fails, the other addresses may work, MP3 first as everything plays it.
export async function spares(s) {
  if (baked) return [];
  const same = (r) => bare(r.name.split(/\s*[|[(]/)[0]) === bare(s.name) && r.countrycode === (s.cc ?? 'LT');
  const l = (await get(`stations/search?name=${encodeURIComponent(s.name)}&${best(60)}`)).filter((r) => same(r) && safe(r)).sort((a, b) => (b.codec === 'MP3') - (a.codec === 'MP3'));
  return [...new Set(l.flatMap((r) => [r.url_resolved, r.url]))].filter((u) => /^https:/.test(u) && !/\.(pls|m3u|asx|xspf)\b/i.test(u) && !s.streams.includes(u)).slice(0, 4);
}
export async function some(ids) { // several at once, by id, in the order asked. Those that do not answer now are left out.
  const got = new Map((await get(`stations/byuuid?uuids=${ids.map((id) => id.slice(2))}`)).filter((r) => safe(r) && r.lastcheckok !== 0).map(tidy).filter(Boolean).map((s) => [s.id, s]));
  return ids.map((id) => got.get(id)).filter(Boolean);
}
export async function one(id) { return (await get(`stations/byuuid/${encodeURIComponent(id.slice(2))}`)).map(tidy).find(Boolean); } // also for ones left out of lists, as a favourite or a link may name them
// Radio Browser asks players to report a listen; that keeps its popularity order honest.
export function count(s) { if (!baked) fetch(`https://${HOSTS[0]}.api.radio-browser.info/json/url/${s.id.slice(2)}`).catch(() => {}); }
