import { rect } from './rect.js';
// TV remotes. Arrows walk between the things on screen, OK presses them, and the
// channel, next and previous buttons change the station.
export const isTv = () => new URLSearchParams(location.search).has('tv')
  || /smart-?tv|tizen.+tv|web0s|webos.?tv|netcast|hbbtv|vidaa|bravia|android ?tv|google ?tv|crkey|roku|\baft[a-z]/i.test(navigator.userAgent);

// Many TV browsers name no key and send only its number. Samsung, LG, HbbTV and Android TV each have their own.
const NUMBERS = {
  415: 'MediaPlay', 19: 'MediaPause', 413: 'MediaStop', 463: 'MediaPlayPause', 10252: 'MediaPlayPause', 179: 'MediaPlayPause', 178: 'MediaStop',
  417: 'MediaTrackNext', 425: 'MediaTrackNext', 10233: 'MediaTrackNext', 176: 'MediaTrackNext', 228: 'MediaTrackNext',
  412: 'MediaTrackPrevious', 424: 'MediaTrackPrevious', 10232: 'MediaTrackPrevious', 177: 'MediaTrackPrevious', 227: 'MediaTrackPrevious',
  427: 'ChannelUp', 428: 'ChannelDown', 461: 'GoBack', 10009: 'GoBack',
};
const NAMES = {
  MediaFastForward: 'MediaTrackNext', MediaSkipForward: 'MediaTrackNext', MediaStepForward: 'MediaTrackNext', MediaNextTrack: 'MediaTrackNext', NavigateNext: 'MediaTrackNext',
  MediaRewind: 'MediaTrackPrevious', MediaSkipBackward: 'MediaTrackPrevious', MediaStepBackward: 'MediaTrackPrevious', MediaPreviousTrack: 'MediaTrackPrevious', NavigatePrevious: 'MediaTrackPrevious',
  BrowserBack: 'GoBack', XF86Back: 'GoBack', Pause: 'MediaPause',
};
export const keyOf = (e) => NAMES[e.key] ?? (e.key && e.key !== 'Unidentified' && !/^XF86/.test(e.key) ? e.key : NUMBERS[e.keyCode] ?? e.key);

// The frame is where the arrows are, or else where the pointer is, never both.
let pressed = -1e4, heading = [0, 0], col = null; // when an arrow last moved the frame, and where the pointer lay before: up and down keep to that column
const mode = (arrows) => { byKeys = arrows; document.documentElement.classList.toggle('pointing', !arrows); };
const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
// `picking` is an open menu, or an equalizer slider taken hold of with OK.
let last = null, picking = null, aim = null;
export let byKeys = false; // the frame was last moved with arrows, not with the pointer
const hold = (el) => { picking?.closest('.fader')?.classList.remove('held'); picking = el; el?.closest('.fader')?.classList.add('held'); };
addEventListener('focusin', (e) => { last = e.target; if (aim && aim !== e.target) lock(null); if (picking !== e.target) hold(null); });
addEventListener('change', (e) => { if (e.target.matches('select')) hold(null); });

const inside = () => document.querySelector('dialog[open]') ?? document;
const seen = (el) => { const r = rect(el); return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden'; };
const targets = () => [...inside().querySelectorAll('a[href], button, input, select, [tabindex="0"]')].filter((el) => !el.disabled && el.tabIndex >= 0 && el.id !== 'scale' && seen(el));
// A list row can lie under the header that stays on top of it.
const covered = (el) => {
  const r = rect(el), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true;
  const top = document.elementFromPoint(x, y); return !top || !(el.contains(top) || top.closest('label')?.contains(el) || top.contains(el));
};
/* Samsung's browser moves by itself: with every arrow it jumps its own pointer, and a blue frame, to the middle of something, and sends the arrow as well.
   Then it leads and we follow. Only where it stops short or lands beside things, as it does in the top row, the arrow is ours. */
let jumps = false, lead = null, soon = 0, path = []; // `path`: where the pointer was lately
const THING = 'a[href], button, input, select';
const spotAt = ([x, y]) => { const el = document.elementFromPoint(x, y)?.closest(THING); return el && targets().includes(el) ? el : null; };
const middle = (el, [x, y]) => { const b = rect(el), off = (v, a, size) => Math.abs(v - a - size / 2) <= Math.max(14, size * 0.16); return off(x, b.left, b.width) && off(y, b.top, b.height); };
const before = ([dx, dy]) => { const [x, y] = path[path.length - 1] ?? [0, 0]; return [x - dx * 400, y - dy * 400]; }; // when it is not known where the pointer came from
// Was the last move one leap to the middle of something?
function leapt() { const p = path[path.length - 1], q = path[path.length - 2], el = p && spotAt(p); return !!el && middle(el, p) && (!q || (Math.hypot(p[0] - q[0], p[1] - q[1]) > 8 && spotAt(q) !== el)); }
const led = (yes) => document.documentElement.classList.toggle('led', yes);
function show(el) { if (el === aim) return; aim?.classList.remove('aim'); aim = el; if (!el) return; el.classList.add('aim'); if (document.activeElement !== document.body) document.activeElement?.blur?.(); }
// Did the pointer go the way of the arrow and stop in the middle of something new?
function landed({ dir: [dx, dy], from }) {
  const to = path[path.length - 1]; if (!to || (to[0] - from[0]) * dx + (to[1] - from[1]) * dy < 5) return null;
  const el = spotAt(to); if (!el || el === spotAt(from)) return null;
  if (!middle(el, to)) return null;
  // Where the frame is ours it knows better what comes next, for example beside the settings, while the TV leaps across the screen.
  const own = aim && aim !== spotAt(from) && aim !== el && ahead([dx, dy], aim); if (!own || own === el) return el;
  const a = rect(aim), b = rect(el), c = rect(own);
  if (dy) return b.top < c.bottom && c.top < b.bottom ? el : null;
  const far = (z) => (dx > 0 ? z.left - a.right : a.left - z.right); return far(b) > far(c) + 60 ? null : el;
}
function settle(own) { const el = lead && landed(lead); if (el) { show(el); led(true); lead.done = true; } else if (own && lead && !lead.done) { lead.done = true; led(false); step(lead.dir); } return el; }
function follow(dir) {
  if (lead && !lead.done) { clearTimeout(lead.wait); settle(true); }
  // The jump may come a little before the arrow or a little after it.
  clearTimeout(soon); soon = 0; const now = performance.now(), then = Math.max(now - 500, lead?.at ?? 0), from = path.filter((p) => p[2] <= then).pop() ?? before(dir);
  lead = { dir, from, at: now }; mode(false); lead.wait = setTimeout(() => settle(true), 110);
}
function step([dx, dy]) {
  if (!jumps) { pressed = performance.now(); heading = [dx, dy]; mode(true); } if (aim) { last = aim; if (!jumps) lock(null); }
  const all = targets(), from = !jumps && all.includes(document.activeElement) ? document.activeElement : all.includes(last) ? last : null;
  if (!from) { go(all.find((el) => el.id === 'play') ?? all[0]); return; }
  if (dx) col = null;
  go(ahead([dx, dy], from));
}
function ahead([dx, dy], from) {
  const all = targets();
  const a = rect(from), found = [];
  const at = col === null ? null : Math.min(Math.max(col, a.left), a.right);
  for (const el of all) {
    if (el === from) continue;
    const b = rect(el);
    // How far ahead, and how far off to the side.
    const ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
    if (ahead < -4) continue;
    const off = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : at === null ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.left - at, at - b.right);
    const skew = dx ? Math.abs(b.top + b.height / 2 - a.top - a.height / 2) : at === null ? Math.abs(b.left - a.left) : 0;
    found.push([Math.max(0, ahead) + off * 3 + skew * 0.05, el]);
  }
  found.sort((x, y) => x[0] - y[0]);
  return (dx ? found.find(([, el]) => !covered(el)) : found[0])?.[1];
}
function go(el) { if (!el) return; if (jumps) show(el); else el.focus({ preventScroll: true }); el.scrollIntoView({ block: el.closest('li') && !jumps ? 'center' : 'nearest', inline: 'nearest' }); }

// Returns true when the key has been dealt with.
export function walk(e, key) {
  const el = document.activeElement, dir = DIRS[key];
  if (key === 'GoBack' || key === 'Escape') {
    if (picking) { const own = picking.matches('.fader input'); hold(null); return own; }
    const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; }
    return false;
  }
  if (key === 'Enter' && el?.matches('select')) {
    if (picking) { hold(null); return false; }
    hold(el); try { el.showPicker(); return true; } catch { return false; }
  }
  if (key === 'Enter' && el?.matches('.fader input')) { hold(picking ? null : el); return true; }
  // OK comes as a press of the pointer there. If it does not, it is pressed here.
  if (key === 'Enter' && jumps && aim && !(el && typed(el))) { const at = performance.now(); setTimeout(() => { if (clicked < at - 250 && aim) press(aim); }, 260); return true; }
  if (!dir || picking) return false;
  // The caret moves inside a typed word.
  if (el?.matches('input') && el.value && dir[0]) { const at = el.selectionStart; if (dir[0] < 0 ? at > 0 : at < el.value.length) return false; }
  if (!jumps && path.length && performance.now() - path[path.length - 1][2] < 200 && leapt()) jumps = true;
  if (jumps) follow(dir); else step(dir); return true;
}

/* A pointer moved with a remote is hard to hold still. The frame jumps to the nearest thing, and OK presses that. */
const REACH = 110;
const apart = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
const typed = (el) => el.matches('input:not([type=range])');
let clicked = -1e4;
function press(el) {
  if (typed(el)) el.focus();
  else if (!el.matches('select')) { el.click(); const d = jumps && document.querySelector('dialog[open]'); if (d && !d.contains(el)) d.addEventListener('close', () => back(el), { once: true }); }
  else if (jumps) menu(el); else { hold(el); try { el.showPicker(); } catch { hold(null); } }
}
const back = (el) => setTimeout(() => { if (el.isConnected && !document.querySelector('dialog[open]')) { show(el); led(false); } }, 30); // a closed window leaves the frame on what opened it
// The system's own list opens only for a pointer that is on it, so here is one of plain buttons.
function menu(select) {
  const d = document.body.appendChild(document.createElement('dialog')); d.id = 'menu'; d.setAttribute('aria-label', select.getAttribute('aria-label') ?? '');
  for (const o of select.options) { if (o.disabled || o.hidden) continue; const b = d.appendChild(document.createElement('button')); b.textContent = o.textContent; b.setAttribute('aria-pressed', o.selected); b.onclick = () => { d.close(); select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); }; }
  d.onclose = () => { d.remove(); back(select); }; d.onclick = (e) => { if (e.target === d) d.close(); };
  d.showModal(); const on = d.querySelector('[aria-pressed=true]') ?? d.firstElementChild; led(false); if (on) { show(on); on.scrollIntoView({ block: 'center' }); }
}
function lock(el) {
  if (jumps) { if (el !== aim) led(false); show(el); return; }
  if (el === aim) return;
  aim?.classList.remove('aim'); aim = el; el?.classList.add('aim');
  if (!el) return;
  // A text field that gets the focus opens the TV's keyboard, so it only gets the frame.
  if (typed(el)) document.activeElement?.blur?.(); else el.focus({ preventScroll: true });
}
const FREE = '#scale, .fader, input[type=range]'; // dragged, so the pointer goes where it points
function nearest(x, y, under) {
  if (under?.closest(FREE)) return null;
  const all = targets(), on = under?.closest('a[href], button, input, select, label');
  const hit = on && (all.includes(on) ? on : all.find((el) => on.contains(el))); if (hit) return hit;
  let best = null, least = REACH;
  // What is held already keeps its hold until something else is clearly nearer.
  for (const el of all) { const d = apart(rect(el), x, y) - (el === aim ? 18 : 0); if (d < least && !covered(el)) { least = d; best = el; } }
  return best;
}
export function point() {
  let x = 0, y = 0, under = null, due = false, drift = 0, since = 0, lay = [0, 0], pending = null;
  const main = document.querySelector('main');
  addEventListener('mousemove', (e) => {
    const now = performance.now(), was = path[path.length - 1]; if (was?.[0] !== e.clientX || was[1] !== e.clientY) path.push([e.clientX, e.clientY, now]); if (path.length > 60) path.splice(0, 30);
    if (e.movementX === 0 && e.movementY === 0 && was) return; // the page scrolled under a still pointer
    if (!jumps && now - pressed < 250 && leapt()) { jumps = true; lead = { dir: heading, from: was ?? before(heading), at: pressed, done: true }; }
    if (jumps && lead && now - lead.at < 600) { if (lead.done) settle(false); drift = 0; return; }
    // Some remotes nudge the pointer with every press of an arrow. Then the arrow counts, until the pointer goes somewhere on its own.
    if (byKeys) {
      if (performance.now() - pressed < 600) { lay = [e.clientX, e.clientY]; drift = 0; return; }
      if (Math.hypot(e.clientX - lay[0], e.clientY - lay[1]) < 24) return;
    }
    ({ clientX: x, clientY: y, target: under } = e); lay = [x, y]; col = x; mode(false); edge();
    const take = pending = () => { pending = null; clearTimeout(soon); if (!picking) lock(nearest(x, y, under instanceof Element ? under : null)); };
    clearTimeout(soon); soon = 0; if (jumps && leapt()) { soon = setTimeout(() => { soon = 0; take(); }, 260); return; } // the arrow it belongs to may still be on its way
    if (due) return; due = true; requestAnimationFrame(() => { due = false; take(); });
  });
  // TV browsers have no way to scroll a list with the pointer, so resting at its edge does it.
  function edge() {
    const r = rect(main), top = rect(main.querySelector('header')).bottom, inX = x > r.left && x < r.right && !document.querySelector('dialog[open]');
    const way = !inX ? 0 : y > r.bottom - 60 ? 1 : y > top && y < top + 34 && main.scrollTop > 0 ? -1 : 0;
    if (way !== drift) { drift = way; since = performance.now(); if (way) requestAnimationFrame(roll); }
  }
  let was = 0;
  function roll(now) { if (!drift) return; if (now - since > 350) main.scrollTop += drift * Math.min(24, (now - (was || now)) * 0.45); was = now; requestAnimationFrame(roll); }
  document.addEventListener('mouseleave', () => { drift = 0; });
  // OK presses what is in the frame, wherever the pointer lies.
  const framed = () => (byKeys && !jumps && targets().includes(document.activeElement) ? document.activeElement : aim?.isConnected ? aim : null);
  const near = (e) => {
    const el = framed(); if (!el || !e.isTrusted || !(e.target instanceof Element) || el.contains(e.target) || e.target.contains(el.closest('label'))) return null;
    return byKeys || jumps || !e.target.closest(FREE) ? el : null;
  };
  // OK can come sooner than the frame has settled.
  const settled = () => { if (!jumps) return; if (soon) { soon = 0; pending?.(); } if (lead && !lead.done) { clearTimeout(lead.wait); settle(true); } };
  addEventListener('pointerdown', (e) => { if (e.isTrusted) settled(); if (near(e)) e.stopPropagation(); }, true); // a near miss beside a window's edge does not close it
  addEventListener('mousedown', (e) => { if ((byKeys || jumps) && near(e)) e.preventDefault(); }, true); // the frame stays where it is
  addEventListener('click', (e) => {
    if (e.isTrusted) clicked = performance.now();
    const el = e.detail ? near(e) : null; if (!el) return; // no detail: pressed by a key, not by the pointer
    e.preventDefault(); e.stopPropagation();
    press(el);
  }, true);
}
