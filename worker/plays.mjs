// How many people listened to each station, per day. Only totals are written down, never who listened.
// To look: Cloudflare, Durable Objects, this class, Data Studio, the object called "all", then SELECT * FROM top_all or top_week.
// Lives in one Durable Object with its own small database, which Cloudflare makes by itself on deploy.
// And how many different people come and what they use: SELECT * FROM people_days (or people_weeks, people_months), SELECT * FROM listening, SELECT * FROM report.
import { SPANS, when } from '../src/data/counted.js';
export const today = (now) => when(now).day;
const AGAIN = 6 * 3600e3, HOUR = 3600e3, MOST = 40, CROWD = 200; // the same station from one address counts again after 6 hours, and 40 stations an hour at most. 200 messages an hour: a school shares one address

export class Plays {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS plays (day TEXT, id TEXT, station TEXT, listeners INTEGER NOT NULL, PRIMARY KEY (day, id)) WITHOUT ROWID;
      CREATE VIEW IF NOT EXISTS top_all AS SELECT MAX(station) AS station, SUM(listeners) AS listeners FROM plays GROUP BY id ORDER BY 2 DESC;
      CREATE VIEW IF NOT EXISTS top_week AS SELECT MAX(station) AS station, SUM(listeners) AS listeners FROM plays WHERE day > date('now', '-7 days') GROUP BY id ORDER BY 2 DESC;
      CREATE TABLE IF NOT EXISTS people (span TEXT, start TEXT, people INTEGER NOT NULL, new_people INTEGER NOT NULL, PRIMARY KEY (span, start)) WITHOUT ROWID;
      ${SPANS.slice(0, 3).map((x) => `CREATE VIEW IF NOT EXISTS people_${x}s AS SELECT start AS ${x}, people, new_people, people - new_people AS came_back FROM people WHERE span = '${x}' ORDER BY start DESC`).join(';')};
      CREATE TABLE IF NOT EXISTS sums (day TEXT, what TEXT, item TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, what, item)) WITHOUT ROWID;
      CREATE VIEW IF NOT EXISTS listening AS SELECT day, ROUND(SUM(CASE item WHEN 'minutes' THEN n ELSE 0 END) / 60.0, 1) AS hours, SUM(CASE item WHEN 'people' THEN n ELSE 0 END) AS people FROM sums WHERE what = 'listen' GROUP BY day ORDER BY day DESC;
      CREATE VIEW IF NOT EXISTS report AS SELECT what, item, SUM(CASE WHEN day > date('now', '-7 days') THEN n ELSE 0 END) AS last_7_days, SUM(n) AS all_time FROM sums WHERE what <> 'listen' GROUP BY what, item ORDER BY what, 3 DESC, 4 DESC`);
    this.crowd = new Map(); this.seen = new Map(); // address and station, in memory only, so that one person can not push a station up
  }
  fresh(who, id, now) {
    const own = (this.seen.get(who) ?? []).filter(([, at]) => now - at < AGAIN);
    if (own.some(([x]) => x === id) || own.filter(([, at]) => now - at < HOUR).length >= MOST) return false;
    this.seen.delete(who); this.seen.set(who, [...own, [id, now]]);
    if (this.seen.size > 20000) this.seen.delete(this.seen.keys().next().value);
    return true;
  }
  add(id, station, who, now = Date.now()) {
    if (!this.fresh(who, id, now)) return false;
    this.sql.exec('INSERT INTO plays VALUES (?, ?, ?, 1) ON CONFLICT (day, id) DO UPDATE SET listeners = listeners + 1', today(now), id, station);
    return true;
  }
  // One message of a browser: which day, week or month it has not been counted in yet, and what to add to today's sums
  note({ fresh, sums }, who, now = Date.now()) {
    const own = this.crowd.get(who), c = own && now - own.at < HOUR ? own : { at: now, n: 0 }; if (c.n >= CROWD) return false;
    c.n++; this.crowd.delete(who); this.crowd.set(who, c); if (this.crowd.size > 20000) this.crowd.delete(this.crowd.keys().next().value);
    const is = when(now), ever = +fresh.includes('ever');
    for (const span of SPANS.slice(0, 3)) if (fresh.includes(span)) this.sql.exec('INSERT INTO people VALUES (?, ?, 1, ?) ON CONFLICT (span, start) DO UPDATE SET people = people + 1, new_people = new_people + excluded.new_people', span, is[span], ever);
    for (const [what, item, n] of sums) this.sql.exec('INSERT INTO sums VALUES (?, ?, ?, ?) ON CONFLICT (day, what, item) DO UPDATE SET n = n + excluded.n', is.day, what, item, n);
    return true;
  }
  async fetch(request) {
    const { pathname, searchParams: q } = new URL(request.url);
    if (pathname === '/state') return new Response(this.sql.exec('SELECT COUNT(*) AS n FROM plays').toArray()[0].n > 0 ? 'saving' : 'empty');
    if (pathname === '/sums') { const x = await request.json(); return Response.json(this.note(x, x.who)); }
    return Response.json(this.add(q.get('id'), q.get('name'), q.get('who')));
  }
}
