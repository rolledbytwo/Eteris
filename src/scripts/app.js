import './bring.js'; // first, so everything below finds what it brings
import * as handset from './phone.js';
import { rect } from './rect.js';
import { park } from './park.js';
import { toprow } from './toprow.js';
import { byKeys, isTv, keyOf, point, walk } from './remote.js';
import stations from '../data/stations.json';
import kinds from '../data/kinds.json';
import { parseSong, readIcy, watcher } from '../data/icy.js';
import * as sound from './sound.js';
import * as cast from './cast.js';
import { onNow } from '../data/shows.js';
import * as moving from './show.js';
import * as sheet from './sheet.js';
import * as globe from './world.js';
import { called, decimal, here, lang, phrase, short, swap, t, tongues } from './words.js';
import { blockedKept } from '../data/blocked.js';
import moments from '../data/moments.json';
import families from '../data/styles.json';
import * as alive from './alive.js';
import { band, weave } from './weave.js';
import * as stats from './stats.js';
import { restored, together } from '../data/hours.js';
import { played, visit } from './count.js';
import { sums } from './sums.js';
import { shell } from './version.js';
import apps from '../data/apps.json';
import { logo } from './seen.js';
import { arrows, stretch } from './face.js';
import { keyIn, sharing } from './share.js';
import { linking } from './link.js';
import { beside, later, hearts, runs } from './beside.js';
import { mark as numbered, slugs } from './names.js';
import { roll, rollRow } from './roll.js';

const tv = isTv(); document.documentElement.classList.toggle('tv', tv); if (tv) { sound.onTv(); point(); }
const SONGS = import.meta.env.PUBLIC_SONGS_URL || 'https://eteris-songs.rolledbytwo.workers.dev/songs', SNAP = import.meta.env.PUBLIC_PREVIEW;
const $ = (id) => document.getElementById(id);
if (tv) {
  // The language and the settings stand in the page twice, for wide and for narrow screens. A TV does not change its width.
  for (const el of document.querySelectorAll('header .lang, header .gear')) if (getComputedStyle(el).display === 'none') el.remove();
  $('q').type = 'text'; park(['act', 'me', 'moments', 'inside', 'families', 'styles', 'near', 'more', 'world', 'top', 'heard'].map($).concat(...document.querySelectorAll('#top [data-period]')));
}
const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text ?? '' }, props);
const keep = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('eteris.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('eteris.' + k, JSON.stringify(v)); } catch {} },
};
const totals = sums(keep, SONGS); // for the owner, nobody's name in them
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const { plain } = globe;
const mhz = decimal;
const SHOPS = { Spotify: 'https://open.spotify.com/search/', YouTube: 'https://www.youtube.com/results?search_query=', 'YouTube Music': 'https://music.youtube.com/search?q=', 'Apple Music': 'https://music.apple.com/search?term=', Deezer: 'https://www.deezer.com/search/', SoundCloud: 'https://soundcloud.com/search?q=' };
const CITIES = { vilnius: 'Vilnius', kaunas: 'Kaunas', klaipeda: 'Klaipėda' };

/* Every station known so far: ours, plus any from abroad once shown or remembered */
const byId = new Map(stations.map((s) => [s.id, s]));
for (const s of keep.get('abroad', [])) if (s.cc !== undefined && !blockedKept(s)) byId.set(s.id, s);
const learn = (list) => list.map((s) => { const had = byId.get(s.id); if (had && had !== s && s.cc !== undefined) Object.assign(had, s); if (!had) byId.set(s.id, s); return byId.get(s.id); });
const favs = new Set(keep.get('favs', []).filter((id) => byId.has(id)));

let st = { ...stats.empty(), ...keep.get('stats', {}) };
const both = () => together(st, keep.get('hours', null)); // with the time from the listener's other devices
let home = here, land = here; // country codes; land is '' for the whole world
let kind = 'do', cur = null, want = false, state = 'off', songs = {}, lines = [];
const shows = {}, showOf = (id) => (shows[id]?.until > Date.now() ? shows[id] : undefined); let showsAt = 0;
let list = [], far = [], ranks = [], queue = [], hasty = false, seeking = false, page = 0, ticket = 0, farTicket = 0, timer;
const cityOf = (s) => Object.keys(CITIES).find((c) => s.fm[c]); // our stations have a frequency per city: the largest city with one speaks for them
const freq = (s) => (s.cc === undefined ? s.fm[cityOf(s)] : s.mhz) || 0, landOf = (s) => s.cc ?? 'LT';
const about = (s) => (s.of ? called(s.of) : s.bare ? t.radio : lang !== 'lt' && s.en ? phrase(s.en) : s.about);
const where = (s) => globe.landName(landOf(s)) || t.world;
const side = (s) => ((landOf(s) || globe.OTHER) !== land ? where(s) : freq(s) ? mhz(freq(s)) : '');

/* Words. The language changes while the radio plays on, so every place that says something is kept in `says` and says it again. */
const says = [], words = (f) => { says.push(f); f(); };
async function speakIn(to) {
  if (to !== lang) try { if (!(await swap(to))) return; keep.set('lang', to); } catch { say(t.off); }
  for (const b of document.querySelectorAll('[data-tongue]')) b.value = lang;
  if (lang !== to) return;
  globe.speaks(); for (const f of says) f(); speak(); link.words(); places();
  drawMoments(); drawFamilies(); $('styles').dataset.of = ''; showMoment();
  if ($('note').textContent || !$('near').hidden || !$('world').hidden) view();
  for (const h of document.querySelectorAll('main .heart')) h.setAttribute('aria-label', `${t.fav}: ${byId.get(h.previousElementSibling.dataset.id)?.name}`);
  if ($('cast').title) casting(device); allowed(); napSaid(); unsure(); past(); profile(); roads(); looks(); fill(); paint(); const s = byId.get(cur); if (s) address(s);
}
function speak() {
  document.title = t.title;
  $('tuner').setAttribute('aria-label', t.tuned); $('kinds').setAttribute('aria-label', t.kinds);
  const put = (id, text) => { $(id).textContent = text; }, say = (id, text) => $(id).setAttribute('aria-label', text);
  $('q').placeholder = t.search; say('q', t.search); say('place', t.place); say('prev', t.prev); say('next', t.next); say('fav', t.fav); say('scale', t.scale); say('play', t.play);
  put('skip-b', t.skip1); put('skip-s', t.skip2); put('vol-l', t.volume); put('more', t.more); put('world-h', t.abroad); put('heard-h', t.heard);
  $('who').placeholder = t.name; say('who', t.name); put('favs-h', t.favs); put('favs-none', t.noFavs); put('top-h', t.top); put('local', t.local); put('wipe', t.wipe);
  for (const b of document.querySelectorAll('[data-period]')) b.textContent = b.dataset.period === 'week' ? t.week : t.ever;
  const names = { do: t.tab, all: t.all, mine: t.mine, styles: t.genres, ...Object.fromEntries(kinds.map((k) => [k.id, called(k)])) };
  for (const b of document.querySelectorAll('[data-kind]')) b.textContent = names[b.dataset.kind];
  head?.words(); snug(); document.fonts?.ready.then(snug);
}
addEventListener('resize', snug);
// On computers all the tabs show at once. In languages with long words they get narrower letters, so that they stay on one line.
function snug() { const n = $('kinds'); n.classList.remove('snug'); n.style.fontStretch = ''; if (innerWidth < 900 || n.offsetHeight <= 60) return; n.classList.add('snug'); for (const w of [84, 78, 72, 66, 60, 56]) { n.style.fontStretch = w + '%'; if (n.offsetHeight <= 60) return; } }

/* Rows */
function row(s) {
  const li = make('li'), a = make('a', '', { href: '#' + s.id });
  a.dataset.id = s.id; a.append(make('b', s.name), make('span'), make('i'));
  a.onclick = (e) => { e.preventDefault(); choose(s.id); };
  const h = make('button', '', { className: 'heart', onclick: () => like(s.id) });
  h.append($('fav').firstElementChild.cloneNode(true)); h.setAttribute('aria-label', `${t.fav}: ${s.name}`);
  li.append(a, h); return li;
}
// A row says what kind of station it is. The song is on the poster, and here only when nothing else is known or when it is what was searched for.
function tellSong(s) {
  const g = songs[s.id]; if (!g || s.bare) return g;
  const text = plain(g.artist + ' ' + g.title), name = plain(s.name);
  return plain($('q').value).split(/\s+/).some((w) => w.length > 2 && text.includes(w) && !name.includes(w)) ? g : null;
}
function fill() {
  for (const h of document.querySelectorAll('main .heart, #park .heart')) h.setAttribute('aria-pressed', favs.has(h.previousElementSibling.dataset.id));
  for (const a of document.querySelectorAll('main a[data-id], #park a[data-id]')) {
    const s = byId.get(a.dataset.id), g = tellSong(s), [, sub, end] = a.children;
    sub.textContent = g ? `${g.artist}, ${g.title}` : about(s); sub.classList.toggle('song', !!g);
    end.textContent = a.dataset.time ?? side(s);
    if (s.id === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
}
// Stations known to be silent now go last, but only when a list is drawn anew: what is on screen never moves, and nobody is told.
// A search and the listener's own favourites keep their order.
let drawn = new Set();
function order(items) {
  if (kind === 'mine' || query()) return items;
  const old = items.filter((s) => drawn.has(s.id)), some = items.filter((s) => !drawn.has(s.id)); for (const s of some) drawn.add(s.id);
  return [...old, ...some.filter((s) => !alive.mute(s.id)), ...some.filter((s) => alive.mute(s.id))];
}
function show(items) { list = learn(order(items)); $('list').replaceChildren(...list.map(row)); fill(); roads(); stops(); }
function showFar(items) { far = learn(order(items)); $('far').replaceChildren(...far.map(row)); fill(); }
// What was on screen when a station was chosen stays the run for previous and next.
function choose(id) { spare = 0; lucky = false; queue = visible(); want = true; pick(id, true); }

/* Moments: what somebody is doing, or where they would rather be. One tap plays, and the menu stays where it is:
   the row only shows what is on. A second tap opens its stations on a page of their own, with one bar that leads back.
   The stations are picked by hand in data/moments.json. Favourites among them come first.
   The hidden gems are for finding something new: each tap plays one at random, never the same twice in a row, and the list begins with it. */
let moment = null, pack = [], opened = false; // the one chosen, its stations, whether they are on show
// All of them are asked for ahead in two goes, so that a tap answers at once.
const pools = {}, pool = (box) => (pools[box] ??= globe.some([...new Set(moments[box].flatMap((m) => m.stations.map((x) => x.id)))].filter((id) => id.startsWith('w-'))).catch((e) => { delete pools[box]; throw e; }));
const boxOf = (m) => Object.keys(moments).find((k) => moments[k].includes(m)), gems = (m) => boxOf(m) === 'dig';
const spun = (l, n) => [...l.slice(n % l.length), ...l.slice(0, n % l.length)];
async function stationsOf(m) {
  const own = (x) => !x.id.startsWith('w-'), known = new Map(m.stations.map((x) => [x.id, x])); // Lithuanian ones first only in Lithuania
  const ids = (gems(m) ? spun(m.stations, Math.max(0, m.stations.findIndex((x) => x.id === keep.get('lastIn', {})[m.id]))) : [...m.stations].sort((a, b) => favs.has(b.id) - favs.has(a.id) || (home === 'LT' ? own(b) - own(a) : own(a) - own(b)))).map((x) => x.id);
  const got = learn((await pool(boxOf(m))).filter((s) => known.has(s.id)).map((s) => { const x = known.get(s.id); return { ...s, name: x.name, ...(x.en ? { of: { en: x.en, lt: x.lt }, bare: false } : {}), ...(m.id === 'sleep' ? { bg: '#14213a', ink: '#d9cdb4' } : {}) }; })); // no bright poster in a dark bedroom
  const has = new Map([...stations, ...got].map((s) => [s.id, s]));
  return ids.map((id) => has.get(id)).filter(Boolean);
}
function drawMoments() {
  $('do-h').textContent = t.moments; $('go-h').textContent = t.go;
  for (const [box, all] of [['doing', moments.do], ['digging', moments.dig], ['going', moments.go]]) $(box).replaceChildren(...all.map((m) => {
    const b = make('button', '', { onclick: () => enter(m) }), cloth = document.createElement('canvas'), i = make('i');
    band(cloth, m.id + 'x', 'transparent', '#000', 144); i.style.setProperty('--cloth', `url(${cloth.toDataURL()})`);
    b.dataset.moment = m.id; b.append(make('b', called(m)), i, make('span')); const li = make('li'); li.append(b); return li;
  }));
}
const inPack = (id) => kind === 'do' && !query() && pack.some((s) => s.id === id);
async function enter(m, quiet) {
  if (!quiet && m === moment && inPack(cur) && want) { unfold(true); return; }
  const me = ++ticket;
  try {
    let got = await stationsOf(m); if (me !== ticket) return;
    if (gems(m) && !quiet && got.length > 1) { const rest = got.slice(got[0].id === keep.get('lastIn', {})[m.id] ? 1 : 0), good = rest.filter((s) => !alive.mute(s.id)), l = good.length ? good : rest; got = spun(got, got.indexOf(l[Math.floor(Math.random() * l.length)])); }
    if (quiet && moment === m && !got.some((s) => s.id === cur) && !opened) { pack = []; stops(); showMoment(); paint(); return; }
    moment = m; pack = got; keep.set('moment', m.id); $('note').textContent = '';
    if (!quiet && got.length) {
      const last = got.find((s) => s.id === keep.get('lastIn', {})[m.id]); spare = 4; lucky = false; queue = pack; want = true;
      const first = got.find((s) => !alive.mute(s.id)) ?? got[0];
      pick((!gems(m) && last && !alive.mute(last.id) && favs.has(last.id) >= favs.has(first.id) ? last : first).id, true); // where it was left, unless only another one is a favourite
    }
    if (opened) { show(pack); loadSongs(); } stops(); showMoment(); paint();
  } catch { if (me === ticket) retry($('note'), () => enter(m, quiet)); }
}
let menuAt = 0;
function unfold(yes) {
  const box = document.querySelector('main'); if (yes) menuAt = box.scrollTop;
  opened = yes; drawn = new Set(); show(yes ? pack : []); if (yes) loadSongs(); showMoment(); box.scrollTop = yes ? 0 : menuAt;
  (yes ? $('back') : document.querySelector(`[data-moment="${moment.id}"]`)).focus({ preventScroll: true });
}
$('back').onclick = () => (kind === 'styles' ? openFamily(null) : unfold(false));
function showMoment() {
  const on = kind === 'do' && !query(), page = on && opened && moment, live = on && moment && inPack(cur) ? moment.id : '';
  $('moments').hidden = !on || page; $('inside').hidden = !page;
  for (const b of document.querySelectorAll('[data-moment]')) { const it = b.dataset.moment === live; b.setAttribute('aria-current', it); b.lastElementChild.textContent = it ? byId.get(cur).name : ''; }
  $('list').classList.toggle('gems', page && gems(moment));
  showStyles(); if (!page) return;
  $('back').lastElementChild.textContent = called(moment);
  const act = { sleep: [t.nap1, () => { setNap(60); }], drive: [t.car, () => drive(true)] }[moment.id];
  $('act').hidden = !act; if (act) { $('act').textContent = act[0]; $('act').onclick = act[1]; }
}

/* Genres in depth: twelve families, each opening its stations at once with all its finer styles as buttons above them.
   Those of the chosen country come first, then the world. From data/styles.json. */
let family = null, style = null, all = []; // `all` is everything found, shown a part at a time
const STEP = 80;
const inStyles = () => kind === 'styles' && !query();
function drawFamilies() {
  $('families').replaceChildren(...families.map((f) => {
    const b = make('button', '', { onclick: () => openFamily(f) }), cloth = document.createElement('canvas'), i = make('i');
    band(cloth, f.id + 'g', 'transparent', '#000', 144); i.style.setProperty('--cloth', `url(${cloth.toDataURL()})`);
    b.dataset.family = f.id; b.append(make('b', called(f)), i, make('span', f.items.slice(0, 7).map(called).join(', '))); const li = make('li'); li.append(b); return li;
  }));
}
function openFamily(f) {
  const box = document.querySelector('main'); if (f) menuAt = box.scrollTop;
  const was = family; family = f; style = f && (f.tags ? f : f.items[0]);
  view(); box.scrollTop = f ? 0 : menuAt;
  (f ? $('back') : document.querySelector(`[data-family="${was.id}"]`)).focus({ preventScroll: true });
}
function showStyles() {
  const on = inStyles(), page = on && family;
  $('families').hidden = !on || !!page; $('styles').hidden = !page; if (!page) { $('near').hidden = true; return; }
  $('inside').hidden = false; $('act').hidden = true; $('back').lastElementChild.textContent = called(family);
  const items = family.tags ? [family, ...family.items] : family.items;
  if ($('styles').dataset.of !== family.id) {
    $('styles').dataset.of = family.id;
    $('styles').replaceChildren(...items.map((x) => make('button', x === family ? t.every : called(x), { onclick: () => { style = x; view(); } })));
  }
  [...$('styles').children].forEach((b, i) => b.setAttribute('aria-pressed', items[i] === style));
}
// Genres look over the whole world, like the moments do: a style is a mood, and a small country often has hardly anything of it.
async function fillStyle(me) {
  $('note').textContent = t.busy; all = []; $('near').hidden = $('world').hidden = true; show([]);
  try {
    all = await globe.styled('', style); if (me !== ticket) return;
    show(all.slice(0, STEP)); $('more').hidden = all.length <= STEP; $('note').textContent = all.length ? '' : t.empty; loadSongs();
  } catch { if (me === ticket) { all = land === 'LT' ? (style.own ?? []).map((id) => byId.get(id)) : []; show(all); retry($('note'), () => fillStyle(me)); } }
}
const visible = () => (kind === 'do' && !opened && !query() ? pack : [...new Set([...list, ...($('world').hidden ? [] : far), ...($('top').hidden ? [] : ranks)])]);

const ours = stations.map((s) => {
  const k = kinds.filter((x) => x.ids.includes(s.id));
  return { s, words: plain([s.name, s.name.replace(/[\s-]/g, ''), s.about, s.en, ...s.tags, ...k.flatMap((x) => [x.name, x.en]), 'lietuva lithuania'].join(' ')) };
});
function searchHome(q, exact) {
  const words = plain(q).replace(/(\d)\.(\d)/g, '$1,$2').split(/\s+/);
  const text = ({ s, words: w }) => `${w} ${Object.entries(s.fm).map(([c, f]) => `${c} ${f.toFixed(1).replace('.', ',')}`).join(' ')} ${songs[s.id] ? plain(songs[s.id].artist + ' ' + songs[s.id].title) : ''}`;
  // Lithuanian endings change ("roko", "rokas"), so a miss retries the stem.
  for (let cut = 0; cut < (exact ? 1 : 3); cut++) {
    const has = (r, w) => (cut && w.length - cut > 2 ? (' ' + text(r)).includes(' ' + w.slice(0, w.length - cut)) : text(r).includes(w));
    const hit = ours.filter((r) => words.every((w) => has(r, w)));
    if (hit.length) return hit.map((r) => r.s);
  }
  return [];
}

/* What the list shows: a search, remembered stations, a music type, or a whole place */
const query = () => $('q').value.trim();
let head = null; // the top row on a TV
async function view() {
  head?.label(); slim(); const q = query(), me = ++ticket; drawn = new Set(); clearTimeout(timer); farTicket++; hasty = seeking = false; far = [];
  for (const b of document.querySelectorAll('[data-kind]')) {
    const id = b.dataset.kind;
    b.setAttribute('aria-pressed', id === (q ? 'all' : kind)); // a search looks through all of them
  }
  const own = !q && kind === 'mine';
  showMoment();
  for (const id of ['me', 'top']) $(id).hidden = !own; $('heard').hidden = !own || !log.length;
  $('more').hidden = true; $('note').textContent = ''; $('world').hidden = true; page = 0;
  if (q) {
    // Lithuanian stations are our own list, so there they answer at once. Elsewhere they join the rest, sorted below.
    show((land || home) === 'LT' || q.length < 3 ? searchHome(q) : []); seek(q); return;
  }
  if (kind === 'mine') { show([...favs].map((id) => byId.get(id))); profile(); loadSongs(); return; }
  if (kind === 'do') { show(opened ? pack : []); if (moment) enter(moment, true); return; }
  if (kind === 'styles') { show([]); if (family) await fillStyle(me); return; }
  const k = kinds.find((x) => x.id === kind);
  if (land === 'LT') {
    show(k ? k.ids.map((id) => byId.get(id)) : stations); if (k) return;
    // Our own first, then the rest of the country from the world's list.
    try { for (let n = 0, more = true; more && n < 5; n++) {
      const got = await globe.browse('LT', null, n); if (me !== ticket) return; more = got.more;
      const old = new Set(list.map((s) => s.id)), add = got.list.filter((s) => !old.has(s.id) && !/лента/i.test(s.name)); if (add.length) show([...list, ...add]);
    } loadSongs(); } catch {}
    return;
  }
  show([]); await turn(me, k);
}
async function turn(me, k) {
  $('note').textContent = t.busy; $('more').hidden = true;
  try {
    const got = await globe.browse(land, k, page); if (me !== ticket) return;
    const old = new Set(list.map((s) => s.id));
    show([...list, ...got.list.filter((s) => !old.has(s.id))]);
    if (!list.length && kind === 'all' && land && !keep.get('land')) { setPlace('world', true); return; } // nothing known here: open the world instead
    $('note').textContent = list.length ? '' : t.empty; $('more').hidden = !got.more; loadSongs();
  } catch { if (me === ticket) { retry($('note'), () => turn(me, k)); } }
}
$('more').onclick = () => { page++; if (inStyles()) { show(all.slice(0, STEP * (page + 1))); $('more').hidden = all.length <= list.length; loadSongs(); return; } turn(ticket, kinds.find((x) => x.id === kind)); };
function retry(box, again) { box.textContent = t.off + ' '; box.append(make('button', t.again, { onclick: again })); }
// Best answers first: the exact name, then the listener's own country, then everywhere.
function bestFirst(got, q) {
  const own = land || home; if (own === 'LT') return got;
  const rank = (s) => (plain(s.name) === plain(q) ? 0 : landOf(s) === own ? 1 : 2);
  return [...got, ...searchHome(q, true)].map((s, i) => [rank(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}
function seek(q) {
  const me = farTicket;
  if (q.length < 3 && /^[\p{Script=Latin}\d\s]*$/u.test(q) && !globe.landOf(q)) { $('note').textContent = list.length ? '' : t.none; return; }
  $('world').hidden = false; showFar([]); $('far-note').textContent = t.busy; seeking = true;
  // With a country picked its own answers stand first, under its name, and it is said when there are none.
  const own = land && land !== globe.OTHER && !globe.landOf(q) ? land : '', home1 = list;
  if (own) { $('near').textContent = globe.landName(own); $('near').hidden = false; }
  const go = async () => {
    try {
      const [close, wide] = await Promise.all([own ? globe.near(q, own).catch(() => []) : [], globe.search(q)]); if (me !== farTicket) return;
      if (own) { show([...new Map([...home1, ...close, ...wide.filter((s) => landOf(s) === own)].map((s) => [s.id, s])).values()]); $('note').textContent = list.length ? '' : t.empty; }
      const in1 = new Set(list.map((s) => s.id)), got = bestFirst(wide, q).filter((s) => !in1.has(s.id));
      seeking = false; showFar(got); const top1 = (own && list[0]) || got[0] || list[0]; if (hasty && top1) choose(top1.id); hasty = false; $('far-note').textContent = got.length || list.length ? '' : t.none; $('world').hidden = !got.length && !!(list.length || own); if (own && !got.length && !list.length) $('note').textContent = t.none; loadSongs();
    } catch { if (me === farTicket) { seeking = hasty = false; if (!list.length) showFar(searchHome(q)); retry($('far-note'), go); } }
  };
  timer = setTimeout(go, 300);
}
$('q').oninput = () => { if (tv && /^tvtest$/i.test(query())) { $('q').value = ''; $('q').blur(); import('./probe.js').then((x) => x.open()); } view(); };
$('q').onkeydown = (e) => {
  if (e.key !== 'Enter' && e.key !== 'Escape') return;
  const first = visible()[0]; $('q').blur();
  if (e.key === 'Enter') { if (first) choose(first.id); else hasty = seeking; }
  if (e.key === 'Escape' || (first && first.cc === undefined)) { $('q').value = ''; view(); reveal(); }
};
for (const b of document.querySelectorAll('[data-kind]')) b.onclick = () => {
  $('q').value = '';
  opened = false; family = null; kind = b.dataset.kind; view();
  document.querySelector('main').scrollTop = 0;
  b.parentElement.scrollTo({ left: b.offsetLeft - 80, behavior: 'smooth' });
};

/* Place */
// Opens on the country the listener is in. Only a choice of their own is remembered.
function setPlace(v, auto) {
  const was = land; land = v === 'world' ? '' : v; if (land) home = v;
  if (!auto) { keep.set('land', v === here ? null : v); if (land) keep.set('homeland', v === here ? null : v); }
  if (![...$('place').options].some((o) => o.value === v)) $('place').append(make('option', globe.landName(v), { value: v }));
  slim();
  if (was !== land || kind !== 'mine') { stops(); view(); }
  if (cur) paint();
  settle(auto);
}
// The most listened stations of the country are the run for previous, next and random while no list is open,
// and a first visit from abroad begins on the first steady one that plays music.
let base = stations;
async function settle(auto) {
  const of = land; if (of === 'LT') { base = stations; return; }
  const l = await globe.browse(of).then((x) => learn(x.list), () => []); if (of !== land) return;
  if (!l.length && of && auto && !keep.get('land')) { setPlace('world', true); return; } // nothing known here: open the world instead
  if (l.length) base = l;
  if (newcomer) { newcomer = false; if (!cur) { spare = 4; queue = base; pick(l.length ? (l.find((s) => music(s) && !globe.shaky(s)) ?? l[0]).id : 'm1'); greet(); return; } }
  if (cur) { stops(); paint(); }
}
$('place').onchange = () => { $('q').value = ''; if (kind === 'mine' || kind === 'do' || kind === 'styles') { kind = 'all'; family = null; } setPlace($('place').value); };
let lands = [];
function places(codes = lands) {
  lands = codes;
  const now = land || 'world', all = [...new Set(['LT', here, now === 'world' ? '' : now, ...codes])].filter((c) => c && c !== globe.OTHER);
  all.sort((a, b) => globe.landName(a).localeCompare(globe.landName(b), lang));
  $('place').replaceChildren(make('option', t.world, { value: 'world' }), ...all.map((c) => make('option', globe.landName(c), { value: c })), make('option', t.other, { value: globe.OTHER }));
  if (now) $('place').value = now; slim();
}
// Closed it says the name in short, open it lists the full ones.
function slim() {
  // Moments and genres look over the whole world whatever country is picked, and the button says so.
  const wide = !query() && (kind === 'do' || kind === 'styles'); $('place').value = wide ? 'world' : land || 'world';
  const v = $('place').value, box = document.querySelector('.find .land'), name = short[v] ?? $('place').selectedOptions[0]?.textContent ?? '';
  box.firstElementChild.textContent = name; box.classList.toggle('thin', name.length > 12); box.classList.toggle('rest', wide);
}

/* The poster */
const reveal = () => document.querySelector(`main a[data-id="${CSS.escape(cur)}"]`)?.parentElement.scrollIntoView({ block: 'nearest' });
// The address says which station plays and in which language, so that copying it is enough. Popular stations have a page of their own
// (src/build/named.js) that a chat reads the name and the picture from; the rest stand after the #, which chats never see.
const HOME = import.meta.env.BASE_URL.replace(/\/?$/, '/'), BOT = /bot|crawl|spider|slurp|inspection|lighthouse/i.test(navigator.userAgent), OURS = new Set(stations.map((s) => s.id));
let paged, asking; // which stations have a page: one small list, asked for once
const pages = () => (asking ??= fetch(HOME + 'pages.bin').then((r) => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0)), () => new ArrayBuffer(0)).then((b) => { paged = new Set(new Uint32Array(b)); }));
/** '' while it is not known yet whether it has a page. */
function pathOf(s) {
  const slug = slugs(s).find((x, n) => (OURS.has(s.id) && !n) || paged?.has(numbered(s.id, x))); if (!slug && !paged && !SNAP) return '';
  return slug ? `${HOME}${slug}/${lang === 'en' ? '' : '?' + lang}` : `${HOME}${lang === 'en' ? '' : lang + '/'}#${s.id}`;
}
function address(s) {
  const plain = tv || around.app || BOT;
  if (plain) { history.replaceState(null, '', HOME + (extra.has('tv') ? '?tv' : '') + '#' + s.id); return; }
  const to = pathOf(s); if (!to) { if (!SNAP) pages().then(() => { const now = byId.get(cur); if (now) address(now); }); return; }
  history.replaceState(null, '', to); document.querySelector('link[rel=canonical]')?.setAttribute('href', 'https://rolledbytwo.github.io' + to);
}
function pick(id, tap) {
  const s = byId.get(id), same = id === cur; if (!s) return;
  if (!same) { if (id !== keep.get('last')) { keep.set('lastAt', cur || tap ? Date.now() : 0); twin.soon(); } cur = id; keep.set('last', id); address(s); }
  if (want && (!same || state === 'off' || state === 'dead')) began = Date.now(), sound.play(s, tap || car ? 0 : 250);
  else if (state === 'dead') state = 'off';
  if (!same && s.cc !== undefined) { remember(); if (want) globe.count(s); }
  stops(); if (inPack(id)) keep.set('lastIn', { ...keep.get('lastIn', {}), [moment.id]: id });
  paint(); fill(); marks(); showMoment(); if (!same && document.activeElement !== $('scale')) say(s.name);
  if (!tap || !same) reveal();
  if (s.cc !== undefined && want) loadSongs();
}
const remember = () => keep.set('abroad', [...new Set([...favs, cur, ...stats.rank(both()).slice(0, 40).map(([id]) => id)])].map((id) => byId.get(id)).filter((s) => s && s.cc !== undefined));
function paint() {
  const s = byId.get(cur); if (!s) return; const f = freq(s);
  const [bg, ink] = look(s); document.body.style.setProperty('--bg', bg); document.body.style.setProperty('--ink', ink); for (const [when, page] of [['day', '#f1f1ed'], ['night', '#171816']]) logo(bg, ink, page).forEach((c, i) => document.body.style.setProperty(`--${i ? 'cut' : 'radio'}-${when}`, c));
  const city = s.cc === undefined && land === 'LT' ? CITIES[cityOf(s)] : '', w = (landOf(s) || globe.OTHER) === land ? '' : where(s);
  $('freq').textContent = [f && mhz(f) + ' MHz', w].filter(Boolean).join(', ') || t.web;
  if (city) $('freq').append(make('span', ', ' + city, { className: 'long' }));
  liked(); fit();
  needle(spot(s)); $('scale').setAttribute('aria-valuetext', `${$('freq').textContent}, ${s.name}`);
  sheet.named(() => setName(s.name)); line(); sash();
  if (sheet.active()) { sheet.sash(s.id, bg, ink); return; }
  const cv = $('weave'), box = cv.parentElement; if (!box.clientWidth) return;
  const cell = box.clientWidth / 17 > 9 ? box.clientWidth / 34 : box.clientWidth / 17;
  const d = weave(cv, s.id, bg, ink, Math.round(box.clientWidth / cell / 17), box.clientHeight / cell);
  cv.style.width = d.W * cell + 'px'; cv.style.height = cv.height * cell + 'px';
  box.style.setProperty('--loop', -d.H * cell + 'px');
}
// The name is set like a poster: each line is stretched to fill the same width.
// The blank beside a letter, in hundredths of its size at the widest, measured on the font (none at the narrowest). Left out, so big names begin and end where the keys do.
const setName = (name) => { lines = stretch($('name'), name); };
// The poster as a square picture, for lock screens and car displays.
let told; const covers = new Map();
function cover(s) {
  if (covers.has(s.id)) return covers.get(s.id);
  const cv = make('canvas', '', { width: 512, height: 512 }), g = cv.getContext('2d'), sash = make('canvas');
  weave(sash, s.id, s.bg, s.ink, 1, 72); g.fillStyle = s.bg; g.fillRect(0, 0, 512, 512); g.imageSmoothingEnabled = false;
  g.drawImage(sash, 0, 0, 17, 64, 376, 0, 136, 512); g.fillStyle = s.ink; g.fillRect(368, 0, 8, 512);
  const words = s.name.split(/\s+/).slice(0, 4), room = Math.min(150, 440 / words.length), font = (px) => `800 ${px}px "Anybody Variable", sans-serif`;
  const sizes = words.map((w) => { g.font = font(100); return Math.min(room, (100 * 312) / g.measureText(w).width); });
  let y = (512 - sizes.reduce((a, b) => a + b, 0)) / 2; g.textBaseline = 'middle';
  words.forEach((w, i) => { g.font = font(sizes[i]); g.fillText(w, 28, y + sizes[i] / 2); y += sizes[i]; });
  const url = cv.toDataURL('image/png'); covers.set(s.id, url); if (covers.size > 60) covers.delete(covers.keys().next().value); return url;
}
// Told to screen readers only: a new station, or one that went silent. Not every song.
let told2, telling;
function say(words) { clearTimeout(telling); telling = setTimeout(() => { if (told2 !== words) $('say').textContent = told2 = words; }, 400); }
/* Finding a song elsewhere */
const finder = make('button', '', { className: 'seek', onclick: () => songs[cur] && hunt(songs[cur], finder) });
words(() => { finder.textContent = t.seek; finder.title = t.seekSong; finder.setAttribute('aria-label', t.seekSong); }); finder.setAttribute('aria-haspopup', 'dialog');
function hunt(g, from) {
  const d = $('seek'), [title, artist] = $('seek-h').children, name = `${g.artist} ${g.title}`;
  title.textContent = g.title; artist.textContent = g.artist; $('copy').textContent = t.copy; $('copy').hidden = tv || !navigator.clipboard;
  $('copy').onclick = () => navigator.clipboard.writeText(`${g.artist} - ${g.title}`).then(() => { $('copy').textContent = t.copied; say(t.copied); }, () => {});
  d.querySelector('div').replaceChildren(...Object.keys(SHOPS).map((k) => make('a', k, { href: SHOPS[k] + encodeURIComponent(name), target: '_blank', rel: 'noopener', onclick: () => d.close() })));
  d.style.cssText = ''; d.showModal();
  if (tv) return; // in the middle there, easier to see from a sofa
  // Next to the button that opened it: above when there is more room above.
  const a = rect(from), b = rect(d), k = b.width / d.offsetWidth, fit = (x, size, all) => clamp(x, 8, Math.max(8, all - size - 8)) / k;
  const top = a.bottom + 6 + b.height <= innerHeight - 8 ? a.bottom + 6 : a.top - 6 - b.height;
  d.style.margin = 0; d.style.left = fit(a.right - b.width, b.width, innerWidth) + 'px'; d.style.top = fit(top, b.height, innerHeight) + 'px';
}
function line() {
  const s = byId.get(cur), g = songs[cur], show = showOf(cur), p = $('line'), held = document.activeElement === finder; if (!s) return; p.replaceChildren();
  const add = (...a) => { const e = make(...a); p.append(e); return e; };
  if (state === 'dead') { add('b', SNAP ? t.mute : t.dead); add('span', SNAP ? t.mute2 : t.dead2 + (tv && sound.why ? ` (${sound.why})` : '')); }
  else if (g) { add('b', g.title); add('span', g.artist); p.append(finder); if (held) finder.focus({ preventScroll: true }); }
  else { add('b', show?.title ?? about(s)); const more = state === 'load' && !sound.lost ? t.load : device && state === 'live' ? t.castOn(device) : show && [show.host, t.till(clock(show.until))].filter(Boolean).join(', '); if (more) add('span', more); }
  if (state === 'off' && sound.blocked && !yonder) { p.replaceChildren(); add('b', about(s)); add('span', t.touch); }
  if (sound.lost && state === 'load') { p.replaceChildren(); add('b', t.lost); }
  if (moving.showing()) moving.tell(picture());
  twin.tell();
  sheet.mind({ title: s.name, sub: [...p.children].filter((e) => e !== finder).map((e) => e.textContent).join('\u00a0\u00a0') });
  $('skip').disabled = !byId.size;
  if ('mediaSession' in navigator) {
    const m = { title: g?.title ?? s.name, artist: g?.artist ?? show?.title ?? about(s), album: s.name }, same = JSON.stringify(m); // car screens blink when told the same thing twice
    if (same !== told) { told = same; navigator.mediaSession.metadata = new MediaMetadata({ ...m, artwork: [{ src: cover(s), sizes: '512x512', type: 'image/png' }] }); }
  }
}

/* Chromecast */
let device = '', castWait = 0; // `device` is the one playing instead of this one
function casting(name) {
  device = name; $('app').classList.toggle('far', !!device); $('cast').setAttribute('aria-pressed', !!device); $('cast').lastElementChild.textContent = device;
  const l = device ? t.castOn(device) : t.cast; $('cast').setAttribute('aria-label', l); $('cast').title = l; allowed();
}
function seekCast() {
  const player = cast.find({
    seen: (yes) => { $('cast').hidden = !yes && !device; },
    info: (s) => ({ name: s.name, about: about(s) }),
    level: (v) => knob(v),
    tell: (s) => sound.told(s),
    join(name, playing) {
      clearTimeout(castWait); castWait = 0; keep.set('cast', true); const fresh = !$('cast').dataset.back; delete $('cast').dataset.back;
      tally(); sound.lend(player); mark.id = null; casting(name); $('cast').hidden = false;
      if (playing === cur) { const gone = player.adopt(byId.get(cur)); if (mark.id) mark.pos -= gone; }
      else if (want || fresh || !keep.get('quiet')) { want = true; keep.set('quiet', false); sound.play(byId.get(cur)); loadSongs(); }
      say(t.castOn(name));
    },
    // The sound stopped there. It does not jump back here by itself, which could be loud and unexpected.
    leave() { if (!device) return; keep.set('cast', false); tally(); sound.lend(null); mark.id = null; casting(''); knob(keep.get('vol', 0.8)); sound.setVolume(+$('vol').value); changed('off'); },
  });
  $('cast').onclick = () => player.choose();
}
if (!tv && !SNAP && cast.could()) {
  // Playing on a device before a refresh: give it a moment to answer, so that both do not play at once.
  if (keep.get('cast')) { $('cast').dataset.back = 1; castWait = setTimeout(() => { castWait = 0; delete $('cast').dataset.back; keep.set('cast', false); greet(); }, 5000); setTimeout(seekCast); }
  else addEventListener('load', () => setTimeout(seekCast, 1500));
}

/* Controls */
let began = 0, yonder = false; // when somebody last started the sound here; whether the small player in this Chrome plays instead
const looks = () => { const s = yonder && !runs({ state }) ? 'live' : state; document.body.dataset.sound = s; $('play').setAttribute('aria-label', s === 'live' || s === 'load' ? t.stop : t.play); };
function toggle() { if (!cur) return; if (yonder && !want) { yonder = false; hush(); twin.rest(); looks(); line(); return; } if (want && state !== 'dead') { want = false; hush(); sound.stop(true); } else { want = true; began = Date.now(); keep.set('quiet', false); sound.play(byId.get(cur)); loadSongs(); } }
// Back leads where one came from, also after a random station or one from outside the list. `trail` is that way: from, to and which way it went.
let trail = [];
const step = (to, by) => { if (trail.at(-1)?.to !== cur) trail = []; if (cur && cur !== to) trail = [...trail.slice(-49), { from: cur, to, by }]; pick(to); };
function hop(by) { if (yonder) want = true; const last = trail.at(-1); if (last?.to === cur && last.by === -by && byId.has(last.from)) { trail.pop(); pick(last.from); return; } const l = car && road.length ? road : [visible(), queue].find((x) => x.some((s) => s.id === cur)) ?? (visible().length ? visible() : base), i = l.findIndex((s) => s.id === cur), at = (n) => l[(((i < 0 ? (n - 1) * by : i + by * n) % l.length) + l.length) % l.length]; let n = 1; while (n < l.length && alive.mute(at(n).id)) n++; step(at(n < l.length ? n : 1).id, by); }
/* The random button: a station of the country and the kind chosen, playing a song right now if one is known, not news. */
const newsy = new Set(kinds.find((k) => k.id === 'naujienos').ids);
const music = (s) => kind === 'naujienos' || !(s.talk || newsy.has(s.id));
let hand = [], handOf = '', dealing = '', lucky = false; // `hand` is drawn ahead, so a press answers at once
const passed = new Set();
async function deal() {
  const of = lot(); if (land === 'LT' || family || kind === 'mine' || kind === 'do' || query() || dealing === of || (handOf === of && hand.length > 3)) return;
  dealing = of;
  try {
    const some = learn((await globe.deal(land, kinds.find((k) => k.id === kind))).filter((s) => music(s) && !passed.has(s.id)).slice(0, 12));
    if (some.length) await askSongs(some).catch(() => {});
    if (of === land + '|' + kind) { const more = [...some.filter((s) => songs[s.id]), ...some.filter((s) => !songs[s.id])].map((s) => s.id); hand = handOf === of ? [...new Set([...hand, ...more])] : more; handOf = of; }
  } catch {} finally { if (dealing === of) dealing = ''; }
}
const lot = () => `${land}|${kind}${family ? `/${style.id}` : ''}`;
function draw() {
  const own = car && way === 'mine' && road.length > 1; // in the car, whichever list is open there
  const ready = !own && !query() && handOf === lot() ? hand : [], here = own ? road : visible().length > 1 ? visible() : base;
  const some = (f) => here.filter((s) => s.id !== cur && !alive.mute(s.id) && f(s)).map((s) => s.id), fresh = (l) => l.filter((id) => !passed.has(id));
  const next = ready.find((id) => id !== cur && songs[id] && !passed.has(id));
  let ids = next ? [next] : [some((s) => songs[s.id] && music(s)), some(music), some(() => true)].map(fresh).find((l) => l.length);
  if (!ids) { passed.clear(); ids = some(music); if (!ids.length) ids = some(() => true); }
  if (!ids.length) return;
  if (cur) passed.add(cur);
  const id = ids[Math.floor(Math.random() * ids.length)]; hand = hand.filter((x) => x !== id);
  want = true; step(id, 1); deal();
}
for (const b of [$('skip'), $('dice')]) { b.onclick = () => { spare = 4; lucky = true; draw(); }; b.onpointerenter = b.onfocus = deal; }
for (const id of ['line', 'seek-h']) roll($(id)); for (const id of ['list', 'far', 'ranks']) rollRow($(id));
words(() => { $('dice').lastElementChild.textContent = t.skip1; $('dice').setAttribute('aria-label', `${t.skip1} ${t.skip2}`); });
$('play').onclick = () => (tv ? KEYS.MediaPlayPause() : toggle()); // some TVs send one press of OK twice
// The poster itself plays and pauses too. A near miss beside a button, or marking the song name to copy it, does nothing.
// On a phone the player is pulled up from a bar as far as wanted (see sheet.js).
words(() => $('fold').setAttribute('aria-label', t.fold));
sheet.start({ first: keep.get('sheet', 'bar'), saved: (at) => keep.set('sheet', at), name: () => { const s = byId.get(cur); if (s) setName(s.name); } });
words(() => { for (const k of ['play', 'next']) document.querySelector(`[data-as=${k}]`).setAttribute('aria-label', t[k]); });
$('tuner').onclick = (e) => { if (sheet.tapped(e)) return; if (!e.target.closest('button, a, label, input, .keys, .top, #scale') && !String(getSelection())) $('play').onclick(); };
$('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1);
// The rows in view are tried quietly, so that silent ones can be kept out of the way. Not on a TV, which may own a single player.
if (!tv && !SNAP) {
  const box = document.querySelector('main');
  let y = null; addEventListener('pointermove', (e) => { y = e.pointerType === 'mouse' ? e.clientY : y; }, { passive: true }); addEventListener('pointerdown', (e) => { y = e.clientY; }, { passive: true });
  // Rows in view, each with how near it is to the mouse or the last touch, or else to the upper part of the list.
  const inView = () => {
    if (car || document.querySelector('dialog[open]')) return [];
    const b = rect(box), eye = y > b.top && y < b.bottom ? y : b.top + b.height / 3;
    return [...box.querySelectorAll('a[data-id]')].flatMap((a) => { const c = rect(a), s = byId.get(a.dataset.id); return c.height && c.top >= b.top - 9 && c.bottom <= b.bottom + 9 && s && s.id !== cur ? [[s, 1 / (1 + Math.abs(c.top + c.height / 2 - eye) / 120), globe.shaky(s)]] : []; });
  };
  const wake = alive.watch({ look: inView, saved: keep.get('alive'), save: (x) => keep.set('alive', x) });
  new MutationObserver(wake).observe($('list'), { childList: true }); new MutationObserver(wake).observe($('far'), { childList: true });
}
arrows($('prev'), $('next'));
$('fav').onclick = () => like(cur);
// To a friend: a phone opens its own list of chats, elsewhere the address is copied, and the button says so.
let sent = 0; words(() => { $('send').setAttribute('aria-label', $('send').title = t.send); $('send').lastElementChild.textContent = t.copied; });
$('send').onclick = async () => {
  const s = byId.get(cur); if (!s) return; if (!pathOf(s)) await Promise.race([pages(), new Promise((r) => setTimeout(r, 1500))]);
  const url = 'https://rolledbytwo.github.io' + (pathOf(s) || `${HOME}#${s.id}`);
  if (navigator.share && (handset.inside || matchMedia('(pointer:coarse)').matches)) { try { await navigator.share({ title: s.name, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); } catch { return; }
  say(t.copied); $('send').classList.add('done'); clearTimeout(sent); sent = setTimeout(() => $('send').classList.remove('done'), 2200);
};
function liked() { const on = favs.has(cur); $('fav').setAttribute('aria-pressed', on); $('fav').lastElementChild.textContent = on ? t.kept : t.keepIt; }
// In the favourites list an unliked station stays until you leave, so a slip is undone by tapping again.
function like(id) {
  const add = !favs.has(id); add ? favs.add(id) : favs.delete(id);
  keep.set('favs', [...favs]); remember(); liked(); share.mark(id, add); ledger.mark(id, add); twin.say();
  if (add && kind === 'mine' && !query() && !list.some((s) => s.id === id)) view(); else fill();
  $('favs-none').hidden = favs.size > 0 || list.length > 0;
}
// Favourites that come from another device. Stations not met yet are looked up first; those that cannot be found now are asked for again next time.
async function know(ids) {
  const need = ids.filter((id) => !byId.has(id) && id.startsWith('w-')), found = [];
  for (let i = 0; i < need.length; i += 60) found.push(...await globe.some(need.slice(i, i + 60)));
  for (const id of need.filter((x) => !found.some((s) => s.id === x)).slice(0, 8)) { const s = await globe.one(id).catch(() => null); if (s) found.push(s); }
  learn(found.filter((s) => !blockedKept(s)));
}
async function takeFavs(on, off) {
  if (off.length) { for (const id of off) favs.delete(id); keep.set('favs', [...favs]); }
  await know(on).catch(() => {}); for (const id of on) if (byId.has(id)) favs.add(id);
  keep.set('favs', [...favs]); remember(); liked(); $('favs-none').hidden = favs.size > 0; if (kind === 'mine' && !query()) view(); else fill();
}
const share = sharing(keep, () => [...favs], async (on, off) => { for (const id of off) { favs.delete(id); keep.set('favs', [...favs]); ledger.mark(id, false); } await takeFavs(on, off); twin.say(); }, {
  own(random) { reread(); if (!st.me) { st.me = random(6); keep.set('stats', st); } return st; },
  back(x) { reread(); restored(st, x); keep.set('stats', st); }, clear: emptied,
  news() { const b = both(); know([...stats.rank(b).slice(0, 10), ...stats.rank(b, 'week').slice(0, 10)].map(([id]) => id)).catch(() => {}).then(() => { remember(); profile(); }); },
});
// The small player in this same Chrome
const ledger = hearts(keep, () => keep.get('favs', []));
const twin = beside({ book: ledger, link: () => share.link, stations: () => [...favs].map((id) => byId.get(id)).filter(Boolean), rest: () => { if (want) toggle(); }, level: (v) => { knob(v); $('vol').dispatchEvent(new Event('input')); },
  now: () => ({ id: cur, state, since: runs({ state }) ? began || 1 : 0, song: runs({ state }) && songs[cur] ? { title: songs[cur].title, artist: songs[cur].artist } : null }),
  heed(yes) { if (yes === yonder) return; yonder = yes; looks(); line(); },
  tuned: () => ({ s: byId.get(cur), at: keep.get('lastAt', 0) }), tune(x) { if (!cur || !later(x, keep.get('lastAt', 0)) || blockedKept(x.s)) return; learn([x.s]); pick(x.s.id); keep.set('lastAt', Math.min(x.at, Date.now())); },
  take(list, on, off) { learn(list.filter((s) => s && typeof s.name === 'string' && Array.isArray(s.streams) && !blockedKept(s))); takeFavs(on, off).then(() => { for (const id of on) if (favs.has(id)) share.mark(id, true); for (const id of off) share.mark(id, false); }); } });
const link = linking({ share, tv });
const pair = (id, a, b) => words(() => { const [x, y] = $(id).lastElementChild.children; x.textContent = t[a]; y.textContent = t[b]; }); // a setting: its name and what it does
pair('share', 'share', 'share2'); $('share').onclick = () => { $('set').close(); link.give(); };
document.addEventListener('visibilitychange', () => document.hidden || share.look()); setInterval(() => { if (!document.hidden) share.look(280e3); else if (state === 'live') share.look(880e3); }, 300e3);
function linked(hash) { const key = keyIn(hash); if (!key) return false; history.replaceState(null, '', location.pathname + location.search); link.got(key); return true; }
function knob(v) { $('vol').value = v; $('vol').style.setProperty('--v', $('vol').value); }
knob(keep.get('vol', 0.8)); sound.setVolume(+$('vol').value);
$('vol').oninput = () => { knob($('vol').value); sound.setVolume(+$('vol').value); if (!device) keep.set('vol', +$('vol').value); };
// A press beside a dialog closes it.
for (const d of document.querySelectorAll('dialog')) d.onpointerdown = (e) => { const r = rect(d); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); };

/* Car mode: few things, all of them large. Next and previous go through the stations on screen. */
let car = false, road = [], way = 'mine', night = false, awake, left = 'all'; // `left`: the tab to come back to
const pale = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
const dim = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
// At night the darker colour is behind, and both are turned down so the screen does not dazzle on a dark road.
const look = (s) => { if (!car || !night) return [s.bg, s.ink]; const [low, high] = pale(s.bg) > pale(s.ink) ? [s.ink, s.bg] : [s.bg, s.ink]; return [dim(low, 0.42), dim(high, 0.86)]; };
function roads() {
  if (!car) return;
  const mine = [...new Set([...favs, ...stats.rank(both()).slice(0, 8).map(([id]) => id)])].map((id) => byId.get(id)).filter(Boolean);
  if (mine.length < 2) way = 'all';
  for (const b of document.querySelectorAll('[data-road]')) { b.setAttribute('aria-pressed', b.dataset.road === way); b.hidden = mine.length < 2; }
  road = way === 'mine' ? mine : list.length || land !== 'LT' ? list : stations;
  $('road').replaceChildren(...road.map((s) => {
    const li = make('li'), b = make('button', '', { onclick: () => { if (s.id === cur && state === 'live') return; want = true; pick(s.id, true); } }), f = side(s) || t.web;
    b.dataset.id = s.id; b.append(make('b', s.name), make('span', f)); li.append(b); return li;
  }));
  marks();
}
function marks() { for (const b of $('road').querySelectorAll('button')) { const me = b.dataset.id === cur; if (me) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); if (me && car) b.scrollIntoView({ block: 'nearest' }); } }
async function stayAwake() { try { awake = (car || moving.showing()) && !document.hidden ? await navigator.wakeLock?.request('screen') : (await awake?.release(), null); } catch {} }
document.addEventListener('visibilitychange', stayAwake);
// Browsers built into cars that say so. Most car tablets look like any other tablet, there it is switched on by hand once.
async function inCar() {
  if (/\b(Tesla|QtCarBrowser|Automotive|AAOS|MBUX)\b/i.test(navigator.userAgent)) return true;
  try { return (await navigator.userAgentData.getHighEntropyValues(['formFactors'])).formFactors.includes('Automotive'); } catch { return false; }
}
function drive(yes, auto) {
  car = yes; if (!auto) keep.set('car', yes); $('app').classList.toggle('car', yes); sheet.lay(); $('drive').hidden = !yes; document.querySelector('main').hidden = yes;
  if (yes) { const h = new Date().getHours(); night = h >= 20 || h < 7 || matchMedia('(prefers-color-scheme:dark)').matches; way = 'mine'; $('q').value = ''; if (kind !== 'all') { left = kind; kind = 'all'; view(); } }
  shade(); roads(); stayAwake();
}
function shade() { document.documentElement.classList.toggle('night', car && night); document.documentElement.classList.toggle('day', car && !night); $('night').setAttribute('aria-pressed', night); if (cur) paint(); }
$('night').onclick = () => { night = !night; shade(); }; words(() => $('night').setAttribute('aria-label', t.night));
$('leave').onclick = () => { kind = left; left = 'all'; drive(false); view(); if (cur) reveal(); }; words(() => $('leave').setAttribute('aria-label', t.leave));
$('car').onclick = () => { $('set').close(); drive(true); };
pair('car', 'car', 'car2');
for (const b of document.querySelectorAll('[data-road]')) { words(() => { b.textContent = b.dataset.road === 'mine' ? t.mine : t.all; }); b.onclick = () => { way = b.dataset.road; roads(); }; }

/* Full screen */
const picture = () => {
  const s = byId.get(cur), g = songs[cur], show = showOf(cur), light = (c) => [1, 3, 5].reduce((sum, i, n) => sum + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][n], 0);
  const [bg, ink] = [s.bg, s.ink].sort((a, b) => light(a) - light(b)); // the darker one behind: a big bright screen tires eyes and TVs
  return { id: s.id, name: s.name, bg, ink, place: $('freq').textContent, song: g?.title ?? show?.title ?? about(s), artist: g?.artist ?? show?.host ?? '' };
};
function enlarge(full) { if (!cur || car) return; $('set').close(); moving.open(picture(), full, () => { stayAwake(); quietAt = Date.now(); }).then(stayAwake); }
for (const b of document.querySelectorAll('[data-full]')) { b.onclick = () => enlarge(true); }
words(() => { $('wide').setAttribute('aria-label', t.full); $('wide').title = t.full; }); pair('full', 'full', 'full2');
$('show').onclick = () => moving.close(); $('show').onpointerdown = null; words(() => $('show').setAttribute('aria-label', t.full));
let seenAt = 0; $('show').onpointermove = () => { $('show').classList.add('hand'); clearTimeout(seenAt); seenAt = setTimeout(() => $('show').classList.remove('hand'), 1500); };
// A TV left alone while the radio plays goes there by itself, as a still picture can mark its screen.
let quietAt = Date.now();
for (const k of ['keydown', 'pointerdown', 'wheel']) addEventListener(k, () => { quietAt = Date.now(); }, { capture: true, passive: true });
// A remote on the sofa trembles, so only a move that gets somewhere counts.
let lain = [0, 0]; addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - lain[0], e.clientY - lain[1]) < 24) return; lain = [e.clientX, e.clientY]; quietAt = Date.now(); }, { capture: true, passive: true });
if (tv) setInterval(() => {
  if (state !== 'live' || car || document.hidden || Date.now() - quietAt <= 180000 || document.querySelector('#show[open],#link[open]')) return; // a code may still be waiting for a phone
  for (const d of document.querySelectorAll('dialog[open]')) d.close(); enlarge(false);
}, 5000);

/* Settings */
const PRESETS = { flat: [0, 0, 0, 0, 0], bass: [7, 4, 0, 0, 1], voice: [-7, -3, 3, 5, 1], bright: [0, -1, 0, 4, 7], soft: [1, 1, 0, -4, -7], hall: [5, 2, -2, 2, 5] };
const fx = { gains: [0, 0, 0, 0, 0], even: false, hiss: true, ...keep.get('fx', {}) }, faders = [...document.querySelectorAll('.fader')];
function tuneTo(next, start) {
  Object.assign(fx, next); if (!start) keep.set('fx', fx); sound.setFx(fx);
  faders.forEach((f, i) => {
    const g = fx.gains[i], said = g > 0 ? '+' + g : String(g).replace('-', '−');
    f.style.setProperty('--v', (g + 10) / 20); f.children[0].textContent = said; f.children[2].value = g;
  });
  for (const b of document.querySelectorAll('[data-preset]')) b.setAttribute('aria-pressed', String(PRESETS[b.dataset.preset]) === String(fx.gains));
  for (const k of ['even', 'hiss']) $(k).setAttribute('aria-checked', fx[k]);
  allowed();
}
// Some stations do not let a web page touch their sound. Say so where it matters.
function allowed() {
  const s = byId.get(cur), no = !!device || (!!s && !sound.tunable(s)); $('eq').classList.toggle('no', no); $('eq-note').hidden = !no;
  if (no) $('eq-note').textContent = device ? t.castEq : t.fixed(s.name, byId.get('rock').name);
}
// Each slider is a strip of sash, woven up to the chosen height.
function fit() {
  if (!$('set').open || !cur) return; const s = byId.get(cur);
  faders.forEach((f, i) => f.querySelectorAll('canvas').forEach((c) => weave(c, 'eq' + 'abdgk'[i], ...look(s), 1, 72)));
}
faders.forEach((f, i) => {
  const cloth = f.children[1], put = (g) => { if (g !== fx.gains[i]) tuneTo({ gains: fx.gains.map((x, j) => (j === i ? g : x)) }); };
  const at = (e) => { const r = rect(cloth); put(clamp(Math.round(10 - (20 * (e.clientY - r.top)) / r.height), -10, 10)); };
  cloth.onpointerdown = (e) => { e.preventDefault(); cloth.setPointerCapture(e.pointerId); at(e); };
  cloth.onpointermove = (e) => { if (cloth.hasPointerCapture(e.pointerId)) at(e); };
  f.onclick = (e) => e.preventDefault(); f.children[2].oninput = (e) => put(+e.target.value);
  words(() => { f.children[2].setAttribute('aria-label', t.bands[i]); f.children[3].textContent = t.bands[i]; });
});
for (const b of document.querySelectorAll('[data-preset]')) { words(() => { b.textContent = t.presets[b.dataset.preset]; }); b.onclick = () => tuneTo({ gains: [...PRESETS[b.dataset.preset]] }); }
for (const k of ['even', 'hiss']) { words(() => { $(k).children[0].textContent = t[k]; $(k).children[1].textContent = t[k + '2']; }); $(k).onclick = () => tuneTo({ [k]: !fx[k] }); }
for (const box of document.querySelectorAll('[data-tongue]')) { // shows the short code, lists the full names
  const code = box.nextSibling; words(() => { box.setAttribute('aria-label', t.tongue); box.title = t.tongue; code.textContent = lang.toUpperCase(); });
  box.append(...Object.entries(tongues).map(([k, own]) => make('option', own, { value: k, lang: k, selected: k === lang })));
  box.onchange = () => speakIn(box.value);
}
for (const b of document.querySelectorAll('[data-set]')) { words(() => { b.setAttribute('aria-label', t.set); b.title = t.set; const w = b.querySelector('span'); if (w) w.textContent = t.set; }); b.onclick = () => { $('wipe').parentElement.hidden = !both().since && !log.length; $('local').hidden = share.on; unsure(); $('set').showModal(); $('set').scrollTop = 0; fit(); }; }
if (tv) { head = toprow(); slim(); }
words(() => { $('set-h').textContent = t.set; $('eq-h').textContent = t.eq; $('set-x').setAttribute('aria-label', t.close); }); $('set-x').onclick = () => $('set').close();

let nap = 0, napEnd = 0, napTimer;
const clock = (at) => new Date(at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
const naps = document.querySelectorAll('[data-nap]');
$('sleep').onclick = () => { for (const b of naps) b.setAttribute('aria-pressed', nap === +b.dataset.nap); $('nap').showModal(); };
for (const b of naps) { words(() => { b.textContent = { 0: t.never, 60: t.hour1, 120: t.hour2 }[b.dataset.nap] ?? `${b.dataset.nap} ${t.minutes}`; }); b.onclick = () => { setNap(+b.dataset.nap); $('nap').close(); }; }
words(() => { $('nap-h').textContent = t.napH; $('nap-p').textContent = t.napP; });
function napSaid() {
  const x = nap ? `${t.ends} ${clock(napEnd)}` : t.napOff; $('sleep').lastElementChild.textContent = x;
  $('sleep').setAttribute('aria-label', nap ? x : `${x} ${t.napH}`); $('sleep').title = t.napH;
}
function setNap(m) {
  nap = m; clearInterval(napTimer); const end = (napEnd = Date.now() + m * 60000); napSaid();
  if (m) napTimer = setInterval(() => { if (Date.now() >= end) { want = false; hush(); if (yonder) twin.rest(); tally(); sound.stop(); setNap(0); } }, 1000);
}
// A station that fails is looked for at its other addresses before it is called silent.
const rescued = new Set();
async function rescue(id) {
  const s = byId.get(id), more = await globe.spares(s).catch(() => []);
  if (cur !== id || !want || state !== 'load') return;
  if (more.length) { s.streams = [...s.streams, ...more]; sound.play(s); } else changed('dead');
}
sound.onState((s) => {
  if (s === 'dead' && want && !SNAP && !rescued.has(cur)) { rescued.add(cur); changed('load'); rescue(cur); } else changed(s);
});
function changed(s) {
  if (s === 'live') want = true; else if (s === 'off') want = false;
  if (s === 'live') { spare = 0; keep.set('quiet', false); if (!keep.get('lastAt')) keep.set('lastAt', Date.now()); }
  if (!SNAP && (s === 'live' || s === 'dead')) { state = s; alive.played(cur, s === 'live'); }
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = s === 'live' || s === 'load' ? 'playing' : 'paused';
  tally(); state = s; allowed(); mark.id = s === 'live' ? (grip ? before : cur) : null; mark.pos = sound.position(); mark.at = Date.now(); looks(); line(); note(); 
  if (s === 'dead' && navigator.onLine !== false) totals.did('silent station', cur);
  if (s === 'dead' && !SNAP && byId.has(cur)) say(`${byId.get(cur).name}. ${t.dead}`);
  if (s === 'dead' && lucky && spare-- > 0) setTimeout(() => { if (state === 'dead') draw(); });
  else if (s === 'dead' && spare-- > 0) { const l = [list, queue].find((q) => q.some((x) => x.id === cur)) ?? list, n = l.slice(l.findIndex((x) => x.id === cur) + 1).find((x) => !alive.mute(x.id)); /* the list is empty while the Moments menu is open */ if (n) setTimeout(() => { if (state === 'dead') { want = true; pick(n.id); } }); }
}
// Buttons on a steering wheel, headset or keyboard. Most arrive through the media session, some car browsers send them as plain keys.
let pressed = [];
const press = (k, f) => () => { if (pressed[0] === k && Date.now() - pressed[1] < (tv && k === 'on' ? 600 : 250)) return; pressed = [k, Date.now()]; f(); };
const start = () => { if (yonder) return; if (!want || state === 'dead' || state === 'off') { want = false; toggle(); } }, rest = () => { if (want) toggle(); };
const BUTTONS = { play: press('on', start), pause: press('on', rest), stop: press('on', rest), nexttrack: press('next', () => hop(1)), previoustrack: press('prev', () => hop(-1)) };
// With the frame on another station, play means that one.
const framed = () => { const id = tv && byKeys && document.activeElement?.closest('main a[data-id]')?.dataset.id; if (!id || id === cur) return false; choose(id); return true; };
const KEYS = { MediaPlay: press('on', () => framed() || start()), MediaPause: BUTTONS.pause, MediaStop: BUTTONS.stop, MediaPlayPause: press('on', () => { if (tv && !want && Date.now() - sound.outside < 600) { hush(); return; } if (want || !framed()) toggle(); }), MediaTrackNext: BUTTONS.nexttrack, MediaTrackPrevious: BUTTONS.previoustrack, ChannelUp: BUTTONS.nexttrack, ChannelDown: BUTTONS.previoustrack };
if ('mediaSession' in navigator) for (const k in BUTTONS) try { navigator.mediaSession.setActionHandler(k, BUTTONS[k]); } catch {}
sound.asked(start);
addEventListener('keydown', (e) => {
  const key = keyOf(e);
  if (KEYS[key]) { e.preventDefault(); if (!e.repeat || KEYS[key] === BUTTONS.nexttrack || KEYS[key] === BUTTONS.previoustrack) KEYS[key](); return; }
  if (moving.showing()) {
    const by = { ArrowRight: 1, ArrowLeft: -1, ChannelUp: 1, ChannelDown: -1 }[key];
    if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Escape') return;
    e.preventDefault(); if (by && (!tv || /^Channel/.test(key))) hop(by); else if (key === ' ') toggle(); else moving.close(); return;
  }
  if (tv && !car && walk(e, key)) { e.preventDefault(); return; }
  if (document.querySelector('dialog[open]') || e.target.matches('input, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (by) { e.preventDefault(); e.target === $('scale') ? along(by) : hop(by); }
  else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); toggle(); }
  else if (!car && /^[\p{L}\p{N}]$/u.test(e.key)) head ? head.type() : $('q').focus();
});

/* The scale. In Lithuania it is the real FM band. Elsewhere frequencies are
   mostly unknown, so it runs through the listed stations, most listened first. */
let grip = false, before;
const scale = $('scale'), track = scale.firstElementChild;
// The FM scale at home. Elsewhere, and inside a moment, a tick for each station that previous and next go through.
const at = () => byId.get(grip ? before : cur), fm = () => land === 'LT' && !(inPack(at()?.id) && !(at().cc === undefined && freq(at())));
function dial() {
  if (fm()) return stations.filter(freq).sort((a, b) => freq(a) - freq(b));
  const s = at(), all = [kind === 'do' && !query() ? pack : list, queue, pack, base].find((l) => l.includes(s)) ?? list, i = Math.max(0, all.indexOf(s)), from = i - (i % 60);
  return all.slice(from, from + 60);
}
const spot = (s) => { if (fm()) return s.cc === undefined && freq(s) ? (freq(s) - 87) / 21 : null; const l = dial(), i = l.indexOf(s); return i < 0 ? null : l.length < 2 ? 0.5 : i / (l.length - 1); };
function stops() {
  if (grip) return; const l = dial(); scale.classList.toggle('plain', !fm()); scale.classList.toggle('none', !fm() && l.length < 2); // one tick alone tells nothing
  $('stops').replaceChildren(...l.map((s) => { const i = make('i', '', { title: s.name }); i.style.setProperty('--x', spot(s)); return i; }));
  letter(l);
  if (cur) needle(spot(byId.get(cur)));
}
// As on old radios: the names stand under their ticks, as many as fit, with fine marks between. The one playing always has its name.
function letter(l) {
  const box = $('stops'), W = track.clientWidth, cell = (W - 1) / Math.max(1, l.length - 1); box.style.setProperty('--fine', cell / 5 > 5 ? cell / 5 + 'px' : cell / 2 > 5 ? cell / 2 + 'px' : 0);
  box.classList.toggle('bare', cell / 2 <= 5); if (fm() || l.length < 2 || !W) return;
  const most = Math.max(Math.min(110, W / 3 - 12), cell / 1.5 - 10), all = l.map((s) => { const e = make('span', s.name); e.style.maxWidth = most + 'px'; if (s.id === cur) e.className = 'on'; return e; }); box.append(...all);
  const wide = all.map((e) => e.offsetWidth), i = l.findIndex((s) => s.id === cur), taken = [];
  for (const n of [...(i < 0 ? [] : [i]), 0, l.length - 1, ...l.keys()]) { // then the two ends
    const room = n === i || !taken.length ? W : n === 0 ? taken[0][0] - 10 : n === l.length - 1 ? W - Math.max(...taken.map((t) => t[1])) - 10 : W;
    if (room > 55 && room < wide[n]) { all[n].style.maxWidth = room + 'px'; wide[n] = room; } // an end is cut short sooner than left out
    const w = wide[n], mark = n === i ? $('needle').offsetWidth : 3, left = clamp((n / (l.length - 1)) * (W - mark) + mark / 2 - w / 2, 0, W - w), clash = taken.some(([a, b, m]) => m === n || (left < b + 10 && left + w > a - 10));
    if (clash) { if (!taken.some((t) => t[2] === n)) all[n].remove(); } else { taken.push([left, left + w, n]); all[n].style.left = left + 'px'; }
  }
}
function needle(x) { $('needle').hidden = x === null; if (x !== null) { $('needle').style.setProperty('--x', x); scale.setAttribute('aria-valuenow', Math.round(x * 1000) / 10); } }
function along(by) { const l = dial(), i = l.findIndex((s) => s.id === cur); if (l.length) pick(l[i < 0 ? 0 : clamp(i + by, 0, l.length - 1)].id); }
let near = null;
function slide(e) {
  const l = dial(); if (!l.length) return;
  const r = rect(track), x = clamp((e.clientX - r.left) / r.width, 0, 1);
  near = l.reduce((a, b) => (Math.abs(spot(b) - x) < Math.abs(spot(a) - x) ? b : a));
  const off = clamp(Math.abs(spot(near) - x) / 0.024, 0, 1);
  if (near.id !== cur) { cur = near.id; paint(); fill(); }
  needle(x); if (fm()) $('freq').textContent = mhz(87 + x * 21) + ' MHz';
  for (const n of lines) n.e.style.fontStretch = n.w + (50 - n.w) * off + '%';
  sound.detune(Math.max(0.35, off));
}
// On a phone the same finger may be pulling the player up, so its first move decides: sideways tunes.
let wait = null; const take = (e) => { wait = null; grip = true; near = null; before = cur; scale.setPointerCapture(e.pointerId); scale.classList.add('grip'); slide(e); };
scale.onpointerdown = (e) => { if (sheet.active()) wait = { x: e.clientX, y: e.clientY }; else take(e); };
scale.onpointermove = (e) => { if (wait) { const x = Math.abs(e.clientX - wait.x), y = Math.abs(e.clientY - wait.y); if (Math.max(x, y) < 7) return; if (x > y) take(e); else wait = null; } else if (grip) slide(e); };
scale.onpointerup = scale.onpointercancel = (e) => {
  if (wait && e.type === 'pointerup') take(e); wait = null;
  if (!grip) return; grip = false; scale.classList.remove('grip');
  const id = near?.id ?? before; cur = before; if (id === before) { paint(); fill(); sound.detune(0); } else pick(id);
};

/* Songs playing now */
// Whether our own stations are on screen, and not only the one being heard.
const atHome = () => !document.hidden && (land === 'LT' || kind === 'mine');
// LRT sends no song names, but its site tells which show is on and until when.
const LRT = { LR: 'lrt', Klasika: 'klasika', Opus: 'opus', LRT100: 'lrt100' };
async function loadShows() {
  const mine = Object.values(LRT), now = Date.now();
  if (!(atHome() || mine.includes(cur)) || now - showsAt < 60000 || (now - showsAt < 600000 && mine.every((id) => showOf(id)))) return;
  showsAt = now;
  try {
    const { tvprog } = await (await fetch('https://www.lrt.lt/static/tvprog/tvprog.json')).json();
    const there = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Vilnius', hour: '2-digit', minute: '2-digit' });
    for (const x of tvprog.items) { const id = LRT[x.channel], one = id && onNow(x, there); if (one) shows[id] = { ...one, until: (Math.floor(Date.now() / 60000) + one.left) * 60000 }; }
    if (!grip) { fill(); line(); }
  } catch {}
}
const fresh = watcher(), quiet = new Set(), asked = new Map();
// The stations whose rows can be seen right now.
function onScreen() {
  if (document.hidden) return [];
  const box = document.querySelector('main').getBoundingClientRect();
  return [...document.querySelectorAll('main a[data-id]')].filter((a) => { const r = a.getBoundingClientRect(); return r.height && r.bottom > box.top && r.top < box.bottom; }).map((a) => byId.get(a.dataset.id));
}
const names = (part) => fetch(`${SONGS}?ids=${part.map((x) => x.id)}`).then((r) => { if (!r.ok) throw r.status; return r.json(); });
async function askSongs(some) { const r = await names(some); for (const s of some) asked.set(s.id, Date.now()); for (const id in r) songs[id] = fresh(id, r[id]); }
async function loadSongs() {
  if (SNAP) songs = JSON.parse(SNAP).songs;
  else {
    if (document.hidden && !want) return;
    loadShows();
    const jobs = [], s = byId.get(cur), now = Date.now(), direct = (x) => readIcy(x.streams[0]).then((raw) => ({ [x.id]: parseSong(raw, x.name) }));
    const late = (x) => now - (asked.get(x.id) ?? 0) > (x.id === cur && want ? 15000 : 55000);
    if (land === 'LT' || s?.cc === undefined || kind === 'mine') for (const x of stations) if (x.song === 'direct' && late(x)) { asked.set(x.id, now); jobs.push(direct(x)); }
    // The helper is free up to a daily number of questions: the station heard is asked about often, others once a minute and only if their rows may show a song.
    const told = (x) => x && (x.cc === undefined ? x.song === 'icy' || x.song === 'power' : !x.hls);
    const ask = [...new Set([...(want ? [s] : []), ...(atHome() ? stations : []), ...onScreen().filter((x) => x.bare)])].filter((x) => told(x) && late(x));
    for (const x of ask) asked.set(x.id, now);
    const own = ask.filter((x) => x.cc === undefined), abroad = ask.filter((x) => x.cc !== undefined), parts = own.length ? [own] : [];
    for (let n = 0; n < abroad.length && n < 36; n += 12) parts.push(abroad.slice(n, n + 12));
    for (const part of parts) jobs.push(names(part)
      .catch(() => { if (!part.includes(s) || !want || quiet.has(s.id)) return {}; return direct(s).catch(() => { quiet.add(s.id); return {}; }); }));
    await Promise.all(jobs.map((j) => j.then((r) => { for (const id in r) songs[id] = fresh(id, r[id], byId.get(id)?.wary); if (!grip) { fill(); line(); } }, () => {})));
  }
  if (!grip) { fill(); line(); note(); }
}
setInterval(loadSongs, 20000);
let still; document.querySelector('main').addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(loadSongs, 400); }, { passive: true });
document.addEventListener('visibilitychange', () => document.hidden || loadSongs());

let log = keep.get('log', []);
function note() {
  const g = songs[cur];
  if (state === 'live' && g && !SNAP && !(log[0]?.title === g.title && log[0]?.artist === g.artist)) {
    log = [{ ...g, on: byId.get(cur).name, at: Date.now() }, ...log].slice(0, 30); keep.set('log', log); past();
  }
}
function past() {
  $('heard').hidden = !log.length || $('me').hidden;
  $('log').replaceChildren(...log.map((g) => {
    const li = make('li');
    li.append(make('button', `${g.artist}, ${g.title}`, { title: t.seekSong, onclick: (e) => hunt(g, e.currentTarget) }), make('span', `${g.on} ${new Date(g.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}`));
    return li;
  }));
}

/* The listener's own page */
let period = keep.get('period', 'week');
function profile() {
  if ($('me').hidden) return;
  tally(); shown = minutes(); share.look();
  const sum = both(), all = stats.rank(sum), total = sum.sum, kindest = stats.taste(all, kinds);
  $('who').value = keep.get('who', ''); $('favs-none').hidden = favs.size > 0;
  const since = sum.since && new Date(sum.since).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
  $('sum').textContent = total >= 60 ? [t.sum(stats.lasted(total, t.hour, t.min), since), kindest && `${t.taste}: ${called(kindest)}`].filter(Boolean).join(/ja|zh/.test(lang) ? '。' : '. ').replace(/\.\.+/g, '.') : '';
  sash();
  const top = stats.rank(sum, period).filter(([id]) => byId.has(id)).slice(0, 10);
  ranks = top.map(([id]) => byId.get(id));
  for (const b of document.querySelectorAll('[data-period]')) { b.setAttribute('aria-pressed', b.dataset.period === period); b.hidden = !all.length; }
  $('top-none').textContent = top.length ? '' : all.length ? t.noWeek : t.noTop;
  $('ranks').replaceChildren(...top.map(([id, sec]) => {
    const li = row(byId.get(id)), bar = make('u'); bar.style.width = `${(100 * sec) / top[0][1]}%`;
    li.firstElementChild.dataset.time = stats.lasted(sec, t.hour, t.min); li.firstElementChild.append(bar); return li;
  }));
  fill();
}
// Everyone's band is woven from their own name and the station they play most.
function sash() {
  const s = byId.get(cur), cv = $('sash'); if ($('me').hidden || !s || !cv.clientWidth) return;
  band(cv, `${$('who').value.trim().toLowerCase()}|${stats.rank(both())[0]?.[0] ?? ''}`, s.bg, s.ink, Math.ceil(cv.clientWidth / (cv.clientHeight / 17)));
}
$('who').oninput = () => { keep.set('who', $('who').value.trim()); sash(); };
$('who').onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') $('who').blur(); };
for (const b of document.querySelectorAll('[data-period]')) b.onclick = () => { period = b.dataset.period; keep.set('period', period); profile(); };
let sure;
function unsure() { clearTimeout(sure); sure = 0; $('wipe').textContent = t.wipe; }
function emptied() { st = stats.empty(); keep.set('stats', st); log = []; keep.set('log', log); past(); }
$('wipe').onclick = () => {
  if (!sure) { $('wipe').textContent = t.sure; sure = setTimeout(unsure, 5000); return; }
  unsure(); emptied(); share.wipe(); profile(); $('wipe').parentElement.hidden = true; $('set-x').focus();
};
// Counts only sound that really played: the player's own clock, never more than the time that passed.
let mark = { id: null, pos: 0, at: 0 }; // the station sounding, which is not always the one shown: the scale may be on its way elsewhere
// Eteris may be open in another tab too. Each adds to what is saved, so neither writes over the other.
function reread() { const saved = keep.get('stats'); if (saved) st = { ...stats.empty(), ...saved }; }
addEventListener('storage', ({ key }) => {
  if (key === 'eteris.stats') reread();
  if (key === 'eteris.log') { log = keep.get('log', []); past(); }
  if (key === 'eteris.favs') { learn(keep.get('abroad', []).filter((s) => !blockedKept(s))); favs.clear(); for (const id of keep.get('favs', [])) if (byId.has(id)) favs.add(id); liked(); if (kind === 'mine' && !query()) view(); else fill(); }
});
let heardFor = 0;
function tally() {
  const now = Date.now(), pos = sound.position();
  if (mark.id && pos > mark.pos && !SNAP) { const sec = device ? pos - mark.pos : Math.min(pos - mark.pos, (now - mark.at) / 1000); reread(); stats.add(st, mark.id, sec, now); keep.set('stats', st); if (sec > 0) { played(mark.id, sec, keep, stats.day(now), SONGS.replace(/songs$/, 'play')); totals.listened(sec); if ((heardFor += sec) >= 60) totals.did('listen', 'people'); } }
  mark.pos = pos; mark.at = now;
}
// The times on screen follow along: they change as soon as a minute is full.
let shown = '';
const minutes = () => { const b = both(); return stats.rank(b, period).slice(0, 10).map(([id, sec]) => id + Math.floor(sec / 60)).join() + Math.floor(b.sum / 60); };
function follow() { tally(); if (!document.hidden || state === 'live') totals.look(); if (!$('me').hidden && document.activeElement !== $('who') && minutes() !== shown) profile(); }
setInterval(follow, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) tally(); else follow(); });
addEventListener('pagehide', () => { tally(); totals.leave(); });
visit();

/* Start */
// The radio plays as soon as the site opens, unless it was paused by hand last time.
const hush = () => keep.set('quiet', true);
function greet() {
  if (SNAP || want || yonder || !cur || castWait || keep.get('quiet')) return;
  want = true; began = 1; sound.play(byId.get(cur), 0, car);
}
// Browsers may hold sound back until the page is touched. Then the first touch or key starts it.
// Enter or space on a button presses it a moment later, and that press counts.
// Pressing down is the earliest moment they allow, so a press anywhere but on something with its own job counts at once.
for (const k of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(k, (e) => {
  if (!sound.blocked || want || keep.get('quiet')) return;
  if (k === 'keydown' && /^(Enter| )$/.test(e.key) && e.target.closest?.('button, a')) return;
  if ((k === 'pointerdown' || k === 'touchend') && e.target.closest?.('#tuner, button, a, select, label')) return;
  greet();
});
// After its own refresh button or key, Chrome forgets that this page was ever touched and holds the sound back.
// When the page asks for the same refresh, it remembers. Ctrl+Shift+R and Ctrl+F5 stay with the browser.
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.repeat || e.shiftKey || e.altKey) return;
  if ((e.key === 'F5' && !e.ctrlKey && !e.metaKey) || (e.code === 'KeyR' && e.ctrlKey !== e.metaKey)) { e.preventDefault(); location.reload(); }
});
// The download page opens beside the radio, so the sound goes on. Not offered inside the app itself, nor on a TV.
pair('app-in', 'app', 'app2');
addEventListener('beforeinstallprompt', (e) => e.preventDefault()); // no banner over the radio
let spare = 0; // a first visit should not end on a silent station, so a few of the next ones are tried
let newcomer = false; // first visit from abroad: begin on a station from there
async function open(id) {
  if (id.startsWith('~')) { // an address whose page is gone, see 404.astro: looked up by the name in it
    const slug = id.slice(1), words = slug.replace(/-[0-9a-f]{4}$/, '').replace(/-/g, ' '), all = await globe.search(words).catch(() => []), s = [...stations, ...all].find((x) => slugs(x).includes(slug)) ?? all[0];
    if (!s) return; if (!byId.has(s.id)) byId.set(s.id, s); id = s.id;
  }
  if (!byId.has(id) && id.startsWith('w-')) { const s = await globe.one(id).catch(() => null); if (s) byId.set(id, s); }
  if (!byId.has(id)) $('note').textContent = t.gone; else if (id !== cur) pick(id);
}
moment = Object.values(moments).flat().find((m) => m.id === keep.get('moment')) ?? null; drawMoments(); drawFamilies();
for (const x of Object.keys(moments)) pool(x).catch(() => {});
new ResizeObserver(([e]) => $('inside').style.setProperty('--under', e.target.offsetHeight + 'px')).observe(document.querySelector('header'));
addEventListener('hashchange', () => linked(location.hash) || open(location.hash.slice(1)));
handset.onCan((what) => { if (what !== 'pin') return; pair('pin', 'pin', 'pin2'); $('pin').hidden = false; $('pin').onclick = () => { $('set').close(); handset.pin(); }; });
handset.onOpen(async (u) => {
  if (linked(u.hash)) return; if (u.searchParams.has('car')) drive(true);
  let id = u.hash.slice(1); const page = /^[a-z0-9-]+(?=\/?$)/.exec(u.pathname.slice(HOME.length))?.[0];
  if (!id && page) try { const r = await fetch(`${HOME}${page}/`); id = r.ok ? /<html[^>]* data-id="([^"]+)"/.exec(await r.text())?.[1] ?? '' : '~' + page; } catch {} // a station's own address: its page says which one it is
  if (id) { want = true; open(id); }
});
// The phone's back button closes what is open, one thing at a time. With nothing left the app steps aside.
handset.onBack(() => {
  const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) { d.close(); return true; }
  if (car) return false;
  if (sheet.lower()) return true;
  if (!$('inside').hidden) { $('back').click(); return true; }
  if ($('q').value) { $('q').value = ''; $('q').blur(); view(); return true; }
  return false;
});
// There is one page, so the address keeps nothing but the station: anything after a question mark is read once and taken off.
// Only ?tv stays, for a TV that does not say it is one, as it is needed after a refresh too.
const extra = new URLSearchParams(window.came?.search ?? location.search), byCar = extra.has('car');
const around = shell({ ua: navigator.userAgent, referrer: document.referrer }, apps.now);
{ const seat = tv ? 'tv' : /\b(Tesla|QtCarBrowser|Automotive|AAOS|MBUX)\b/i.test(navigator.userAgent) ? 'car' : !matchMedia('(pointer:coarse)').matches ? 'computer' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
  totals.did('device', seat); totals.did('language', lang); totals.did('app', around.app ? around.app + ' app' : matchMedia('(display-mode: standalone)').matches ? 'home screen' : 'website');
  const USED = { favourite: '.heart,#fav', random: '#skip,#dice', genres: '#families button,#styles button', 'sleep timer': '#nap button', equalizer: '#presets button', cast: '#cast', 'full screen': '[data-full]', 'car mode': '#car', 'find song': '#seek a', 'share favourites': '#share', 'app page': '#app-in,#newer' };
  document.addEventListener('click', (e) => { const m = e.target.closest?.('[data-moment]'); if (m) totals.did('moment', m.dataset.moment); for (const k in USED) if (e.target.closest?.(USED[k])) totals.did('feature', k); }, true);
  document.addEventListener('input', (e) => { const k = e.target.id === 'q' ? 'search' : e.target.id === 'place' ? 'country' : e.target.closest?.('#eq') ? 'equalizer' : e.target.dataset?.tongue !== undefined ? 'language' : ''; if (k) totals.did('feature', k); }, true);
  setTimeout(() => totals.flush(), 6000); }
$('app-in').hidden = tv || !!around.app || matchMedia('(display-mode: standalone)').matches;
$('newer').hidden = !around.old; const newer = $('newer'); words(() => { newer.children[1].textContent = t.newer; newer.children[2].textContent = t.newer2; }); if (!around.old) newer.remove();
if (location.search && !window.came) history.replaceState(null, '', location.pathname + (extra.has('tv') ? '?tv' : '') + location.hash);
function begin() {
  const shared = window.came?.hash ?? location.hash, asked = shared.slice(1), h = byId.has(asked) || /^(w-[0-9a-f-]{36}|~[a-z0-9-]+)$/.test(asked) ? asked : '', last = keep.get('last'), known = [h, last].find((id) => byId.has(id));
  home = keep.get('homeland') ?? here; speak(); setPlace(keep.get('land') ?? (here || 'world'), true); places(); setNap(0); tuneTo({}, true); past();
  newcomer = land !== 'LT' && !h && !last;
  if (!newcomer) { pick(known ?? 'm1'); if (h === cur && h !== last) keep.set('lastAt', Date.now()); }
  const wanted = h && !byId.has(h) ? open(h) : null;
  if (byCar || keep.get('car')) drive(true);
  else if (keep.get('car') === undefined) inCar().then((yes) => { if (yes && !car) drive(true, true); }); // leaving car mode by hand is remembered too
  if (wanted) wanted.finally(greet); else greet();
  // Stations remembered as Afghan before wrong labels were caught are looked up again.
  for (const s of byId.values()) if (s.cc === 'AF') globe.one(s.id).then((x) => { if (x && x.cc !== s.cc) { Object.assign(s, x); remember(); fill(); if (s.id === cur) paint(); } }, () => {});
  document.body.classList.add('ready'); handset.ready(); loadSongs(); if (!linked(shared)) share.look(0); if (tv && !car) $('play').focus();
  globe.countries().then(places, () => {});
  new ResizeObserver(() => { sheet.lay(); stops(); paint(); }).observe($('tuner'));
  const vv = window.visualViewport; // keep the page above an on-screen keyboard
  vv?.addEventListener('resize', () => { $('app').style.height = vv.scale === 1 ? vv.height + 'px' : ''; scrollTo(0, 0); });
}
// Extensions sometimes hide parts of a page by mistake. Without the player nothing makes sense, so say it, with the cause.
function check() {
  const box = $('tuner'), css = box && getComputedStyle(box), off = !box || css.display === 'none' || !box.offsetWidth || box.offsetHeight < 40;
  $('blocked').hidden = !off;
  if (off) $('blocked').textContent = `${t.blocked} (${!box ? 'removed' : [css.display, css.position, box.offsetWidth + 'x' + box.offsetHeight, box.getAttribute('style')].filter(Boolean).join(', ')})`;
}
for (const ms of [1500, 5000]) setTimeout(check, ms);
document.fonts.load('800 40px "Anybody Variable"', 'Žį').then(begin, begin);
if (!SNAP && import.meta.env.PROD) navigator.serviceWorker?.register(import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'sw.js').then(async () => { // the parts this visit used, the language among them, are kept for opening offline (the box is named in sw.js)
  const box = await caches.open('eteris-3'); for (const { name } of performance.getEntriesByType('resource')) if (name.startsWith(location.origin) && name.includes('/_astro/') && !(await box.match(name))) await box.add(name);
}).catch(() => {});
