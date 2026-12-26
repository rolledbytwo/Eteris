import { ME, STATION, gathered } from '../src/data/hours.js';
// Favourites and listening time shared by the devices of one person. No names, no accounts: whoever has the long random key has the list.
// Each list is a small object of its own: station -> [is it a favourite, when that was said]. The later word wins,
// heart by heart, so two devices never write over each other. Beside them stands how long each device listened, see hours.js. A list nobody asks for in 400 days is thrown away.
const DAY = 864e5, MOST = 400;
export const KEY = /^[\w-]{22}$/, CODE = /^[2-9A-HJ-NP-Z]{6}$/;

export function merge(old, given, now = Date.now()) {
  const out = { ...old };
  for (const [id, x] of Object.entries(given ?? {}).slice(0, MOST)) {
    if (!STATION.test(id) || !Array.isArray(x) || !Number.isFinite(x[1])) continue;
    const at = Math.min(Math.max(0, x[1]), now), on = x[0] ? 1 : 0, had = Object.hasOwn(out, id) && out[id]; // a clock that runs ahead must not win for ever
    if (!had || at > had[1] || (at === had[1] && on > had[0])) out[id] = [on, at];
  }
  const all = Object.entries(out); if (all.length <= MOST) return out;
  return Object.fromEntries(all.sort(([, a], [, b]) => b[0] - a[0] || b[1] - a[1]).slice(0, MOST)); // what was taken off longest ago is forgotten first
}

export class Lists {
  constructor(state) { this.box = state.storage; }
  async alarm() { await this.box.deleteAll(); }
  async fetch(request) {
    const now = Date.now(), m = await request.json(), all = await this.box.get('all') ?? { favs: {}, who: {}, at: 0 };
    // A short code only stands for a key, and only for ten minutes.
    if ('hold' in m) { if (all.until > now) return Response.json({ taken: true }); await this.box.put('all', { key: m.hold, until: now + 600e3 }); await this.box.setAlarm(now + 660e3); return Response.json({}); }
    if (m.what) return Response.json(all.until > now ? { key: all.key } : {});
    if (all.to) return Response.json({ to: all.to });
    if (m.into) { await this.box.put('all', { favs: {}, who: {}, to: m.into, at: now }); await this.box.setAlarm(now + 400 * DAY); return Response.json({ favs: all.favs, hours: all.hours }); }
    const favs = merge(all.favs, m.favs, now), who = Object.fromEntries(Object.entries(all.who).filter(([, at]) => now - at < 60 * DAY).slice(-40));
    if (m.me) { if (m.leave) delete who[m.me]; else if (!(now - who[m.me] < DAY)) who[m.me] = now; }
    // Clearing the history clears it for all. The moment of it is told to each device, which then empties its own; what one still sends from before that is not taken.
    let hours = all.hours ?? {}, wiped = all.wiped ?? 0; if (m.wipe) { hours = {}; wiped = Math.max(now, wiped + 1); }
    if (m.hours && (m.wipe || m.wiped === undefined || m.wiped === wiped)) hours = gathered(hours, m.hours, now);
    // Written down only when something is new, once a day at least while in use.
    if (!all.at && !m.me && !Object.keys(favs).length) return Response.json({ favs, n: 0 });
    if (m.leave && !Object.keys(who).length) { await this.box.deleteAll(); await this.box.deleteAlarm(); return Response.json({ favs, n: 0 }); }
    if (now - all.at > DAY || JSON.stringify([favs, who, hours, wiped]) !== JSON.stringify([all.favs, all.who, all.hours ?? {}, all.wiped ?? 0])) { await this.box.put('all', { favs, who, hours, wiped, at: now }); await this.box.setAlarm(now + 400 * DAY); }
    return Response.json({ favs, n: Object.keys(who).length, ...(m.hours && { hours, wiped }) });
  }
}

const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const calls = new Map(); // how often one address asked in this minute, in memory only
function busy(who, most) { const now = Math.floor(Date.now() / 60e3), k = calls.get(who); if (calls.size > 5000) calls.clear(); if (k?.now === now) return ++k.n > most; calls.set(who, { now, n: 1 }); return false; }

export async function list(request, env, url) {
  const head = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' }, say = (x, status = 200) => Response.json(x, { status, headers: head });
  const from = request.headers.get('origin') ?? '', who = request.headers.get('cf-connecting-ip') ?? '', box = env?.LISTS;
  if (!box || request.method !== 'POST' || !(from === 'https://rolledbytwo.github.io' || from.startsWith('chrome-extension://'))) return say({}, 400);
  if (busy(who, 60)) return say({}, 429);
  const text = await request.text(); let m; try { m = JSON.parse(text); } catch {} if (!m || typeof m !== 'object' || text.length > 90000) return say({}, 400);
  const ask = async (name, body) => (await box.get(box.idFromName(name)).fetch('https://lists/', { method: 'POST', body: JSON.stringify(body) })).json();
  if (url.pathname === '/code') {
    if (KEY.test(m.key)) for (let i = 0; i < 4; i++) { const code = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => LETTERS[x % 32]).join(''); if (!(await ask('code:' + code, { hold: m.key })).taken) return say({ code }); }
    if (!CODE.test(m.code) || busy('code ' + who, 8)) return say({}, 404);
    const { key } = await ask('code:' + m.code, { what: true }); return key ? say({ key }) : say({}, 404);
  }
  const key = url.pathname.slice(6); if (!KEY.test(key)) return say({}, 400);
  const me = ME.test(m.me) ? m.me : undefined;
  // Two lists become one: what stood here goes over there, and whoever asks here later is sent after it.
  if (m.into !== undefined) {
    if (!KEY.test(m.into) || m.into === key) return say({}, 400);
    const there = await ask(m.into, {}); if (there.to) return say({ to: there.to }); // it has moved itself: say where, so that no two point at each other
    const got = await ask(key, { into: m.into }); return say(got.to ? got : await ask(m.into, { favs: got.favs, hours: got.hours, me }));
  }
  return say(await ask(key, { favs: m.favs, me, leave: m.leave === true, ...(m.mine && ME.test(m.mine.me) && { hours: { [m.mine.me]: m.mine }, wipe: m.mine.wipe === true, wiped: Number.isFinite(m.mine.wiped) ? m.mine.wiped : undefined }) }));
}
