// The small player: what plays on top, then a search, the favourites and the moments. A tap plays, and it plays on when this closes.
import { here, t, called, lang, phrase, short, tongues } from '../src/scripts/words.js';
import { arrows, stretch } from '../src/scripts/face.js';
import { band, weave } from '../src/scripts/weave.js';
import * as globe from '../src/scripts/world.js';
import stations from '../src/data/stations.json';
import menu from '../pc/words.json';
import moments from '../src/data/moments.json';
import { blockedKept } from '../src/data/blocked.js';
import * as keep from './keep.js';
import { wish } from './ask.js';
import { stationsOf } from './room.js';
import { sharing } from '../src/scripts/share.js';
import { hearts, runs } from '../src/scripts/beside.js';
import { roll, rollRow } from '../src/scripts/roll.js';

const SITE = 'https://rolledbytwo.github.io/Eteris/';
const $ = (id) => document.getElementById(id), make = (tag, text, more = {}) => Object.assign(document.createElement(tag), { textContent: text ?? '' }, more);
const about = (s) => (s.cc === undefined && lang !== 'lt' && s.en ? phrase(s.en) : s.about);
let favs = keep.get('favs', []).filter((s) => !blockedKept(s)), now = { s: null, state: 'off' }, moment = keep.get('moment', null);
const on = () => runs(now);
// What plays here and what the site in this browser plays: shown is the one started last
let mine = now, there = null; const sift = () => { now = runs(there) && !(runs(mine) && mine.since > there.since) ? there : mine; }, back = (m) => chrome.runtime.sendMessage({ to: 'back', ...m }).catch(() => {});

/* What plays */
let shown = '';
function paint() {
  const s = now.s, bg = s?.bg ?? '#a63a33', ink = s?.ink ?? '#fbeadd', name = s?.name ?? 'Eteris';
  document.body.dataset.sound = now.state; const root = document.documentElement.style; root.setProperty('--bg', bg); root.setProperty('--ink', ink);
  if (shown !== name + s?.id) {
    shown = name + s?.id; const { H } = weave($('weave'), s?.id ?? 'eteris', bg, ink, 1, 90); $('weave').style.cssText = `width:100%;--loop:${(-H * $('weave').parentNode.clientWidth) / 17}px`; stretch($('name'), name);
  }
  const p = $('line'), g = now.song; p.replaceChildren();
  const add = (tag, text) => text && p.append(make(tag, text));
  if (!s) add('b', t.abroad); else if (now.state === 'dead') { add('b', t.dead); add('span', t.dead2); }
  else if (now.state === 'load') { add('b', about(s)); add('span', now.lost ? t.lost : t.load); }
  else if (g && on()) { add('b', g.title); add('span', g.artist); } else add('b', about(s));
  $('play').setAttribute('aria-label', on() ? t.stop : t.play); $('fav').hidden = !s; $('site').lastElementChild.hidden = !s; $('fav').setAttribute('aria-pressed', favs.some((x) => x.id === s?.id)); $('fav').title = favs.some((x) => x.id === s?.id) ? t.kept : t.keepIt;
  for (const b of document.querySelectorAll('[data-moment]')) { const it = b.dataset.moment === moment && !!s && keep.get('queue', []).some((x) => x.id === s.id); b.setAttribute('aria-current', it); b.lastElementChild.textContent = it ? s.name : ''; }
  for (const b of document.querySelectorAll('main [data-id]')) b.setAttribute('aria-current', b.dataset.id === s?.id);
}
const take = (x) => { if (x?.state) { mine = x; sift(); moment = keep.get('moment', null); paint(); } };
chrome.runtime.onMessage.addListener((m) => { if (m?.to === 'all') take(m); if (m?.to === 'popup' && 'there' in m) { there = m.there; sift(); paint(); } else if (m?.to === 'popup') { favs = keep.get('favs', []); drawMine(); paint(); } });
// The site in this browser hears of a heart at once
const book = hearts(keep, () => keep.get('favs', []).map((s) => s.id)), nearby = () => chrome.runtime.sendMessage({ to: 'site' }).catch(() => {});
const ask = async (m) => take(await wish(m));
function pick(s, queue, of = null, spare = 0) {
  played(); moment = of; keep.set('moment', of); if (of) keep.set('lastIn', { ...keep.get('lastIn', {}), [of]: s.id }); keep.set('queue', queue); mine = { s, state: 'load', song: null, since: Date.now() }; sift(); paint(); ask({ do: 'pick', s, queue, spare });
}
const toggle = () => { if (!now.s) { enter(moments.do[0]); return; } if (now === there) { mine = { ...mine, s: now.s, state: 'off' }; there = null; sift(); paint(); back({ do: 'rest' }); return; } mine = { ...mine, state: on() ? 'off' : 'load', since: Date.now() }; sift(); paint(); ask({ do: now.state === 'load' ? 'play' : 'stop' }); };
const hop = (by) => { if (by === 'next' || keep.get('queue', []).length) ask({ do: by }); };
$('play').onclick = $('name').onclick = toggle; $('prev').onclick = () => hop('prev'); $('next').onclick = () => hop('next'); arrows($('prev'), $('next'));
$('vol').value = keep.get('vol', 0.8); const knob = () => { const v = +$('vol').value; $('vol').style.setProperty('--v', v ? (Math.max(1, Math.round(v * 8)) * 4 - 0.5) / 31 : 0); }; knob(); // whole bars
$('vol').oninput = () => { knob(); keep.set('vol', +$('vol').value); if (now === there) back({ do: 'vol', v: +$('vol').value }); else if (on()) wish({ do: 'vol', v: +$('vol').value }, false); };
$('fav').onclick = () => { const s = now.s; const had = favs.some((x) => x.id === s.id); favs = had ? favs.filter((x) => x.id !== s.id) : [...favs, s]; keep.set('favs', favs); share.mark(s.id, !had); book.mark(s.id, !had); nearby(); drawMine(); paint(); };
$('site').onclick = () => { if (now === there) { back({ do: 'go' }); window.close(); return; } if (on()) wish({ do: 'stop' }, false); chrome.tabs.create({ url: SITE + (now.s ? `#${now.s.id}` : '') }); window.close(); }; // it goes on there, so not here too

/* Lists */
const row = (queue, of = null) => (s) => { const b = make('button', '', { onclick: () => pick(s, queue, of) }); b.dataset.id = s.id; b.append(make('b', s.name), make('span', s.cc === undefined || s.cc === here || (land && s.cc === land) ? about(s) : `${globe.landName(s.cc || globe.OTHER)}, ${about(s)}`)); const li = make('li'); li.append(b); return li; };
function drawMine() { $('mine').replaceChildren(...favs.map(row(favs))); $('mine-h').hidden = !favs.length || !!query() || !!room;  $('mine').hidden = !!query() || !!room; }
const query = () => $('hunt').value.trim();
let ticket = 0, timer;
$('hunt').oninput = () => {
  const q = query(), me = ++ticket; clearTimeout(timer); document.querySelector('main').scrollTop = 0; room = null; $('inside').hidden = $('more').hidden = true; $('moments').hidden = !!q; drawMine(); $('note').textContent = ''; if (!q) { $('list').replaceChildren(); paint(); if (land) openLand(); return; }
  const p = globe.plain(q), own = stations.filter((s) => globe.plain(s.name).includes(p)), first = land && land !== 'LT' ? land : '', // the chosen country goes first
    sorted = (l) => (first ? [...l].sort((a, b) => ((b.cc ?? 'LT') === first) - ((a.cc ?? 'LT') === first)) : l), show = (l) => { $('list').replaceChildren(...l.map(row(l))); paint(); };
  show(own); $('note').textContent = t.busy;
  timer = setTimeout(async () => {
    try { const far = (await globe.search(q)).filter((s) => !own.some((x) => x.id === s.id)).slice(0, 60); if (me !== ticket) return; show(sorted([...own, ...far])); $('note').textContent = own.length || far.length ? '' : t.none; }
    catch { if (me === ticket) $('note').textContent = t.off; }
  }, 350);
};
$('hunt').onkeydown = (e) => { if (e.key === 'Enter') $('list').querySelector('button')?.click(); if (e.key === 'Escape' && query()) { e.preventDefault(); $('hunt').value = ''; $('hunt').oninput(); } };

/* The same favourites as on the other devices, when the site in this browser is linked to them */
const share = sharing(keep, () => favs.map((s) => s.id), async (on, off) => {
  const far = on.filter((id) => id.startsWith('w-')), found = [...stations]; for (let i = 0; i < far.length; i += 60) found.push(...await globe.some(far.slice(i, i + 60)).catch(() => []));
  const fresh = on.map((id) => found.find((s) => s.id === id)).filter((s) => s && !blockedKept(s) && !favs.some((x) => x.id === s.id));
  favs = [...favs.filter((s) => !off.includes(s.id)), ...fresh]; keep.set('favs', favs); for (const id of off) book.mark(id, false); nearby(); drawMine(); paint();
});

const played = () => caches.open('played').catch(() => {}); if (keep.get('last', null)) played(); // tells the button that a click can play

/* Moments, picked by hand in data/moments.json */
let room = null, menuAt = 0; const main = document.querySelector('main');
/** Opens the list of a moment, or closes it again. */
function unfold(m, all) {
  if (m && !room) menuAt = main.scrollTop; const was = room; room = m; $('inside').hidden = !m; $('moments').hidden = !!m; $('list').replaceChildren(...(m ? all.map(row(all, m.name ? null : m.id)) : [])); drawMine(); paint();
  if (m) $('back').lastElementChild.textContent = m.name ?? called(m); main.scrollTop = m ? 0 : menuAt; (m ? $('back') : document.querySelector(`[data-moment="${was.id}"]`))?.focus({ preventScroll: true });
}
$('back').onclick = () => { ticket++; setLand(''); $('more').hidden = true; $('note').textContent = ''; unfold(null); };
// One click plays a moment and opens its stations, to pick another.
async function enter(m) {
  setLand(''); const me = ++ticket, dig = moments.dig.includes(m), on1 = m.id === moment && now.s && on();
  try {
    const all = await stationsOf(m); if (me !== ticket) return; $('note').textContent = '';
    if (!on1 || !all.some((s) => s.id === now.s.id)) {
      const last = keep.get('lastIn', {})[m.id], left = all.filter((s) => s.id !== last); pick(dig ? left[Math.floor(Math.random() * left.length)] ?? all[0] : all.find((x) => x.id === last) ?? all[0], all, m.id, 4);
    }
    unfold(m, all);
  } catch { if (me === ticket) $('note').textContent = t.off; }
}

/* A country: its stations open like those of a moment, most listened first */
let land = '', page = 0, stock = [];
function setLand(cc) { land = cc; $('place').value = cc || 'world'; const name = short[land] ?? $('place').selectedOptions[0]?.textContent ?? ''; $('place').previousElementSibling.textContent = name; $('place').parentElement.classList.toggle('thin', name.length > 9); }
async function openLand(next = 0) {
  const me = ++ticket, cc = land, at = main.scrollTop, m = { id: '', name: globe.landName(cc) }; page = next; $('more').hidden = true; if (!next) { stock = cc === 'LT' ? stations : []; unfold(m, stock); if (cc === 'LT') return; } $('note').textContent = t.busy;
  try {
    const got = await globe.browse(cc, null, next); if (me !== ticket) return; const old = new Set(stock.map((s) => s.id)); stock = [...stock, ...got.list.filter((s) => !old.has(s.id))];
    $('list').replaceChildren(...stock.map(row(stock))); paint(); if (next) main.scrollTop = at; $('note').textContent = stock.length ? '' : t.empty; $('more').hidden = !got.more;
  } catch { if (me === ticket) $('note').textContent = t.off; }
}
$('more').textContent = t.more; $('more').onclick = () => openLand(page + 1);
$('place').onchange = () => { const v = $('place').value; clearTimeout(timer); $('hunt').value = ''; $('moments').hidden = false; setLand(v === 'world' ? '' : v); if (land) openLand(); else $('back').onclick(); };
function places(codes) {
  const all = [...new Set(['LT', here, land, ...codes])].filter((c) => c && c !== globe.OTHER).sort((a, b) => globe.landName(a).localeCompare(globe.landName(b), lang));
  $('place').replaceChildren(make('option', t.world, { value: 'world' }), ...all.map((c) => make('option', globe.landName(c), { value: c })), make('option', t.other, { value: globe.OTHER })); setLand(land);
}
// Which countries have stations hardly changes: asked for once a week
{ const had = keep.get('lands', null); places(had?.all ?? []); if (!(Date.now() - had?.at < 7 * 864e5)) globe.countries().then((all) => { if (all.length) { keep.set('lands', { at: Date.now(), all }); places(all); } }, () => {}); }

/* The language. The menu of the right button and the words under the mouse follow it. */
$('tongue').append(...Object.entries(tongues).map(([k, own]) => make('option', own, { value: k, lang: k, selected: k === lang }))); $('tongue').nextElementSibling.textContent = lang.toUpperCase();
$('tongue').onchange = async () => { keep.set('lang', $('tongue').value); if (!runs(mine)) await chrome.offscreen.closeDocument().catch(() => {}); location.reload(); };
back({ words: { open: menu[lang][0], next: t.next, random: menu[lang][5], hint: t.oneClick } });

// In a country, one of its stations, else any of those picked by hand
$('dice').onclick = () => { const any = land && !query() ? stock.filter((s) => s.id !== now.s?.id && !(s.cc !== undefined && globe.shaky(s))) : []; if (any.length) pick(any[Math.floor(Math.random() * any.length)], stock, null, 4); else ask({ do: 'random' }); };
for (const [id, all] of [['doing', moments.do], ['digging', moments.dig], ['going', moments.go]]) $(id).replaceChildren(...all.map((m) => {
  const b = make('button', '', { onclick: () => enter(m) }), cloth = document.createElement('canvas'), i = make('i');
  band(cloth, m.id + 'x', 'transparent', '#000', 144); i.style.setProperty('--cloth', `url(${cloth.toDataURL()})`);
  b.dataset.moment = m.id; b.append(make('b', called(m)), i, make('span')); const li = make('li'); li.append(b); return li;
}));

/* Words, then what plays already, else what played last */
roll($('line')); for (const id of ['mine', 'list']) rollRow($(id));
$('do-h').textContent = t.moments; $('go-h').textContent = t.go; $('mine-h').textContent = t.favs; $('hunt').placeholder = t.search; $('hunt').setAttribute('aria-label', t.search);
for (const [id, text] of [['prev', t.prev], ['next', t.next], ['fav', t.fav], ['dice', `${t.skip1} ${t.skip2}`], ['vol', t.volume ?? 'Volume'], ['site', 'Eteris'], ['place', t.place], ['tongue', t.tongue]]) { $(id).setAttribute('aria-label', text); if (id !== 'vol') $(id).title = text; }
mine = now = { s: keep.get('last', null), state: 'off' }; if (now.s && blockedKept(now.s)) now.s = null; drawMine();
await Promise.race([document.fonts.load('850 40px "Anybody Variable"', 'Eteris'), new Promise((r) => setTimeout(r, 400))]);
paint(); document.body.classList.add('ready'); document.fonts.ready.then(() => { shown = ''; paint(); });
there = await back({ do: 'hello' }) ?? null; sift(); paint(); const playing = await wish({ do: 'hello' }, false); if (playing) take(playing); else chrome.runtime.sendMessage({ to: 'all', state: 'off', s: mine.s, since: 0 }).catch(() => {}); // nobody else would tell the button
share.look(0);
