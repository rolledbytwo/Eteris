// The button wears the colours of the station that plays, and says what it is.
import { wish } from './ask.js';
import { runs } from '../src/scripts/beside.js';
// Words in the language chosen in the player, kept for the next start. Until then those of the browser.
let words = Object.fromEntries(Object.entries({ open: 'Open Eteris', next: 'Next station', random: 'Random station', hint: 'One click plays and stops, two clicks open the player' }).map(([k, or]) => [k, chrome.i18n.getMessage(k) || or]));
const hint = () => ['Eteris', words.hint].join('\n'); // under the mouse
const known = caches.match('https://eteris.words/', { cacheName: 'words' }).then((r) => r?.json()).then((x) => { if (x) words = x; }).catch(() => {});
async function learn(x) {
  await known; if (JSON.stringify(x) === JSON.stringify(words)) return; const old = hint(); words = x;
  await (await caches.open('words')).put('https://eteris.words/', Response.json(x)); if (await chrome.action.getTitle({}) === old) chrome.action.setTitle({ title: hint() }); menus();
}
const E = 'M2 5h7v2h-4v2h3v2h-3v2h4v2h-7zM10 9h1v-1h1v-1h1v1h1v1h1v1h-1v1h-1v1h-1v-1h-1v-1h-1zM12 9v1h1v-1z';
function icon(size, bg, ink) {
  const g = new OffscreenCanvas(size, size).getContext('2d'); g.scale(size / 16, size / 16);
  g.strokeStyle = bg; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(9.5, 4.5); g.lineTo(13.2, 0.8); g.stroke();
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 4, 16, 12, 2); g.fill(); g.fillStyle = ink; g.fill(new Path2D(E)); return g.getImageData(0, 0, size, size);
}
// Two places can play: the page nobody sees here (mine), and the site when it is open in this browser. Together they are one radio:
// the one started last sounds, and what the site plays is shown and stopped from here as well.
const site = new Map(); let mine = null, was = '';
const tell = (m) => { for (const p of site.keys()) send(p, m); }, send = (p, m) => { try { p.postMessage(m); } catch { site.delete(p); } };
const port = () => [...site].filter(([, x]) => runs(x)).sort((a, b) => b[1].since - a[1].since)[0]?.[0], there = () => site.get(port()) ?? null;
const inform = async () => { mine ??= await wish({ do: 'hello' }, false) ?? null; chrome.runtime.sendMessage({ to: 'popup', there: there() }).catch(() => {}); dress(); };
function dress() {
  const m = runs(mine) ? mine : there() ?? mine ?? {}, on = m.s && runs(m);
  if (m.s) chrome.action.setIcon({ imageData: { 16: icon(16, m.s.bg, m.s.ink), 32: icon(32, m.s.bg, m.s.ink) } }); // also while it is silent, like the sign on the site
  chrome.action.setTitle({ title: on ? [m.s.name, m.song && `${m.song.title} · ${m.song.artist}`].filter(Boolean).join('\n') : hint() });
  chrome.action.setBadgeText({ text: m.state === 'dead' ? '!' : '' }); // with the player closed nothing else would say it
}
chrome.runtime.onMessage.addListener((m, _, answer) => {
  if (m?.to === 'site') { tell({ ask: true }); return; }
  if (m?.to === 'back') {
    const p = port(); if (m.words) learn(m.words);
    if (m.do === 'hello') answer(there());
    if (p && m.do === 'rest') send(p, { stop: true });
    if (p && m.do === 'vol') send(p, { vol: m.v });
    if (p && m.do === 'go') { const { id, windowId } = p.sender.tab; chrome.tabs.update(id, { active: true }); chrome.windows.update(windowId, { focused: true }); }
    return;
  }
  if (m?.to !== 'all') return; mine = m; const on = m.s && runs(m), k = on ? m.s.id + m.since : '';
  if (on) tell({ now: { state: m.state, since: m.since }, ...(k !== was ? { playing: true, tuned: { s: m.s, at: m.at } } : {}) }); else tell({ now: { state: 'off', since: 0 } });
  was = k; dress();
});
// A page opened before the last update of the site does not say what it plays: it is loaded anew, by itself. At most once in ten minutes, should the site ever be the older one.
async function renew(p) {
  const box = await caches.open('renewed'), key = 'https://eteris.renewed/' + p.sender.tab?.id, at = await (await box.match(key))?.json(); if (!p.sender.tab || Date.now() - at < 600000) return false;
  await box.put(key, Response.json(Date.now())); await chrome.tabs.reload(p.sender.tab.id).catch(() => {}); return true;
}
// A new day in the browser: the button in the colours of the station from last time
chrome.runtime.onStartup.addListener(async () => { mine ??= await wish({ do: 'hello' }) ?? null; dress(); });
chrome.runtime.onConnectExternal.addListener((p) => {
  if (!p.sender?.url?.startsWith('https://rolledbytwo.github.io/Eteris/')) { p.disconnect(); return; }
  site.set(p, { state: 'off', since: 0 }); p.onDisconnect.addListener(() => { site.delete(p); inform(); });
  p.onMessage.addListener(async (m) => {
    if (m.rest) wish({ do: 'stop' }, false);
    if (m.now && site.has(p)) {
      const x = { ...m.now, s: m.tuned?.s ?? site.get(p).s }; site.set(p, x);
      if (runs(x)) {
        const other = [...site].find(([q, y]) => q !== p && runs(y)); if (other) send(other[1].since < x.since ? other[0] : p, { stop: true }); // two tabs of the site
        const r = await wish({ do: 'yield', since: x.since }, false); if (runs(r)) send(p, { now: { state: r.state, since: r.since }, tuned: { s: r.s, at: r.at } });
      }
      inform();
    } else if (!m.now && (m.hearts || m.playing)) { if (await renew(p)) return; if (m.playing) await wish({ do: 'stop' }, false); }
    if (m.hearts) { const r = await wish({ do: 'hearts', hearts: m.hearts, stations: m.stations, link: m.link, tuned: m.tuned }); if (r?.hearts) { mine ??= { ...r.now, s: r.tuned.s }; dress(); send(p, r); } }
  });
});
chrome.commands.onCommand.addListener((c) => { if (c === 'toggle' && port()) send(port(), { stop: true }); else wish({ do: c }); });

// One click plays or stops, two clicks open the player. Until something was played there is nothing to play, so the first click opens it.
known.then(() => chrome.action.getTitle({})).then((x) => { if (x === 'Eteris') chrome.action.setTitle({ title: hint() }); });
const bare = () => chrome.action.setPopup({ popup: '' }); bare();
// Chrome opens the player only while it is set as the popup, so it is set for that moment. Should that fail, it comes in a small window: nobody is locked out.
async function show() {
  await chrome.action.setPopup({ popup: 'popup.html' });
  try { await chrome.action.openPopup(); } catch { await chrome.windows.create({ url: 'popup.html', type: 'popup', width: 396, height: 640 }); }
  await bare();
}
const toggle = async () => { if (port()) { send(port(), { stop: true }); return; } const r = await wish({ do: 'toggle' }); if (r && !r.s) show(); };
let second;
chrome.action.onClicked.addListener(async () => {
  if (second) { clearTimeout(second); second = null; show(); return; }
  second = setTimeout(() => { second = null; toggle(); }, 350);
  if (port()) return; if (!await caches.has('played') || await chrome.action.getBadgeText({}) === '!') { if (second) { clearTimeout(second); second = null; show(); } } // or when the station does not answer: there is another to pick
});
// The right button: only what a click does not do.
const menus = () => chrome.contextMenus.removeAll(() => { for (const id of ['open', 'next', 'random']) chrome.contextMenus.create({ id, title: words[id], contexts: ['action'] }, () => chrome.runtime.lastError); });
chrome.runtime.onInstalled.addListener(() => known.then(menus));
chrome.contextMenus.onClicked.addListener(({ menuItemId }) => { if (menuItemId === 'open') show(); else wish({ do: menuItemId }); });
