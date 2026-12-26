// The site and the small player in the same Chrome. They speak to each other directly, so nothing leaves the browser:
// both have the same favourites, and when one starts to play the other stops.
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
/** The site's end. It holds the line only while it is seen or plays, so that a forgotten tab keeps nothing awake. */
export function beside({ book, link, stations, take, rest, busy }) {
  const rt = globalThis.chrome?.runtime; if (!rt?.connect) return { say() {}, playing() {} }; // no such player here
  let port = null, at = 0, heard = false, again;
  const needed = () => !document.hidden || busy(), say = () => port?.postMessage({ hearts: book.read(), stations: stations(), link: link() });
  function join() {
    if (port || at >= IDS.length) return; try { port = rt.connect(IDS[at]); } catch { return; }
    port.onMessage.addListener((m) => { heard = true; if (m.playing) rest(); if (m.ask) say(); if (m.hearts) { const { on, off } = book.blend(m.hearts); if (on.length || off.length) take(m.stations ?? [], on, off); } });
    port.onDisconnect.addListener(() => { void rt.lastError; port = null; if (!heard) { at++; join(); } else { clearTimeout(again); again = setTimeout(() => needed() && join(), 1500); } });
    say(); if (busy()) port?.postMessage({ playing: true });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (port) say(); else join(); }); join();
  return { say, playing() { if (port) port.postMessage({ playing: true }); else join(); } };
}
