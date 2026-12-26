// The player on a phone: a bar at the bottom that is pulled up, to a poster or to the whole screen.
// While it moves nothing is laid out again: finished layers only slide, stretch and fade, which any phone does smoothly.
// The cloth is one piece behind it. It shows as a belt along the top edge, unrolls from there, and comes closer the higher it is pulled.
import { bolt } from './weave.js';
import { bare, roll } from './roll.js';
const $ = (id) => document.getElementById(id), SLACK = 7, EDGE = 5, STIFF = 17, TILE = 68, BELT = 34; // a tile of cloth, and as it is in the belt
const phone = matchMedia('(max-width:599px) and (orientation:portrait)'), still = matchMedia('(prefers-reduced-motion:reduce)');
const app = $('app'), box = $('tuner'), cloth = $('weave'), plate = $('plate'), mini = $('mini'), fold = $('fold'), [grip, notch] = fold.children, name = $('name'), body = box.querySelector('.body'), main = document.querySelector('main'), run = box.querySelector('.run');
const top = [...body.querySelectorAll('.top>:not(#freq)')], row = body.querySelector('.top');
let used = false, laid = false, at = 'bar', h = 0, speed = 0, turn = 0, tell = () => {}, fitName = () => {}, woven = '';
let W = 0, H = 0, BAR = 78, HALF = 300; // sizes of the screen, read only when it changes
let S = { tall: 0, w: 1, n: 1 }; // what the poster is laid out for just now
const part = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))), mix = (a, b, k) => a + (b - a) * k;
export const active = () => used && phone.matches && !app.classList.contains('car');
const px = (a) => (a === 'bar' ? BAR : a === 'half' ? HALF : a === 'full' ? H : Math.max(HALF, Math.round(a * H)));
const beltAt = (v) => mix(BELT / 2, BELT, part(v, BAR, HALF)) + EDGE, tallAt = (v) => mix(HALF - BELT - EDGE, Math.min(480, H * 0.57), part(v, HALF, H)); // under the belt runs a line

function place(v) {
  h = v; const y = H - v, tall = tallAt(v), grown = tall - S.tall, edge = Math.max(beltAt(v), v - tall), k = part(v, BAR, HALF), up = part(v, HALF, H);
  const move = (e, x, z, more = '') => { e.style.transform = `translate3d(${x.toFixed(2)}px,${z.toFixed(2)}px,0)${more}`; };
  move(box, 0, y); move(plate, 0, edge); move(fold, 0, edge); move(mini, 0, edge);
  const belt = beltAt(v) - EDGE; grip.style.transform = `scaleY(${(belt / BELT).toFixed(4)})`; move(notch, 0, -belt / 2);
  cloth.style.scale = (v < HALF ? (beltAt(v) - EDGE) / TILE : mix(BELT / TILE, 2.4, up)).toFixed(4);
  mini.style.opacity = 1 - part(k, 0, 0.3); body.style.opacity = part(k, 0.12, 0.55); // one fades into the other
  move(body, 0, edge + grown); move(row, 0, -grown);
  move(name, 0, -grown / 2, ` scale(1,${Math.min(1.3, Math.max(0.7, (S.n + grown) / S.n)).toFixed(4)})`);
}
// Lays the poster out for a height, once, and remembers its sizes. The layers then stretch it from what is seen to there.
function layFor(v) {
  const tall = Math.round(tallAt(v)); if (S.tall === tall) return;
  box.style.setProperty('--body', tall + 'px'); S = { ...S, tall }; refit();
}
const seen = () => { const r = [...name.children].map((e) => e.getBoundingClientRect()); return { n: r.length, w: Math.max(1, ...r.map((x) => x.width)), h: r.length ? r.at(-1).bottom - r[0].top : 1 }; };
let glide = null;
function refit(draw = fitName) {
  const was = seen(), who = name.getAttribute('aria-label'); glide?.cancel(); name.style.transform = 'none'; draw(); S.w = name.clientWidth || 1; S.n = name.clientHeight || 1; place(h);
  if (!turn || still.matches || !was.n || who !== name.getAttribute('aria-label')) return;
  // The name goes from the size it was seen in to its new one, never in a jump.
  const now = seen(); glide = name.animate(was.n === now.n ? [{ scale: `${was.w / now.w} ${was.h / now.h}` }, { scale: '1 1' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.7,.2,1)' });
}
export function named(draw) { if (laid) refit(draw); else draw(); }
// Woven once for the whole screen, so pulling only moves it.
export function sash(id, bg, ink) {
  const key = [id, bg, ink, W, H].join(); if (key === woven || !W) return; woven = key;
  const d = bolt(cloth, id, bg, ink, W, H / 2); // in the bar it is seen at a quarter of its size
  cloth.style.width = cloth.width * 4 + 'px'; cloth.style.left = -1.5 * W + 'px'; cloth.style.transformOrigin = 2 * W + 'px 0'; cloth.style.height = cloth.height * 4 + 'px'; cloth.parentElement.style.setProperty('--loop', -d.W * 4 + 'px');
}
export function mind({ title, sub }) { // the bar's own words
  if (!used) return; const [b, s] = mini.querySelectorAll('b,span'); s.textContent = sub; if (b.textContent === title) return; b.textContent = title; squeeze();
}
function squeeze() { const b = mini.querySelector('b'); if (!b.clientWidth) return; bare(b); const r = document.createRange(); r.selectNodeContents(b); for (const w of [140, 115, 95, 78, 62]) { b.style.fontStretch = w + '%'; if (r.getBoundingClientRect().width <= b.getBoundingClientRect().width) break; } }

function settled() {
  const bar = at === 'bar', full = at === 'full'; turn = 0; speed = 0; app.classList.toggle('tall', full); app.classList.remove('pull');
  body.inert = bar; mini.inert = !bar; main.inert = full; mini.style.visibility = bar ? '' : 'hidden'; body.style.visibility = bar ? 'hidden' : ''; fold.setAttribute('aria-expanded', !bar);
  const pad = Math.min(px(at), H * 0.66) + 'px'; if (main.style.paddingBottom !== pad) { main.style.paddingBottom = pad; main.style.scrollPaddingBottom = pad; }
  layFor(bar ? HALF : px(at));
}
function loosen() { app.classList.add('pull'); app.classList.remove('tall'); mini.style.visibility = body.style.visibility = ''; }
// Lands like a spring that goes on with the speed of the finger, and never swings past.
function rest(to, v = 0, keepIt = true) {
  at = to; if (keepIt) tell(to); const me = ++turn + Math.random(), end = px(to); turn = me; loosen(); if (to !== 'bar') layFor(end);
  if (still.matches || Math.abs(end - h) < 0.5) { place(end); settled(); return; }
  const gap = h - end, push = v * 1000 + STIFF * gap, t0 = performance.now();
  const step = (now) => {
    if (turn !== me) return; const t = Math.max(0, now - t0) / 1000, e = Math.exp(-STIFF * t), x = (gap + push * t) * e; speed = (push * e - STIFF * x) / 1000;
    if (Math.abs(x) < 0.4 && Math.abs(speed) < 0.02) { place(end); settled(); return; }
    place(Math.min(H, Math.max(BAR, end + x))); requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const STOPS = ['bar', 'half', 'full'], above = (v) => STOPS.find((s) => px(s) > v + 2) ?? 'full', below = (v) => [...STOPS].reverse().find((s) => px(s) < v - 2) ?? 'bar';
export function lay() {
  if (!active()) {
    if (laid) { laid = false; turn = 0; app.classList.remove('sheet', 'tall', 'pull'); for (const e of [box, plate, fold, mini, body, row, name, run, $('skip'), cloth, ...top]) for (const k of ['transform', 'opacity', 'visibility', 'scale']) e.style.removeProperty(k); box.style.removeProperty('--sash'); main.style.paddingBottom = main.style.scrollPaddingBottom = ''; body.inert = main.inert = false; woven = ''; }
    return;
  }
  laid = true; app.classList.add('sheet'); W = app.clientWidth; H = app.clientHeight; BAR = (mini.offsetHeight || 68) + BELT / 2 + EDGE; HALF = Math.round(Math.min(Math.max(312, H * 0.42), H - 120, 440)); if (HALF < BAR + 60) HALF = BAR + 60;
  S.tall = -1; turn = 0; h = px(at); settled(); place(h); squeeze();
}
export function start({ first, saved, name: draw }) {
  roll(mini.querySelector('div'));
  used = true; tell = saved; fitName = draw; at = typeof first === 'number' || STOPS.includes(first) ? first : 'bar'; fold.hidden = mini.hidden = plate.hidden = false;
  let grab = null;
  box.addEventListener('pointerdown', (e) => {
    if (!laid || !e.isPrimary || e.button || e.target.closest('input')) return;
    grab = { on: !!e.target.closest('#scale'), id: e.pointerId, x: e.clientX, y: e.clientY, h, pulled: false, trail: [[e.timeStamp, e.clientY]] };
    if (turn && !e.target.closest('button')) { turn = 0; hold(e); } // caught in flight
  });
  const hold = (e) => { grab.pulled = true; grab.y = e.clientY; grab.h = h; turn = 0; loosen(); turn = -1; try { box.setPointerCapture(e.pointerId); } catch {} };
  addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return; const dy = grab.y - e.clientY;
    if (!grab.pulled) { if (grab.on && Math.abs(e.clientX - grab.x) >= SLACK && Math.abs(e.clientX - grab.x) > Math.abs(dy)) { grab = null; return; } if (Math.abs(dy) < SLACK || Math.abs(dy) < Math.abs(e.clientX - grab.x)) return; hold(e); return; }
    grab.trail.push([e.timeStamp, e.clientY]); while (grab.trail.length > 2 && e.timeStamp - grab.trail[0][0] > 90) grab.trail.shift();
    place(Math.min(H, Math.max(BAR, grab.h + dy)));
  });
  const drop = (e) => {
    if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; if (!g.pulled) return;
    const eat = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60); // the end of a pull is not a tap
    const [t0, y0] = g.trail[0], v = Math.max(-4, Math.min(4, (y0 - g.trail.at(-1)[1]) / Math.max(8, e.timeStamp - t0))); // speed, up is positive
    if (Math.abs(v) > 0.35) { rest(v > 0 ? above(h) : below(h), v); return; }
    // Let go slowly above the poster it stays there. Lower, or near an end, it goes to the nearest stop.
    const up = part(h, HALF, H); const shut = part(h, BAR, HALF) < (g.h < h ? 0.25 : 0.75); // a short pull counts, whichever way it went
    rest(h < HALF && shut ? 'bar' : up < (g.h < h ? 0.07 : 0.12) ? 'half' : up > 0.86 ? 'full' : Math.max(h, HALF + (H - HALF) * 0.2) / H, v);
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  fold.onclick = () => rest(at === 'bar' ? 'half' : below(px(at))); fold.onkeydown = (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); rest(e.key === 'ArrowUp' ? above(px(at)) : below(px(at))); } };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && laid && at === 'full' && !document.querySelector('dialog[open]')) rest('half'); });
  $('q').addEventListener('focus', () => { if (laid && at !== 'bar') rest('bar'); });
  for (const b of mini.querySelectorAll('[data-as]')) b.onclick = () => $(b.dataset.as).click();
  phone.addEventListener('change', lay); lay();
}
export const lower = () => { if (!laid || at === 'bar') return false; rest(at === 'half' ? 'bar' : 'half'); return true; }; // by the phone's back button
export const tapped = (e) => { // true when the tap was the sheet's
  if (!laid || e.target.closest('button, a, label, input')) return false;
  if (at === 'bar') { rest('half'); return true; }
  if (e.target.closest('.weave')) { rest(at === 'full' ? 'half' : 'full'); return true; }
  return false;
};
