// The site and the small player in the same Chrome. They speak to each other directly, so nothing leaves the browser:
// together they are one radio. Both have the same favourites and the same station, only the one started last sounds,
// and each shows and stops what the other plays.
const IDS = ['hdhiafcejjfjhmgmjabinmcmbkmpkgbf']; // the player as loaded by hand; the one from the store comes here once it has its number
const DAY = 864e5;
/** Which hearts are on or off, and since when. The later word wins. have() must tell what is kept at this moment. */
export function hearts(keep, have) {
  const read = () => { const m = keep.get('near', {}); for (const id of have()) if (!m[id]?.[0]) m[id] = [1, Date.now()]; return m; };
  return {
    read,
    mark(id, on) { const m = read(); m[id] = [on ? 1 : 0, Date.now()]; keep.set('near', m); },
    blend(other) {
      const m = read(), now = Date.now(), has = new Set(have());
      for (const [id, x] of Object.entries(other ?? {})) { if (!Array.isArray(x) || !Number.isFinite(x[1])) continue; const at = Math.min(x[1], now), on = x[0] ? 1 : 0, was = Object.hasOwn(m, id) && m[id]; if (!was || at > was[1] || (at === was[1] && on > was[0])) m[id] = [on, at]; }
      for (const id in m) if (!m[id][0] && now - m[id][1] > 200 * DAY) delete m[id];
      keep.set('near', m); const ids = Object.keys(m); return { on: ids.filter((id) => m[id][0] && !has.has(id)).sort((a, b) => m[a][1] - m[b][1]), off: ids.filter((id) => !m[id][0] && has.has(id)) };
    },
  };
}
/** Is the station the other side is on a later choice than the one here? */
export const later = (x, at) => !!x && Number.isFinite(x.at) && x.at > (at ?? 0) && typeof x.s?.id === 'string' && typeof x.s.name === 'string' && Array.isArray(x.s.streams);
/** Does it play, or is about to? */
export const runs = (x) => x?.state === 'live' || x?.state === 'load';
/** The site's end. It holds the line only while it is seen or plays, so that a forgotten tab keeps nothing awake.
    now() is what plays here and since when; one that began by itself counts as begun long ago, so it never silences what somebody started. */
export function beside({ book, link, stations, take, tuned, tune, now, rest, level, heed }) {
  const rt = globalThis.chrome?.runtime; if (!rt?.connect) return { say() {}, soon() {}, tell() {}, rest() {} }; // no such player here
  let port = null, at = 0, heard = false, again, wait, told = '', fresh = false;
  const busy = () => runs(now()), needed = () => !document.hidden || busy(), post = (m) => port?.postMessage(m);
  const say = () => { told = JSON.stringify(now()); post({ hearts: book.read(), stations: stations(), link: link(), tuned: tuned(), now: now(), playing: now().state === 'live' }); };
  function join() {
    if (port || at >= IDS.length) return; try { port = rt.connect(IDS[at]); } catch { return; } fresh = false;
    port.onMessage.addListener((m) => {
      heard = fresh = true;
      if (m.stop) rest(); if (Number.isFinite(m.vol)) level(m.vol);
      if (m.now) { if (runs(m.now) && busy() && now().since < m.now.since) rest(); heed(runs(m.now)); } else if (m.playing) rest(); // a player from before 1.2 only says that it plays
      if (m.tuned) tune(m.tuned); if (m.ask) say();
      if (m.hearts) { const { on, off } = book.blend(m.hearts); if (on.length || off.length) take(m.stations ?? [], on, off); }
    });
    port.onDisconnect.addListener(() => { void rt.lastError; port = null; if (!fresh) heed(false); if (!heard) { at++; join(); } else { clearTimeout(again); again = setTimeout(() => needed() && join(), 1500); } });
    say();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (port) say(); else { at = 0; join(); } }); join();
  setInterval(() => { if (busy()) post({ ping: 1 }); }, 20000); // Chrome puts the player's helper to sleep after 30 silent seconds
  return {
    say, soon() { clearTimeout(wait); wait = setTimeout(say, 400); }, rest() { post({ rest: 1 }); },
    tell() { const x = now(), k = JSON.stringify(x); if (k === told) return; if (port) { told = k; post({ now: x, tuned: tuned(), playing: x.state === 'live' }); } else if (runs(x)) join(); },
  };
}
