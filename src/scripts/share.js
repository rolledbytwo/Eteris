import { told } from '../data/hours.js';
// The same favourites on several devices, without an account. A long random key names the list; whoever has the key has the list.
// Only station numbers travel, each with the moment its heart was last touched, so nothing is lost when two devices change at once.
// With them goes how long each device listened (hours.js).
const AT = 'https://eteris-songs.rolledbytwo.workers.dev', KEY = /^[\w-]{22}$/;
export const LINK = 'https://rolledbytwo.github.io/Eteris/#with=';
export const keyIn = (hash) => /^#?with=([\w-]{22})$/.exec(hash)?.[1];
const random = (n) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

// have() gives the favourites of this device, take(on, off) is told what others changed.
// time, where time is kept: own() gives this device's own, back(x) puts back what it had told before and lost, clear() empties it, news() says that the others' changed.
export function sharing(keep, have, take, time) {
  const saved = () => { const x = keep.get('share', null); return KEY.test(x?.key) ? x : null; };
  const ask = async (path, body) => { const r = await fetch(AT + path, { method: 'POST', body: JSON.stringify(body) }); if (!r.ok) throw r.status; return r.json(); };
  const now = (ids) => Object.fromEntries(ids.map((id) => [id, [1, Date.now()]]));
  let n = 0, at = 0, timer, line = Promise.resolve();
  function put(key, favs) {
    // Hearts touched while the answer was on its way are newer than it.
    const own = saved(), mine = own?.favs ?? {}, all = { ...favs }; for (const id in mine) if (!all[id] || mine[id][1] > all[id][1]) all[id] = mine[id];
    keep.set('share', { ...own, key, me: own?.me ?? random(6), favs: all });
    const has = new Set(have()), on = Object.keys(all).filter((id) => all[id][0] && !has.has(id)).sort((a, b) => all[a][1] - all[b][1]), off = [...has].filter((id) => all[id] && !all[id][0]);
    if (on.length || off.length) take(on, off);
  }
  // This device's own time goes there, that of the others comes back and is kept apart from it.
  function mine(s) { if (!time) return; const st = time.own(random); return { ...told(st), me: st.me, wiped: s.wiped, wipe: !!s.wipe, round: s.wipe }; }
  function hear(sent, got) {
    if (!sent || !got.hours) return; const s = saved(); if (!s || s.wipe !== sent.round) return; // cleared here meanwhile: the next round says so
    if (!sent.wipe && s.wiped !== undefined && s.wiped !== got.wiped) time.clear();
    keep.set('share', { ...s, wiped: got.wiped, wipe: undefined }); const me = time.own(random).me, { [me]: before, ...others } = got.hours;
    if (before) time.back(before); keep.set('hours', others); time.news();
  }
  async function sync() {
    for (let i = 0; i < 4; i++) {
      const s = saved(); if (!s) return 0;
      const own = mine(s), got = await ask('/list/' + s.key, { favs: s.favs, me: s.me, mine: own }); if (saved()?.key !== s.key) return n;
      if (got.to) { keep.set('share', { ...saved(), key: got.to, wiped: undefined }); continue; } // the other device put two lists together
      at = Date.now(); n = got.n; put(s.key, got.favs); hear(own, got); return n;
    }
    return n;
  }
  const inLine = (f) => { const p = line.then(f); line = p.catch(() => {}); return p; }; // one at a time
  const self = {
    get on() { return !!saved(); }, get key() { return saved()?.key; }, get link() { const s = saved(); return s && { key: s.key, me: s.me }; }, get n() { return n; },
    sync: () => inLine(sync),
    look(old = 60e3) { if (saved() && Date.now() - at > old) { at = Date.now(); self.sync().catch(() => {}); } },
    mark(id, on) { const s = saved(); if (!s) return; s.favs[id] = [on ? 1 : 0, Date.now()]; keep.set('share', s); clearTimeout(timer); timer = setTimeout(() => self.sync().catch(() => {}), 700); },
    /** The history was cleared here, so it is cleared everywhere. */
    wipe() { const s = saved(); if (!s) return; keep.set('share', { ...s, wipe: random(6) }); keep.set('hours', null); self.sync().catch(() => {}); },
    /** This device's list, made when it is first asked for. */
    async open() { if (!saved()) keep.set('share', { key: random(16), me: random(6), favs: now(have()) }); await self.sync(); return saved().key; },
    code: async () => (await ask('/code', { key: saved().key })).code,
    find: async (code) => (await ask('/code', { code })).key,
    /** What stands in another list, without joining it. */
    async peek(key) { for (let i = 0; i < 4; i++) { const r = await ask('/list/' + key, {}); if (!r.to) return Object.keys(r.favs).filter((id) => r.favs[id][0]).sort((a, b) => r.favs[a][1] - r.favs[b][1]); key = r.to; } return []; },
    join: (key) => inLine(async () => {
      const s = saved();
      if (!s) keep.set('share', { key, me: random(6), favs: now(have()) });
      else if (s.key !== key) { await sync(); const own = saved(), got = await ask('/list/' + key, { into: own.key, me: own.me }); if (got.to && got.to !== own.key) keep.set('share', { ...own, key: got.to, wiped: undefined }); }
      return sync();
    }),
    async leave() { const s = saved(); keep.set('share', null); keep.set('hours', null); time?.news(); n = 0; if (s) await ask('/list/' + s.key, { me: s.me, leave: true }).catch(() => {}); },
  };
  return self;
}
