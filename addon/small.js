// The small player: what plays on top, then a search, the favourites and the moments. A tap plays, and it plays on when this closes.
import { here, t, called, lang, phrase } from '../src/scripts/words.js';
import { arrows, stretch } from '../src/scripts/face.js';
import { band, weave } from '../src/scripts/weave.js';
import * as globe from '../src/scripts/world.js';
import stations from '../src/data/stations.json';
import moments from '../src/data/moments.json';
import { blockedKept } from '../src/data/blocked.js';
import * as keep from './keep.js';
import { wish } from './ask.js';
import { LINK, sharing } from '../src/scripts/share.js';

const SITE = 'https://rolledbytwo.github.io/Eteris/';
const $ = (id) => document.getElementById(id), make = (tag, text, more = {}) => Object.assign(document.createElement(tag), { textContent: text ?? '' }, more);
const about = (s) => (s.cc === undefined && lang !== 'lt' && s.en ? phrase(s.en) : s.about);
let favs = keep.get('favs', []).filter((s) => !blockedKept(s)), now = { s: null, state: 'off' }, moment = keep.get('moment', null);
const on = () => now.state === 'live' || now.state === 'load';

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
const take = (x) => { if (x?.state) { now = x; paint(); } };
chrome.runtime.onMessage.addListener((m) => { if (m?.to === 'all') take(m); });
const ask = async (m) => take(await wish(m));
function pick(s, queue, of = null, spare = 0) {
  moment = of; keep.set('moment', of); keep.set('queue', queue); now = { s, state: 'load', song: null }; paint(); ask({ do: 'pick', s, queue, spare });
}
const toggle = () => { if (!now.s) { enter(moments.do[0]); return; } now = { ...now, state: on() ? 'off' : 'load' }; paint(); ask({ do: now.state === 'load' ? 'play' : 'stop' }); };
const hop = (by) => { if (keep.get('queue', []).length) ask({ do: by }); };
$('play').onclick = $('name').onclick = toggle; $('prev').onclick = () => hop('prev'); $('next').onclick = () => hop('next'); arrows($('prev'), $('next'));
$('vol').value = keep.get('vol', 0.8); const knob = () => $('vol').style.setProperty('--v', $('vol').value); knob();
$('vol').oninput = () => { knob(); keep.set('vol', +$('vol').value); if (on()) wish({ do: 'vol', v: +$('vol').value }, false); };
$('fav').onclick = () => { const s = now.s; const had = favs.some((x) => x.id === s.id); favs = had ? favs.filter((x) => x.id !== s.id) : [...favs, s]; keep.set('favs', favs); share.mark(s.id, !had); drawMine(); paint(); };
$('site').onclick = () => { if (on()) wish({ do: 'stop' }, false); chrome.tabs.create({ url: SITE + (now.s ? `#${now.s.id}` : '') }); window.close(); }; // it goes on there, so not here too

/* Lists */
const row = (queue) => (s) => { const b = make('button', '', { onclick: () => pick(s, queue) }); b.dataset.id = s.id; b.append(make('b', s.name), make('span', s.cc === undefined || s.cc === here ? about(s) : `${globe.landName(s.cc || globe.OTHER)}, ${about(s)}`)); const li = make('li'); li.append(b); return li; };
function drawMine() { $('mine').replaceChildren(...favs.map(row(favs))); $('mine-h').hidden = !favs.length; $('mine-t').hidden = !!query(); $('mine').hidden = !!query(); }
const query = () => $('hunt').value.trim();
let ticket = 0, timer;
$('hunt').oninput = () => {
  const q = query(), me = ++ticket; clearTimeout(timer); document.querySelector('main').scrollTop = 0; $('moments').hidden = !!q; drawMine(); $('note').textContent = ''; if (!q) { $('list').replaceChildren(); paint(); return; }
  const p = globe.plain(q), own = stations.filter((s) => globe.plain(s.name).includes(p)), show = (l) => { $('list').replaceChildren(...l.map(row(l))); paint(); };
  show(own); $('note').textContent = t.busy;
  timer = setTimeout(async () => {
    try { const far = (await globe.search(q)).filter((s) => !own.some((x) => x.id === s.id)).slice(0, 60); if (me !== ticket) return; show([...own, ...far]); $('note').textContent = own.length || far.length ? '' : t.none; }
    catch { if (me === ticket) $('note').textContent = t.off; }
  }, 350);
};
$('hunt').onkeydown = (e) => { if (e.key === 'Enter') $('list').querySelector('button')?.click(); if (e.key === 'Escape' && query()) { e.preventDefault(); $('hunt').value = ''; $('hunt').oninput(); } };

/* The same favourites as on the phone or the site: the site has the square to scan and the question, so it opens there */
const share = sharing(keep, () => favs.map((s) => s.id), async (on, off) => {
  const far = on.filter((id) => id.startsWith('w-')), found = [...stations]; for (let i = 0; i < far.length; i += 60) found.push(...await globe.some(far.slice(i, i + 60)).catch(() => []));
  const fresh = on.map((id) => found.find((s) => s.id === id)).filter((s) => s && !blockedKept(s) && !favs.some((x) => x.id === s.id));
  favs = [...favs.filter((s) => !off.includes(s.id)), ...fresh]; keep.set('favs', favs); drawMine(); paint();
});
$('same').textContent = t.share; $('same').onclick = async () => { $('same').disabled = true; try { const key = await share.open(); chrome.tabs.create({ url: LINK + key }); window.close(); } catch { $('note').textContent = t.shareOff; $('same').disabled = false; } };

/* What a click on the button does */
{ const [b, small] = $('one').children; b.textContent = t.oneClick; small.textContent = t.oneClick2; }
const picked = (await chrome.storage.local.get('oneClick')).oneClick; $('one').setAttribute('aria-checked', picked === true);
// Right under the search until it was tried, or seen a few times: at the bottom nobody finds it. After that it keeps out of the way down there.
if (picked === undefined && keep.get('oneSeen', 0) < 8) { keep.set('oneSeen', keep.get('oneSeen', 0) + 1); document.querySelector('main header').after($('one')); }
$('one').onclick = () => { const on = $('one').getAttribute('aria-checked') !== 'true'; $('one').setAttribute('aria-checked', on); chrome.storage.local.set({ oneClick: on }); };

/* Moments, picked by hand in data/moments.json */
const pools = {}, pool = (box) => (pools[box] ??= globe.some([...new Set(moments[box].flatMap((m) => m.stations.map((x) => x.id)))].filter((id) => id.startsWith('w-'))).catch((e) => { delete pools[box]; throw e; }));
async function enter(m) {
  if (m.id === moment && now.s && on()) return;
  const me = ++ticket, box = Object.keys(moments).find((k) => moments[k].includes(m)), dig = box === 'dig';
  try {
    const got = await pool(box); if (me !== ticket) return;
    const has = new Map([...stations, ...got].map((s) => [s.id, s])), kept = (x) => favs.some((s) => s.id === x.id), ours = (x) => !x.id.startsWith('w-');
    const all = (dig ? m.stations : [...m.stations].sort((a, b) => kept(b) - kept(a) || (here === 'LT' ? ours(b) - ours(a) : ours(a) - ours(b)))).filter((x) => has.has(x.id))
      .map((x) => ({ ...has.get(x.id), ...(x.name ? { name: x.name } : {}), ...(x.en ? { about: called(x) } : {}), ...(m.id === 'sleep' ? { bg: '#14213a', ink: '#d9cdb4' } : {}) }));
    if (!all.length) throw 0;
    const last = keep.get('lastIn', {})[m.id], left = all.filter((s) => s.id !== last), s = dig ? left[Math.floor(Math.random() * left.length)] ?? all[0] : all.find((x) => x.id === last) ?? all[0];
    $('note').textContent = ''; pick(s, all, m.id, 4);
  } catch { if (me === ticket) $('note').textContent = t.off; }
}
for (const [id, all] of [['doing', moments.do], ['digging', moments.dig], ['going', moments.go]]) $(id).replaceChildren(...all.map((m) => {
  const b = make('button', '', { onclick: () => enter(m) }), cloth = document.createElement('canvas'), i = make('i');
  band(cloth, m.id + 'x', 'transparent', '#000', 144); i.style.setProperty('--cloth', `url(${cloth.toDataURL()})`);
  b.dataset.moment = m.id; b.append(make('b', called(m)), i, make('span')); const li = make('li'); li.append(b); return li;
}));

/* Words, then what plays already, else what played last */
$('do-h').textContent = t.moments; $('go-h').textContent = t.go; $('mine-h').textContent = t.favs; $('hunt').placeholder = t.search; $('hunt').setAttribute('aria-label', t.search);
for (const [id, text] of [['prev', t.prev], ['next', t.next], ['fav', t.fav], ['vol', t.volume ?? 'Volume'], ['site', 'Eteris']]) $(id).setAttribute('aria-label', text);
now = { s: keep.get('last', null), state: 'off' }; if (now.s && blockedKept(now.s)) now.s = null; drawMine();
await Promise.race([document.fonts.load('850 40px "Anybody Variable"', 'Eteris'), new Promise((r) => setTimeout(r, 400))]);
paint(); document.body.classList.add('ready'); document.fonts.ready.then(() => { shown = ''; paint(); });
const playing = await wish({ do: 'hello' }, false); if (playing) take(playing); else chrome.runtime.sendMessage({ to: 'all', state: 'off', s: null }).catch(() => {}); // the button takes its own colours back
share.look(0);
