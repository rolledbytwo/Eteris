// What plays, what comes next, and the name of the song.
import Hls from 'hls.js/light';
import * as sound from '../src/scripts/sound.js';
import * as globe from '../src/scripts/world.js';
import { weave } from '../src/scripts/weave.js';
import { parseSong, readIcy, watcher } from '../src/data/icy.js';
import { blockedKept } from '../src/data/blocked.js';
import * as keep from './keep.js';
import { surprise } from './room.js';
import { hearts, later } from '../src/scripts/beside.js';

const SONGS = 'https://eteris-songs.rolledbytwo.workers.dev/songs';
Hls.DefaultConfig.enableWorker = false; // an extension may not make programs of its own while it runs
let s = keep.get('last', null), queue = keep.get('queue', []), state = 'off', song = null, spare = 0, asked = 0, quiet = false; const fresh = watcher();
if (s && blockedKept(s)) s = null; queue = queue.filter((x) => !blockedKept(x));

let began = 0; // when it was last started
const now = () => ({ s, state, song, lost: sound.lost, since: began, at: keep.get('lastAt', 0) });
const tell = () => { chrome.runtime.sendMessage({ to: 'all', ...now() }).catch(() => {}); card(); return now(); };
sound.setVolume(keep.get('vol', 0.8));
sound.onState((x) => {
  state = x; if (x === 'live') spare = 0; tell();
  if (x === 'dead' && spare-- > 0) setTimeout(() => { if (state === 'dead') hop(1); });
});
function play(to) {
  if (to && to.id !== s?.id) { s = to; song = null; asked = 0; quiet = false; }
  if (!s) return; began = Date.now(); if (!keep.get('lastAt') || keep.get('last', null)?.id !== s.id) keep.set('lastAt', Date.now()); keep.set('last', s); caches.open('played').catch(() => {}); sound.play(s); globe.count(s); ask();
}
const wants = () => state === 'live' || state === 'load';
function hop(by) { const i = queue.findIndex((x) => x.id === s?.id); if (queue.length) play(queue[(i + by + queue.length + (i < 0 && by < 0 ? 1 : 0)) % queue.length]); }
const book = hearts(keep, () => keep.get('favs', []).map((x) => x.id));
const does = {
  pick(m) { queue = m.queue; keep.set('queue', queue); spare = m.spare ?? 0; play(m.s); },
  play() { play(); }, stop() { sound.stop(); },
  yield(m) { if (began < m.since) { spare = 0; if (state !== 'off') sound.stop(); } }, // the site was started later than this
  toggle() { if (wants()) sound.stop(); else play(); },
  async random() {
    try { const { m, all, s: to } = await surprise(s?.id); keep.set('moment', m.id); does.pick({ s: to, queue: all, spare: 4 }); }
    catch { spare = 4; hop(1); } // no list right now: at least another one
  },
  // Hearts from the site in this browser. The stations come with them, so nothing has to be looked up.
  hearts(m) {
    const favs = keep.get('favs', []), { on, off } = book.blend(m.hearts), list = (m.stations ?? []).filter((x) => x && on.includes(x.id) && typeof x.name === 'string' && Array.isArray(x.streams) && !blockedKept(x));
    if (list.length || off.length) {
      keep.set('favs', [...favs.filter((x) => !off.includes(x.id)), ...list]); const far = keep.get('share', null);
      if (far) { for (const x of list) far.favs[x.id] = [1, Date.now()]; for (const id of off) far.favs[id] = [0, Date.now()]; keep.set('share', far); } // told to the other devices when the player is opened next
      chrome.runtime.sendMessage({ to: 'popup' }).catch(() => {});
    }
    // Linked to other devices there: linked here too, as the same one, so it need not wait for the site to be open.
    const was = keep.get('share', null), l = m.link; if (l && /^[\w-]{22}$/.test(l.key) && l.key !== was?.key) keep.set('share', { key: l.key, me: String(l.me), favs: book.read() }); else if (l === null && was) keep.set('share', null);
    // The station chosen last on the site is the one here too. What plays here is left alone.
    if (!wants() && later(m.tuned, keep.get('lastAt', 0)) && !blockedKept(m.tuned.s)) {
      s = m.tuned.s; song = null; asked = 0; quiet = false; state = 'off'; keep.set('last', s); keep.set('lastAt', Math.min(m.tuned.at, Date.now())); caches.open('played').catch(() => {}); tell();
    }
    return { hearts: book.read(), stations: keep.get('favs', []), now: { state, since: began }, tuned: { s, at: keep.get('lastAt', 0) } };
  },
  next() { if (queue.length < 2) return does.random(); spare = 4; hop(1); }, prev() { spare = 0; hop(-1); },
  vol(m) { sound.setVolume(m.v); keep.set('vol', m.v); },
};
// Nobody wanted anything for a while: it goes, and comes back with the next wish
let idle; const rest = () => { clearTimeout(idle); idle = setTimeout(() => { if (wants()) rest(); else window.close(); }, 5 * 60000); }; rest();
export async function told(m) { rest(); return await does[m.do]?.(m) ?? now(); }

/* The song: the helper reads it out of the stream, as on the site */
async function ask() {
  if (!s || !wants() || quiet || Date.now() - asked < 14000) return; asked = Date.now(); const me = s, direct = async () => parseSong(await readIcy(me.streams[0]), me.name);
  try {
    if (me.cc === undefined ? !me.song : me.hls) return;
    const got = me.song === 'direct' ? await direct() : (await (await fetch(`${SONGS}?ids=${me.id}`)).json())[me.id];
    if (me !== s) return; const was = JSON.stringify(song); song = fresh(me.id, got, me.wary) ?? null; if (JSON.stringify(song) !== was) tell();
  } catch { if (me === s && me.song === 'direct') quiet = true; }
}
setInterval(ask, 15000);

/* The keys of a keyboard or headset, and Chrome's own little music card */
function card() {
  if (!s) return; const cv = document.createElement('canvas'), sash = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 256;
  weave(sash, s.id, s.bg, s.ink, 2, 34); g.imageSmoothingEnabled = false; g.drawImage(sash, 0, 0, 34, 34, 0, 0, 256, 256);
  navigator.mediaSession.metadata = new MediaMetadata({ title: song?.title ?? s.name, artist: song?.artist ?? s.about, album: s.name, artwork: [{ src: cv.toDataURL(), sizes: '256x256', type: 'image/png' }] });
  navigator.mediaSession.playbackState = wants() ? 'playing' : 'paused';
}
for (const [k, f] of Object.entries({ play: does.play, pause: does.stop, stop: does.stop, nexttrack: does.next, previoustrack: does.prev })) navigator.mediaSession.setActionHandler(k, () => f());
sound.asked(() => play());
