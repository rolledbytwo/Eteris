// Useful totals for the owner: how many people, for how long, with what. No number or name for anybody, and nothing says which two were the same person.
// The browser itself remembers what it was already counted for today, so one person counts once a day for each thing. A browser that asks not to be followed is not counted.
import { when } from '../data/counted.js';
export function sums(keep, songs, { live = location.hostname === 'rolledbytwo.github.io' && !navigator.webdriver && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1', now = Date.now, send = fetch, beacon = (u, b) => navigator.sendBeacon?.(u, b) } = {}) {
  const url = songs.replace(/songs$/, 'sums');
  const read = () => { const x = keep.get('sums', null), { day } = when(now()); return { day, did: x?.day === day ? x.did : [], wait: x?.wait ?? {}, first: x?.first }; };
  const put = (more) => { const x = read(); for (const k in more) x.wait[k] = (x.wait[k] ?? 0) + more[k]; keep.set('sums', x); };
  let busy = false, sent = 0;
  // Takes what is waiting out of the box; it goes back in when it did not get through.
  const take = () => {
    const x = read(), was = keep.get('here', null), is = when(now()), fresh = ['day', 'week', 'month'].filter((k) => was?.[k] !== is[k]), out = {}, left = {};
    for (const [k, n] of Object.entries(x.wait)) { const whole = Math.floor(n); if (whole > 0) out[k] = whole; if (n - whole > 0) left[k] = n - whole; }
    if (fresh.length && x.first) fresh.push('ever');
    if (!fresh.length && !Object.keys(out).length) return null;
    keep.set('sums', { ...x, wait: left, first: undefined }); keep.set('here', is);
    return { body: JSON.stringify({ fresh, sums: out }), back() { keep.set('here', was); if (x.first) keep.set('sums', { ...read(), first: true }); put(out); } };
  };
  // Never here before: noted at once, as a station may already play before the first message goes
  if (live && !keep.get('here', null) && !keep.get('stats', null) && !keep.get('sums', null)) keep.set('sums', { ...read(), first: true });
  const self = {
    did(what, item) { if (!live) return; const x = read(), k = `${what}:${item}`; if (x.did.includes(k)) return; x.did.push(k); x.wait[k] = (x.wait[k] ?? 0) + 1; keep.set('sums', x); },
    listened(sec) { if (!live || !(sec > 0)) return; put({ 'listen:minutes': sec / 60 }); self.did('hour', String(new Date(now()).getHours()).padStart(2, '0') + ':00'); },
    async flush() {
      if (!live || busy) return; const x = take(); if (!x) return; busy = true; sent = now();
      try { const r = await send(url, { method: 'POST', body: x.body }); if (!r.ok && r.status !== 400) throw r.status; } catch { x.back(); } finally { busy = false; }
    },
    leave() { if (!live || busy) return; const x = take(); if (x && !beacon(url, x.body)) x.back(); },
    look(gap = 900e3) { if (now() - sent > gap) self.flush(); },
  };
  return self;
}
