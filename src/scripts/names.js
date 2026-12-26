// What a station of the world list is called, its colours, and its name in an address. The page and the build both use this.
import local from '../data/stations.json';
export const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export const tidied = (r) => (r.name || '').replace(/[^\p{L}\p{M}\p{N}\p{P}\p{S} ]/gu, ' ').replace(/\s+/g, ' ');
export function nameOf(raw) {
  let name = raw.split(/\s*[|[(]|\s[-–]\s(?=.*\d)|\s\d+\s?k(?:bps|bit)?\b/i)[0].replace(/^[^\p{L}\p{N}]+|[-=~_*<>.,:;\s]+$/gu, '');
  if (name.length > 30) { const head = name.split(/\s[-–]\s|:\s|,\s/)[0]; if (head.length > 2) name = head; }
  if (name.length > 34) name = name.slice(0, 35).replace(/\s+\S*$/, '').slice(0, 34).replace(/[\s,;:&-]+$/, '');
  return name;
}
// Borrow the calm colour pairs already tuned for the Lithuanian stations.
const paints = [...new Map(local.map((s) => [s.bg, [s.bg, s.ink]])).values()];
export function paintOf(uuid) { let h = 7; for (const c of uuid) h = (h * 31 + c.charCodeAt(0)) >>> 0; return paints[h % paints.length]; }
// "Café del Mar" is cafe-del-mar. When two stations are called the same, the less listened one gets the start of its id too.
const ALSO = { ł: 'l', ı: 'i', ß: 'ss', ø: 'o', đ: 'd', æ: 'ae', œ: 'oe', '&': ' and ' }, TAKEN = new Set('app share card index 404 radio en lt es de fr it pt pl uk ru tr id ja ko zh hi'.split(' '));
export function slugs({ id, name }) {
  const s = plain(name).replace(/[łıßøđæœ&]/g, (c) => ALSO[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, ''), tail = id.replace(/^w-/, '').slice(0, 4);
  // A name in letters an address would only garble goes by its id.
  const own = s.length > 1 && s.replace(/-/g, '').length * 2 >= (name.match(/[\p{L}\p{N}]/gu) ?? []).length;
  return own ? [...(TAKEN.has(s) ? [] : [s]), `${s}-${tail}`] : [`radio-${id.replace(/^w-/, '').slice(0, 8)}`];
}
// One number for a station and its address. All of them together (pages.bin) tell the site which stations have a page, without asking for each.
export function mark(id, slug) { let h = 2166136261; for (const c of `${id} ${slug}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
