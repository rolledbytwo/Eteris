// How long somebody listened, on several devices. Each device only ever writes down its own time, under a number of its own, and the
// times are added up when they are shown. So nothing is counted twice, however often devices are linked, unlinked or emptied:
// an emptied one starts anew under a new number, and what it had counted before stands beside it as if it were another device.
// One device: { since, sum: all seconds, all: { station: seconds }, days: { day: { station: seconds } } }
export const STATION = /^(w-[0-9a-f-]{36}|[a-z][a-z0-9-]{0,23})$/, ME = /^[\w-]{6,12}$/;
const DAY = 864e5, FAR = 3e9, top = (o, n) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n));
const total = (o) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);

/** What a device tells the others: whole seconds, the stations heard most. */
export function told(st) {
  const whole = (o, n) => top(Object.fromEntries(Object.entries(o).map(([id, s]) => [id, Math.floor(s)]).filter(([, s]) => s > 0)), n);
  return { since: st.since, sum: Math.floor(total(st.all)), all: whole(st.all, 80), days: Object.fromEntries(Object.entries(st.days).map(([k, d]) => [k, whole(d, 20)])) };
}
/** Of what one device said at different times the most counts, as its time only grows. Whatever is not a time is left out. */
export function grown(old, given, now = Date.now()) {
  const ok = (n) => Number.isFinite(n) && n > 0 && n < FAR, more = (a, b, most, n) => {
    const out = {}; for (const o of [a, b]) for (const [id, s] of Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 200)) if (STATION.test(id) && ok(s)) out[id] = Math.min(most, Math.max(Object.hasOwn(out, id) ? out[id] : 0, Math.floor(s)));
    return top(out, n);
  };
  const days = {}, first = now - 9 * DAY, said = [old?.days, given?.days].map((x) => (x && typeof x === 'object' ? x : {}));
  for (const k of [...new Set(said.flatMap((x) => Object.keys(x).slice(0, 12)))]) { const at = /^\d{4}-\d\d-\d\d$/.test(k) ? Date.parse(k) : NaN; if (at > first && at < now + 2 * DAY) days[k] = more(said[0][k], said[1][k], 90000, 20); }
  const all = more(old?.all, given?.all, FAR, 80), sinces = [old?.since, given?.since].filter((x) => Number.isFinite(x) && x > 0 && x <= now + DAY);
  return { since: sinces.length ? Math.min(...sinces) : 0, sum: Math.max(total(all), ...[old?.sum, given?.sum].filter(ok)), all, days };
}
/** Many devices of one list. The ones that heard least give way when there are too many. */
export function gathered(old, given, now, most = 16) {
  const out = { ...old }; for (const [me, x] of Object.entries(given ?? {}).slice(0, 64)) if (ME.test(me) && x && typeof x === 'object') { const g = grown(Object.hasOwn(out, me) ? out[me] : null, x, now); if (g.sum) out[me] = g; }
  const all = Object.entries(out); return all.length <= most ? out : Object.fromEntries(all.sort(([, a], [, b]) => b.sum - a.sum).slice(0, most));
}
/** This device's own time together with that of the others, for showing only. */
export function together(st, others) {
  const all = { ...st.all }, days = Object.fromEntries(Object.entries(st.days).map(([k, d]) => [k, { ...d }])); let sum = total(st.all), since = st.since;
  for (const x of Object.values(others ?? {})) {
    sum += x.sum; if (x.since && (!since || x.since < since)) since = x.since;
    for (const id in x.all) all[id] = (all[id] ?? 0) + x.all[id];
    for (const k in x.days) { const d = (days[k] ??= {}); for (const id in x.days[k]) d[id] = (d[id] ?? 0) + x.days[k][id]; }
  }
  return { since, sum, all, days };
}
/** What this device had told before and has since lost, as from an older copy of itself, is put back. */
export function restored(st, x) {
  const back = (o, d) => { for (const id in d) if (d[id] > Math.ceil(o[id] ?? 0)) o[id] = d[id]; };
  back(st.all, x.all); for (const k in x.days) back((st.days[k] ??= {}), x.days[k]); if (x.since && (!st.since || x.since < st.since)) st.since = x.since; return st;
}
