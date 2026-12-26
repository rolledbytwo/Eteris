// Inside the Android app (android/, Page.java) this page talks with the phone. In a browser nothing here does anything.
// The app has no media buttons, clipboard or screen lock of the browser kind, so they are given here in the same shape and the rest of the site needs to know nothing.
const app = window.EterisApp, buttons = {};
export const inside = !!app;
let goBack = () => false, goTo = () => {}, can = () => {};
export const onBack = (f) => { goBack = f; }; // true when something was closed
export const onCan = (f) => { can = f; };     // something this phone can do: 'pin', a small player on the home screen
export const pin = () => send({ pin: true });
export const onOpen = (f) => { goTo = f; };   // an address, while the page is already open
const send = (o) => app?.postMessage(JSON.stringify(o));
export const ready = () => send({ ready: true });

// The colours along the top and bottom edges, for the strips behind the clock and the gesture bar.
const hex = (c) => { const [r, g, b, a = 1] = (c.match(/[\d.]+/g) ?? []).map(Number); return a > 0.5 ? '#' + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('') : ''; };
function colour(y) {
  let e = document.elementFromPoint(innerWidth / 2, y); if (!e || e.closest('dialog')) return '';
  if (e.closest('#tuner')) { const s = getComputedStyle(document.getElementById('tuner')).getPropertyValue('--bg').trim(); if (/^#[0-9a-f]{6}$/i.test(s)) return s; }
  for (; e; e = e.parentElement) { const c = hex(getComputedStyle(e).backgroundColor); if (c) return c; }
  return '';
}
let edges = '';
function look() {
  if (document.hidden) return;
  const up = colour(1), down = colour(innerHeight - 2); if (!up || !down || up + down === edges) return;
  edges = up + down; send({ up, down });
}

if (app) {
  const give = (what, value) => Object.defineProperty(navigator, what, { value, configurable: true });
  window.MediaMetadata = class { constructor(m) { Object.assign(this, m); } };
  let art = '';
  give('mediaSession', {
    set metadata(m) { const src = m.artwork?.[0]?.src ?? ''; send({ name: m.album, title: m.title, artist: m.artist, ...(src === art ? {} : { art: src }) }); art = src; },
    set playbackState(s) { send({ playing: s === 'playing' }); },
    setActionHandler(k, f) { buttons[k] = f; },
  });
  if (+/EterisAndroid\/(\d+)/.exec(navigator.userAgent)?.[1] >= 7) give('share', async ({ title, url }) => send({ share: url, title })); // older ones copy the link
  give('clipboard', { writeText: async (copy) => send({ copy }) });
  give('wakeLock', { request: async () => { send({ awake: true }); return { release: async () => send({ awake: false }) }; } });
  app.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.press) buttons[m.press]?.();
    if (m.can) can(m.can);
    if (m.back) send({ back: !!goBack() });
    if (m.open) goTo(new URL(m.open));
  };
  setInterval(look, 250); addEventListener('load', look);
}
