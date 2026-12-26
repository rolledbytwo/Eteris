// The button wears the colours of the station that plays, and says what it is.
import { wish } from './ask.js';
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
chrome.runtime.onMessage.addListener((m) => {
  if (m?.to === 'site') { tell({ ask: true }); return; }
  if (m?.to === 'back') { learn(m.words); return; }
  if (m?.to !== 'all') return; const on = m.s && (m.state === 'live' || m.state === 'load'), [bg, ink] = on ? [m.s.bg, m.s.ink] : ['#a63a33', '#fbeadd'];
  if (on && was !== m.s.id) tell({ playing: true, tuned: { s: m.s, at: m.at } }); was = on ? m.s.id : '';
  chrome.action.setIcon({ imageData: { 16: icon(16, bg, ink), 32: icon(32, bg, ink) } });
  chrome.action.setTitle({ title: on ? [m.s.name, m.song && `${m.song.title} · ${m.song.artist}`].filter(Boolean).join('\n') : hint() });
  chrome.action.setBadgeText({ text: m.state === 'dead' ? '!' : '' }); // with the player closed nothing else would say it
});
// The site, when it is open in this browser: the same favourites and station, and only one of the two plays.
const site = new Set(), tell = (m) => { for (const p of site) try { p.postMessage(m); } catch { site.delete(p); } };
chrome.runtime.onConnectExternal.addListener((p) => {
  if (!p.sender?.url?.startsWith('https://rolledbytwo.github.io/Eteris/')) { p.disconnect(); return; }
  site.add(p); p.onDisconnect.addListener(() => site.delete(p));
  p.onMessage.addListener(async (m) => { if (m.playing) await wish({ do: 'stop' }, false); if (m.hearts) { const r = await wish({ do: 'hearts', hearts: m.hearts, stations: m.stations, link: m.link, tuned: m.tuned }); if (r?.hearts) try { p.postMessage(r); } catch {} } });
});
let was = '';
chrome.commands.onCommand.addListener((c) => { wish({ do: c }); });

// One click plays or stops, two clicks open the player. Until something was played there is nothing to play, so the first click opens it.
known.then(() => chrome.action.getTitle({})).then((x) => { if (x === 'Eteris') chrome.action.setTitle({ title: hint() }); });
const bare = () => chrome.action.setPopup({ popup: '' }); bare();
// Chrome opens the player only while it is set as the popup, so it is set for that moment. Should that fail, it comes in a small window: nobody is locked out.
async function show() {
  await chrome.action.setPopup({ popup: 'popup.html' });
  try { await chrome.action.openPopup(); } catch { await chrome.windows.create({ url: 'popup.html', type: 'popup', width: 396, height: 640 }); }
  await bare();
}
const toggle = async () => { const r = await wish({ do: 'toggle' }); if (r && !r.s) show(); };
let second;
chrome.action.onClicked.addListener(async () => {
  if (second) { clearTimeout(second); second = null; show(); return; }
  second = setTimeout(() => { second = null; toggle(); }, 350);
  if (!await caches.has('played') || await chrome.action.getBadgeText({}) === '!') { if (second) { clearTimeout(second); second = null; show(); } } // or when the station does not answer: there is another to pick
});
// The right button: only what a click does not do.
const menus = () => chrome.contextMenus.removeAll(() => { for (const id of ['open', 'next', 'random']) chrome.contextMenus.create({ id, title: words[id], contexts: ['action'] }, () => chrome.runtime.lastError); });
chrome.runtime.onInstalled.addListener(() => known.then(menus));
chrome.contextMenus.onClicked.addListener(({ menuItemId }) => { if (menuItemId === 'open') show(); else wish({ do: menuItemId }); });
