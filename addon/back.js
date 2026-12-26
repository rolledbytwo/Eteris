// The button wears the colours of the station that plays, and says what it is.
import { wish } from './ask.js';
const HINT = ['Eteris', chrome.i18n.getMessage('hint') || 'One click plays and stops, two clicks open the player'].join('\n'); // under the mouse
const E = 'M2 5h7v2h-4v2h3v2h-3v2h4v2h-7zM10 9h1v-1h1v-1h1v1h1v1h1v1h-1v1h-1v1h-1v-1h-1v-1h-1zM12 9v1h1v-1z';
function icon(size, bg, ink) {
  const g = new OffscreenCanvas(size, size).getContext('2d'); g.scale(size / 16, size / 16);
  g.strokeStyle = bg; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(9.5, 4.5); g.lineTo(13.2, 0.8); g.stroke();
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 4, 16, 12, 2); g.fill(); g.fillStyle = ink; g.fill(new Path2D(E)); return g.getImageData(0, 0, size, size);
}
chrome.runtime.onMessage.addListener((m) => {
  if (m?.to === 'site') { tell({ ask: true }); return; }
  if (m?.to !== 'all') return; const on = m.s && (m.state === 'live' || m.state === 'load'), [bg, ink] = on ? [m.s.bg, m.s.ink] : ['#a63a33', '#fbeadd'];
  if (on && !was) tell({ playing: true }); was = !!on;
  chrome.action.setIcon({ imageData: { 16: icon(16, bg, ink), 32: icon(32, bg, ink) } });
  chrome.action.setTitle({ title: on ? [m.s.name, m.song && `${m.song.title} · ${m.song.artist}`].filter(Boolean).join('\n') : HINT });
  chrome.action.setBadgeText({ text: m.state === 'dead' ? '!' : '' }); // with the player closed nothing else would say it
});
// The site, when it is open in this browser: the same favourites, and only one of the two plays.
const site = new Set(), tell = (m) => { for (const p of site) try { p.postMessage(m); } catch { site.delete(p); } };
chrome.runtime.onConnectExternal.addListener((p) => {
  if (!p.sender?.url?.startsWith('https://rolledbytwo.github.io/Eteris/')) { p.disconnect(); return; }
  site.add(p); p.onDisconnect.addListener(() => site.delete(p));
  p.onMessage.addListener(async (m) => { if (m.playing) wish({ do: 'stop' }, false); if (m.hearts) { const r = await wish({ do: 'hearts', hearts: m.hearts, stations: m.stations, link: m.link }); if (r?.hearts) try { p.postMessage(r); } catch {} } });
});
let was = false;
chrome.commands.onCommand.addListener((c) => { wish({ do: c }); });

// One click plays or stops, two clicks open the player. Until something was played there is nothing to play, so the first click opens it.
chrome.action.getTitle({}).then((x) => { if (x === 'Eteris') chrome.action.setTitle({ title: HINT }); });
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
chrome.runtime.onInstalled.addListener(() => { chrome.contextMenus.removeAll(() => { for (const [id, or] of [['open', 'Open Eteris'], ['next', 'Next station'], ['random', 'Random station']]) chrome.contextMenus.create({ id, title: chrome.i18n.getMessage(id) || or, contexts: ['action'] }); }); });
chrome.contextMenus.onClicked.addListener(({ menuItemId }) => { if (menuItemId === 'open') show(); else wish({ do: menuItemId }); });
