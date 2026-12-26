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
let pressed = -1e4, col = null; // when an arrow last moved the frame, and where the pointer lay before: up and down keep to that column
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
function step([dx, dy]) {
  pressed = performance.now(); mode(true); if (aim) { last = aim; lock(null); }
  const all = targets(), from = all.includes(document.activeElement) ? document.activeElement : all.includes(last) ? last : null;
  if (!from) { go(all.find((el) => el.id === 'play') ?? all[0]); return; }
  const a = rect(from), found = []; if (dx) col = null;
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
  go((dx ? found.find(([, el]) => !covered(el)) : found[0])?.[1]);
}
function go(el) { if (!el) return; el.focus({ preventScroll: true }); el.scrollIntoView({ block: el.closest('li') ? 'center' : 'nearest', inline: 'nearest' }); }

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
  if (!dir || picking) return false;
  // The caret moves inside a typed word.
  if (el?.matches('input') && el.value && dir[0]) { const at = el.selectionStart; if (dir[0] < 0 ? at > 0 : at < el.value.length) return false; }
  step(dir); return true;
}

/* A pointer moved with a remote is hard to hold still. The frame jumps to the nearest thing, and OK presses that. */
const REACH = 110;
const apart = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
const typed = (el) => el.matches('input:not([type=range])');
function lock(el) {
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
  let x = 0, y = 0, under = null, due = false, drift = 0, since = 0, lay = [0, 0];
  const main = document.querySelector('main');
  addEventListener('mousemove', (e) => {
    if (e.movementX === 0 && e.movementY === 0) return; // the page scrolled under a still pointer
    // Some remotes nudge the pointer with every press of an arrow. Then the arrow counts, until the pointer goes somewhere on its own.
    if (byKeys) {
      if (performance.now() - pressed < 600) { lay = [e.clientX, e.clientY]; drift = 0; return; }
      if (Math.hypot(e.clientX - lay[0], e.clientY - lay[1]) < 24) return;
    }
    ({ clientX: x, clientY: y, target: under } = e); lay = [x, y]; col = x; mode(false); edge();
    if (due) return; due = true; requestAnimationFrame(() => { due = false; if (!picking) lock(nearest(x, y, under instanceof Element ? under : null)); });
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
  const framed = () => (byKeys && targets().includes(document.activeElement) ? document.activeElement : aim?.isConnected ? aim : null);
  const near = (e) => {
    const el = framed(); if (!el || !e.isTrusted || !(e.target instanceof Element) || el.contains(e.target) || e.target.contains(el.closest('label'))) return null;
    return byKeys || !e.target.closest(FREE) ? el : null;
  };
  addEventListener('pointerdown', (e) => { if (near(e)) e.stopPropagation(); }, true); // a near miss beside a window's edge does not close it
  addEventListener('mousedown', (e) => { if (byKeys && near(e)) e.preventDefault(); }, true); // the frame stays where it is
  addEventListener('click', (e) => {
    const el = e.detail ? near(e) : null; if (!el) return; // no detail: pressed by a key, not by the pointer
    e.preventDefault(); e.stopPropagation();
    if (typed(el)) el.focus(); else if (el.matches('select')) { hold(el); try { el.showPicker(); } catch { hold(null); } } else el.click();
  }, true);
}
