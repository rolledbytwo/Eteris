// The moving picture for a full screen. Nothing on it stays in one place, so it leaves no marks on a TV:
// the cloth flows and the words glide slowly from edge to edge.
import { weave } from './weave.js';
import { roll } from './roll.js';
const box = document.getElementById('show'), cloth = box.querySelector('canvas'), words = box.querySelector('div>div'), [top, name, song, artist] = words.children;
let clock = 0, was = '', onEnd = () => {};
roll(words, () => [song, artist]);
export const showing = () => box.open;

const split = (s, max) => s.split(' ').reduce((o, w) => { const l = o[o.length - 1]; if (l && (l + ' ' + w).length <= max) o[o.length - 1] = l + ' ' + w; else o.push(w); return o; }, []);
function place() {
  const W = innerWidth, H = innerHeight, lines = [...name.children];
  const cell = Math.max(5, Math.round(Math.max(W, H) / 150)), d = weave(cloth, box.dataset.id, box.dataset.bg, box.dataset.ink, Math.ceil(W / cell / 17), H / cell);
  cloth.style.width = d.W * cell + 'px'; cloth.style.height = cloth.height * cell + 'px'; box.style.setProperty('--loop', -d.H * cell + 'px');
  // Set like the poster: every line is stretched to the same width.
  const room = W * (W > H ? 0.52 : 0.84), wide = (l, w) => { l.style.fontStretch = w + '%'; return l.offsetWidth; };
  name.style.fontSize = '100px';
  const px = Math.min((room * 100) / Math.max(...lines.map((l) => wide(l, 84))), (H * 0.42) / (lines.length * 0.92));
  name.style.fontSize = px + 'px';
  for (const l of lines) {
    const a = wide(l, 50), b = wide(l, 100), c = wide(l, 150);
    l.style.fontStretch = Math.min(150, Math.max(50, room >= b ? 100 + (50 * (room - b)) / (c - b || 1) : 50 + (50 * (room - a)) / (b - a || 1))) + '%';
  }
  words.style.fontSize = Math.max(17, Math.min(px * 0.24, Math.min(W, H) * 0.045)) + 'px';
  words.style.width = room + 'px'; // whatever the song is called, the path stays the same and nothing jumps
  // How far the words may wander before they reach an edge.
  const edge = Math.min(W, H) * 0.05;
  box.style.setProperty('--x', Math.max(0, W - words.offsetWidth - 2 * edge) + 'px'); box.style.setProperty('--y', Math.max(0, H - words.offsetHeight - 2 * edge) + 'px'); box.style.setProperty('--edge', edge + 'px');
}
export function tell(s) {
  if (!box.open) return;
  Object.assign(box.dataset, { id: s.id, bg: s.bg, ink: s.ink }); box.style.setProperty('--bg', s.bg); box.style.setProperty('--ink', s.ink);
  time(); top.lastElementChild.textContent = s.place; song.textContent = s.song; artist.textContent = s.artist;
  if (was === s.id) return; was = s.id;
  name.replaceChildren(...split(s.name, s.name.length > 24 ? 14 : 10).map((l) => Object.assign(document.createElement('span'), { textContent: l })));
  name.setAttribute('aria-label', s.name); place();
}
function time() { top.firstElementChild.textContent = new Date().toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }); }
export async function open(s, full, end) {
  if (box.open) return;
  onEnd = end; was = '';
  if (full) try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {}
  box.showModal(); await document.fonts?.ready; tell(s);
  clock = setInterval(time, 5000);
}
export function close() { if (box.open) box.close(); }
box.addEventListener('close', () => { clearInterval(clock); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); onEnd(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) close(); });
addEventListener('resize', () => { if (box.open) place(); });
