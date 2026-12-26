// Sends the station to a Chromecast, or a TV or speaker with Google Cast built in. The device then plays the station
// by itself, and this page is its remote. Chrome and Edge only; elsewhere the button never shows.
const SDK = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
export const could = () => !!window.chrome && !window.EterisApp && /Chrome\//.test(navigator.userAgent);
const icon = () => new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'icon-512.png', location.origin).href;

// Every way to play a station there. A playlist needs its kind of parts named, and only a try tells which it is.
export function ways(s) {
  return s.streams.flatMap((url, n) => {
    if ((s.hls && n === 0) || /\.m3u8/i.test(url)) {
      const packed = { url, type: 'application/x-mpegURL', parts: 'aac' }, usual = { url, type: 'application/x-mpegURL' };
      return s.cc === undefined ? [packed, usual] : [usual, packed]; // ours are all of the packed kind
    }
    return [{ url, type: /ogg|opus|flac/i.test(url) ? 'audio/ogg' : /aac|m4a/i.test(url) ? 'audio/aac' : 'audio/mpeg' }];
  });
}

// How long the device has played. What is gathered is never set back, so nothing is lost when it pauses or changes station.
// How far it was counted is shared by all open tabs: the device plays on when a tab is closed, and two tabs must not count it twice.
const LONG = 5 * 60000;
export function clock(shelf, now = Date.now) {
  let spent = 0, known = 0, doubt = 0, held = 0, name = '';
  const mark = (on) => shelf.set({ name, at: known, on }), last = () => { const w = shelf.get(); return w?.name === name ? w : null; };
  function tick() {
    if (!known) return;
    const n = now(), gap = Math.max(0, n - Math.max(known, last()?.at ?? 0)); known = n;
    // After a computer's sleep the device may have been off for hours. Count that only if it still plays a minute later.
    if (gap > LONG) { doubt += gap; held = n; } else spent += gap;
    if (doubt && n - held > 60000) { spent += doubt; doubt = 0; }
    mark(true);
  }
  return {
    start(id) { if (known && id === name) return; if (known) this.halt(); name = id; known = now(); mark(true); },
    // The same thing is still playing after a refresh, or after the page was closed: seconds missed meanwhile.
    missed(id) { name = id; const w = last(); return w?.on ? Math.max(0, now() - w.at) / 1000 : 0; },
    halt() { if (!known) return; tick(); mark(false); known = doubt = 0; },
    total() { tick(); return spent / 1000; },
  };
}
const shelf = { get() { try { return JSON.parse(localStorage.getItem('eteris.casting')); } catch { return null; } }, set(w) { try { localStorage.setItem('eteris.casting', JSON.stringify(w)); } catch {} } };

// on: seen(is there a device), join(name, station it already plays), leave(), tell(state), level(volume), info(station)
export function find(on) {
  let run = 0, guard, ctx, asked = 0; const time = clock(shelf);
  const session = () => ctx?.getCurrentSession();
  const what = (m) => `${session()?.getSessionId?.() ?? ''}/${m?.mediaSessionId ?? ''}`; // this very playing, on this very device
  const tell = (s, m) => { if (s === 'live') time.start(what(m)); else time.halt(); on.tell(s); };
  function watch(media, s, i, mine) {
    let lived = false, over = false;
    const look = () => {
      if (mine !== run || over) return;
      const p = media.playerState;
      if (p === 'PLAYING') { clearTimeout(guard); lived = true; tell('live', media); }
      else if (p === 'BUFFERING' || p === 'LOADING') tell('load');
      else if (p === 'PAUSED') tell('off'); // by the TV's own remote
      else if (p === 'IDLE' && media.idleReason) {
        over = true; clearTimeout(guard);
        if (media.idleReason === 'CANCELLED' || media.idleReason === 'INTERRUPTED') { run++; tell('off'); }
        else if (lived) { tell('load'); guard = setTimeout(() => mine === run && attempt(s, i, mine), 1500); } // the signal broke off: call again
        else attempt(s, i + 1, mine);
      }
    };
    media.addUpdateListener(look); look();
  }
  function attempt(s, i, mine) {
    clearTimeout(guard); const way = ways(s)[i], now = session(); if (mine !== run || !now) return;
    if (!way) { run++; tell('dead'); return; }
    const M = window.chrome.cast.media, info = new M.MediaInfo(way.url, way.type), { name, about } = on.info(s);
    info.streamType = M.StreamType.LIVE; info.customData = { id: s.id };
    if (way.parts) info.hlsSegmentFormat = way.parts;
    info.metadata = Object.assign(new M.MusicTrackMediaMetadata(), { title: name, artist: about, images: [new window.chrome.cast.Image(icon())] });
    const req = new M.LoadRequest(info); req.autoplay = true;
    let gone = false; const next = () => { if (!gone && mine === run) { gone = true; attempt(s, i + 1, mine); } };
    guard = setTimeout(next, 15000);
    now.loadMedia(req).then(() => { const m = now.getMediaSession(); if (m && !gone && mine === run) watch(m, s, i, mine); }, next);
  }
  const player = {
    play(s) { time.halt(); attempt(s, 0, ++run); },
    stop() { run++; time.halt(); clearTimeout(guard); const m = session()?.getMediaSession(); if (m) m.stop(new window.chrome.cast.media.StopRequest(), () => {}, () => {}); },
    // A slider sends many values; the device needs only the last of each moment.
    volume(v) { clearTimeout(asked); asked = setTimeout(() => session()?.setVolume(v)?.catch?.(() => {}), 80); },
    position: () => time.total(),
    // After a refresh the device is still playing: pick it up where it is, and tell how many seconds went by without this page.
    adopt(s) { const m = session()?.getMediaSession(); if (!m) return 0; const gone = m.playerState === 'PLAYING' ? time.missed(what(m)) : 0; watch(m, s, 0, ++run); return gone; },
    choose() { ctx?.requestSession().catch(() => {}); }, // the browser shows its own list of devices, and how to leave
  };
  function setup() {
    const F = window.cast.framework, C = window.chrome.cast; ctx = F.CastContext.getInstance();
    ctx.addEventListener(F.CastContextEventType.CAST_STATE_CHANGED, () => on.seen(ctx.getCastState() !== F.CastState.NO_DEVICES_AVAILABLE));
    ctx.addEventListener(F.CastContextEventType.SESSION_STATE_CHANGED, (e) => {
      const S = F.SessionState, now = session();
      if (e.sessionState === S.SESSION_ENDED) { run++; time.halt(); clearTimeout(guard); on.leave(); return; }
      if ((e.sessionState !== S.SESSION_STARTED && e.sessionState !== S.SESSION_RESUMED) || !now) return;
      now.addEventListener(F.SessionEventType.VOLUME_CHANGED, () => on.level(now.getVolume()));
      const m = now.getMediaSession(), busy = m && m.playerState !== 'IDLE' ? m.media?.customData?.id : null;
      on.level(now.getVolume()); on.join(now.getCastDevice().friendlyName, busy ?? null);
    });
    ctx.setOptions({ receiverApplicationId: C.media.DEFAULT_MEDIA_RECEIVER_APP_ID, autoJoinPolicy: C.AutoJoinPolicy.ORIGIN_SCOPED });
    on.seen(ctx.getCastState() !== F.CastState.NO_DEVICES_AVAILABLE);
  }
  // It says yes even when part of itself was kept from loading, by an ad blocker for example.
  window.__onGCastApiAvailable = (ok) => { if (ok && window.cast?.framework && window.chrome.cast?.media) setup(); };
  document.head.append(Object.assign(document.createElement('script'), { src: SDK, async: true }));
  return player;
}
