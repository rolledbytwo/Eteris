// What this listener plays, in seconds per station. Kept in their own browser; it goes only to their other devices, when they link them (hours.js).
export const day = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const empty = () => ({ since: 0, all: {}, days: {} });
export function add(st, id, sec, now = Date.now()) {
  if (!(sec > 0)) return st;
  st.since ||= now; st.all[id] = (st.all[id] ?? 0) + sec;
  const d = (st.days[day(now)] ??= {}); d[id] = (d[id] ?? 0) + sec;
  const first = week(now)[6]; for (const k in st.days) if (k < first) delete st.days[k];
  return st;
}
const week = (now) => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - i); return day(d); });
// Stations by time played, longest first. Under a minute is only passing through.
export function rank(st, period = 'all', now = Date.now()) {
  const sum = {};
  if (period === 'all') Object.assign(sum, st.all);
  else for (const k of week(now)) for (const id in st.days[k]) sum[id] = (sum[id] ?? 0) + st.days[k][id];
  return Object.entries(sum).filter(([, s]) => s >= 60).sort((a, b) => b[1] - a[1]);
}
// The music type played most, from the types each station belongs to.
export function taste(ranked, kinds) {
  const sum = {};
  for (const [id, s] of ranked) { const k = kinds.filter((x) => x.ids.includes(id)); for (const x of k) sum[x.id] = (sum[x.id] ?? 0) + s / k.length; }
  const top = Object.entries(sum).sort((a, b) => b[1] - a[1])[0];
  return top ? kinds.find((k) => k.id === top[0]) : null;
}
export function lasted(sec, h, m) { const min = Math.floor(sec / 60), hours = Math.floor(min / 60); return [hours && `${hours} ${h}`, (min % 60 || !hours) && `${min % 60} ${m}`].filter(Boolean).join(' '); }
