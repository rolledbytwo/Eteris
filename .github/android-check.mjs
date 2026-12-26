import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const APP = 'io.github.rolledbytwo.eteris', W = (t) => new Promise((r) => setTimeout(r, t));
const adb = (...a) => { try { return execFileSync('adb', a, { maxBuffer: 1 << 28, timeout: 40000 }).toString(); } catch (e) { return `${e.stdout ?? ''}${e.stderr ?? ''}`; } }, sh = (c) => adb('shell', c).trim();
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${what} ${more}`); return yes; };
const until = async (f, t = 15000) => { for (const end = Date.now() + t; ;) { const x = await f(); if (x || Date.now() > end) return x; await W(700); } };
mkdirSync('seen', { recursive: true });
const see = (name) => { try { writeFileSync(`seen/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 })); } catch {} };
// What Android itself knows of us
const media = () => { const all = adb('shell', 'dumpsys media_session'), at = all.indexOf(`package=${APP}`); if (at < 0) return { state: 0 }; const mine = all.slice(at, at + 1500); return { state: +(/state=PlaybackState \{state=(?:[A-Z_]+\()?(\d+)/.exec(mine)?.[1] ?? 0), what: /description=(.*)/.exec(mine)?.[1] ?? '' }; };
const playing = () => { const uid = /userId=(\d+)|appId=(\d+)/.exec(sh(`dumpsys package ${APP} | grep -m1 -E 'userId=|appId='`))?.slice(1).find(Boolean); return adb('shell', 'dumpsys audio').split('\n').filter((l) => /AudioPlaybackConfiguration/.test(l) && l.includes(`u/pid:${uid}/`)); };
const sounds = () => playing().some((l) => /state:started/.test(l));
const top = () => /(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*?u0 ([^ }]+)/.exec(adb('shell', 'dumpsys activity activities'))?.[1] ?? '';
// The page inside, through the door Android opens on test systems only
async function page(code) {
  try {
    const pid = sh(`pidof ${APP}`); if (!pid) return null; adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid.split(' ')[0]}`);
    const list = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(4000) })).json(), one = list.find((x) => x.type === 'page'); if (!one) return null;
    return await new Promise((yes) => { const s = new WebSocket(one.webSocketDebuggerUrl), end = (v) => { yes(v); s.close(); }; setTimeout(() => end(null), 5000); s.onerror = () => yes(null);
      s.onopen = () => s.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, returnByValue: true, awaitPromise: true } })); s.onmessage = (m) => end(JSON.parse(m.data).result?.result?.value ?? null); });
  } catch { return null; }
}
const key = async (k) => { sh(`cmd media_session dispatch ${k}`); await W(2500); };

console.log(`Android ${sh('getprop ro.build.version.release')}, ${sh('dumpsys package com.google.android.webview | grep -m1 versionName')}`);
sh('logcat -c; logcat -b crash -c'); sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard');
sh(`am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n ${APP}/.Home`);
const part = parseInt(/versionName=(\d+)/.exec(sh('dumpsys package com.google.android.webview | grep -m1 versionName'))?.[1]);
if (part < 104) { // too old for the site: it has to say so, not show an empty window
  await W(6000); see('1-start'); const said = await page('document.body.innerText'); ok('says that this phone needs an update', /WebView/.test(said) && top().startsWith(APP), said); const crash = adb('logcat', '-d', '-b', 'crash'); ok('no crash', !crash.includes(APP));
  console.log(bad ? `${bad} bad` : 'all good'); process.exit(bad ? 1 : 0);
}
const on = await until(async () => { const m = media(); return m.state === 3 && m; }, 45000); see('1-start');
ok('opens in its own window, not in Chrome', top().startsWith(APP), top());
ok('plays by itself and Android knows', on, on?.what);
const at = JSON.parse(await page('JSON.stringify({ua:navigator.userAgent.split(" ").at(-1),url:location.href,sound:document.body.dataset.sound,w:innerWidth,h:innerHeight,offer:document.querySelector("#app-in").hidden})') ?? '{}');
ok('the site is in it', /EterisAndroid/.test(at.ua) && at.offer, JSON.stringify(at)); ok('real sound', await until(async () => sounds() && await page('document.body.dataset.sound') === 'live', 25000));
const hash = () => page('location.hash'), h0 = await hash();
await key('next'); const h1 = await hash(); ok('next on headphones', h1 && h1 !== h0, `${h0} ${h1}`); await key('previous'); ok('previous', await hash() === h0);
await key('pause'); ok('pause: silent, and lets go of the sound', media().state === 2 && await until(() => !sounds(), 20000), playing().join('\n').slice(0, 600)); await key('play'); ok('play', await until(() => media().state === 3));
sh('input keyevent KEYCODE_HOME'); await W(1500); sh('am force-stop com.android.chrome'); await W(9000);
ok('at the home screen, Chrome killed: plays on', !top().startsWith(APP) && media().state === 3 && sounds() && await page('document.body.dataset.sound') === 'live', top());
sh('cmd statusbar expand-notifications'); await W(2500); see('2-card'); sh('cmd statusbar collapse'); await W(800);
sh('input keyevent KEYCODE_SLEEP'); await W(12000); ok('screen off: plays on', media().state === 3 && sounds()); await key('next'); ok('next with the screen off', await until(async () => media().state === 3 && await hash() !== h0));
sh('input keyevent KEYCODE_WAKEUP'); await W(1500); see('3-lock'); sh('wm dismiss-keyguard'); await W(1500);
sh(`am start -W -n ${APP}/.Home -a android.intent.action.VIEW -d 'https://rolledbytwo.github.io/Eteris/#lietus'`); await W(2500); ok('a shared station opens in it', await hash() === '#lietus' && top().startsWith(APP), await hash());
sh(`am start -W -n ${APP}/.Home -a android.intent.action.VIEW -d 'https://rolledbytwo.github.io/Eteris/zip-fm/?lt'`); ok('one shared by its name too', await until(async () => await hash() === '#zip', 9000) && top().startsWith(APP) && media().state === 3, `${await page('location.href')}`);
{ const api = +sh('getprop ro.build.version.sdk'); if (api > 30) sh(`pm set-app-links --package ${APP} 2 all`);
  const takes = (p) => sh(`cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'https://rolledbytwo.github.io/Eteris/${p}'`).includes(APP);
  const want = ['', 'lietus/', 'lt/', 'zip-fm/?lt', 'abcd/', 'radio-93dda347/', ...(api > 30 ? ['m-1/', 'nrj/', 'abc/'] : [])], wrong = [...want.filter((p) => !takes(p)), ...['app/', 'share/lt.png'].filter(takes)]; ok('takes links to stations, not to the download page', !wrong.length, wrong.join(' ')); }
sh(`am start -W -n ${APP}/.Home -a android.intent.action.VIEW -d 'https://rolledbytwo.github.io/Eteris/lietus/'`); await until(async () => await hash() === '#lietus', 9000);
await page('[...document.querySelectorAll(".gear")].find(e=>e.offsetWidth)?.click()'); await W(700); const dlg = await page('!!document.querySelector("dialog[open]")'); sh('input keyevent KEYCODE_BACK'); await W(1200);
ok('back closes the settings', dlg && await page('!document.querySelector("dialog[open]")') && top().startsWith(APP), `${dlg}`);
const nodes = () => { sh('uiautomator dump /sdcard/u.xml'); return [...sh('cat /sdcard/u.xml').matchAll(/<node [^>]*>/g)].map(([n]) => { const g = (k) => new RegExp(` ${k}="([^"]*)"`).exec(n)?.[1] ?? '', [x, y, r, d] = (g('bounds').match(/\d+/g) ?? []).map(Number); return { text: g('text'), desc: g('content-desc'), pack: g('package'), id: g('resource-id'), x: (x + r) / 2, y: (y + d) / 2, w: r - x, h: d - y }; }); };
// To a friend
{ const slug = await page('location.hash'); await page('document.querySelector("#send").click()'); const chats = await until(() => /chooser|resolver/i.test(top()), 9000); await W(1500); see('6-share'); 
  const shown = nodes().map((n) => n.text).join(' | '); ok('a station goes to a friend: Android opens its list of chats', chats && /rolledbytwo\.github\.io\/Eteris\//.test(shown), `${slug} ${top()} ${shown.slice(0, 300)}`); sh('input keyevent KEYCODE_BACK'); await W(1500); ok('back from it: plays on', top().startsWith(APP) && media().state === 3, top()); }
await page('document.querySelector("#mini>div").click()'); await W(1200); see('4-poster');
sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); await W(3500); see('5-side'); ok('turned on its side: same page, plays on', await hash() === '#lietus' && media().state === 3); sh('settings put system user_rotation 0'); await W(2500);
sh('cmd uimode night yes'); await W(3500); see('6-night'); ok('night: the page goes dark and plays on', await page('matchMedia("(prefers-color-scheme:dark)").matches') === true && await hash() === '#lietus' && media().state === 3); sh('cmd uimode night no'); await W(2000);
for (let i = 0; i < 4 && top().startsWith(APP); i++) { sh('input keyevent KEYCODE_BACK'); await W(1300); } ok('back at the end steps aside, plays on', !top().startsWith(APP) && media().state === 3, top());
const swipe = async () => { const id = /Task\{[^}]*#(\d+)[^}]*rolledbytwo/.exec(adb('shell', 'dumpsys activity recents'))?.[1] ?? /taskId=(\d+): io\.github\.rolledbytwo/.exec(adb('shell', 'am stack list'))?.[1]; sh(`am stack remove ${id}`); await W(4000); return id; };
ok('swiped away while it plays: ends', await swipe() && await until(() => media().state !== 3 && !sounds(), 5000), `${media().state}`);
sh(`am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n ${APP}/.Home`); await until(async () => media().state === 3 && await hash(), 25000); ok('opens again', top().startsWith(APP) && !!await hash()); await key('pause'); await W(500); await swipe(); await W(1500); ok('swiped away while silent: ends', media().state !== 3 && !sounds());

// The small player on the home screen: put there from the settings of the page, then used with the app gone.
// It may stand on the second screen, and Home pressed once more would lead back to the first.
const tap = async (f, t = 9000) => { const n = await until(() => nodes().find(f), t); if (n) sh(`input tap ${Math.round(n.x)} ${Math.round(n.y)}`); return n; };
const mine = (d) => (n) => n.id.startsWith(APP) && d.test(n.desc);
sh(`am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n ${APP}/.Home`); await until(() => page('document.getElementById("pin")?.hidden === false'), 25000); await W(1500);
await page('[...document.querySelectorAll(".gear")].find(e=>e.offsetWidth)?.click()'); await W(1200); see('7-settings');
ok('the settings offer the home screen player', await page('document.getElementById("pin").offsetHeight > 40 && document.getElementById("pin").innerText'));
await page('document.getElementById("pin").click()'); await W(2500); see('8-ask'); const yes = await tap((n) => /^add (automatically|to home screen)$/i.test(n.text)); ok('Android asks and adds it', yes, nodes().map((n) => n.text).filter(Boolean).join('|').slice(0, 300));
await W(2000); await key('pause'); sh('input keyevent KEYCODE_HOME'); await W(3000); see('9-widget-silent');
const seen = nodes().filter((n) => n.id.startsWith(APP)); ok('it is on the home screen', seen.some((n) => /^play$/i.test(n.desc)) && seen.some((n) => /next/i.test(n.desc)), JSON.stringify(seen.map((n) => [n.id.split('/')[1], n.desc, n.w, n.h])));
await swipe(); await W(2500); ok('the app is gone', media().state !== 3 && !sounds());
await tap(mine(/^play$/i)); await W(1200); see('10-widget-start'); ok('play on it, with the app gone: plays', await until(() => media().state === 3 && sounds(), 40000), `${media().state} ${top()}`); await W(2500); see('11-widget-plays'); ok('no window opens', !top().startsWith(APP), top());
const w0 = await hash(); await tap(mine(/next/i)); ok('next on it', await until(async () => { const h = await hash(); return h && h !== w0; }), w0); await W(3000); see('12-widget-next'); await tap(mine(/previous/i)); ok('and back', await until(async () => await hash() === w0), w0); await W(1500);
// The cloth on it goes by while the radio plays. Animations are off on test systems, and with them off it has to stand.
{ const box = nodes().find(mine(/^pause$/i)), shot = () => { const b = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1 << 28 }), w = b.readUInt32LE(0); return { w, px: b.subarray(16) }; };
  const moved = async () => { const a = shot(); await W(1800); const b = shot(), top = Math.round(box.y - box.h * 3.2); let n = 0; for (let y = Math.max(0, top); y < box.y + box.h / 2; y++) for (let x = Math.round(box.x - box.w / 2); x < a.w - 60; x += 3) if (a.px[(y * a.w + x) * 4] !== b.px[(y * a.w + x) * 4]) n++; return n; };
  const most = async () => { const l = []; for (let i = 0; i < 4; i++) l.push(await moved()); return l; }; // how much differs depends on how far it went between two pictures
  const before = await most(); sh('settings put global animator_duration_scale 1'); await tap(mine(/next/i)); await W(6000); const live = await most(); see('14-widget-moves'); sh('settings put global animator_duration_scale 0'); await tap(mine(/previous/i)); await W(5000);
  ok('the cloth moves while it plays, and stands where animations are off', Math.min(...live) > 2 * Math.max(60, ...before) && Math.max(...before) < 60, `${before} | ${live}`); }
// Words too long for their place go by on it, evenly and only to the left, and stand where animations are off.
{ const LONG = 'Nightcap - #323 - 2026-12-26 - me and my very long mix name (part 2)', words = nodes().find((n) => n.id === APP + ':id/words'), dp = parseInt(/(\d+)\s*$/.exec(sh('wm density'))[1]) / 160, low = words.h / dp < 34; // too low for a song: there the station's name is the long one
  const say = (x) => page(`navigator.mediaSession.metadata = new MediaMetadata(${JSON.stringify(low ? { title: 'Dense', artist: 'Dense', album: x.replaceAll(' ', '-') } : { title: x, artist: 'Dense', album: 'Hirschmilch Chillout' })}), 1`);
  const film = async (n) => { const l = []; for (let i = 0; i < n; i++) { const t = Date.now(), b = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1 << 28 }), w = b.readUInt32LE(0), a = Math.round(words.x - words.w / 2 + words.h * 0), y1 = Math.round(words.y - words.h / 2), y2 = Math.round(words.y + words.h / 2); l.push({ t, rows: Array.from({ length: y2 - y1 }, (_, y) => Array.from({ length: Math.round(words.w) }, (_, x) => b[16 + ((y + y1) * w + x + a) * 4 + 1])) }); } return l; };
  // How far the lower half went between two pictures: the shift at which they are most alike.
  const shift = (a, b) => { const W2 = a.rows[0].length, from = Math.floor(a.rows.length * (low ? 0 : 0.55)), left = Math.round(W2 * 0.12), right = Math.round(W2 * 0.86); let best = [Infinity, 0], none = 0; for (let d = -Math.round(W2 * 0.2); d < W2 * 0.55; d++) { let sum = 0, n = 0; for (let y = from; y < a.rows.length; y += 2) for (let x = left; x < right; x++) { if (x + d < left || x + d >= right) continue; sum += Math.abs(b.rows[y][x] - a.rows[y][x + d]); n++; } if (n && sum / n < best[0] - 1e-9) best = [sum / n, d]; if (d === 0) none = sum / n; } return { d: none < 0.6 ? 0 : best[1], miss: best[0] }; };
  await say(LONG); await W(2500); const s = await film(4); see('15-widget-long'); ok('a long song stands where animations are off', s.slice(1).every((x, i) => shift(s[i], x).d === 0));
  sh('settings put global animator_duration_scale 1'); await say(LONG + ' 2'); await W(1200); const l = await film(26); see('16-widget-long-goes'); const v = l.slice(1).map((x, i) => { const g = shift(l[i], x); return [Math.round(g.d / dp), x.t - l[i].t, Math.round(g.miss * 10) / 10]; });
  const went = v.filter((x) => x[0] !== 0).length, back = v.filter((x) => x[0] < -1).length; ok('a long song goes by, only forwards', went >= 5 && back <= 1, JSON.stringify(v)); for (const i of [6, 12, 18]) { await W(900); see(`17-widget-long-${i}`); }
  await say('Short'); await W(2000); const q = await film(4); ok('a short one stands', q.slice(1).every((x, i) => shift(q[i], x).d === 0)); sh('settings put global animator_duration_scale 0'); }
await tap(mine(/^pause$/i)); ok('pause on it', await until(() => media().state === 2)); await W(1500); ok('and it shows play again', nodes().some(mine(/^play$/i)));
sh(`am kill ${APP}; am force-stop com.android.chrome`); await W(1500); await tap(mine(/^play$/i)); ok('play again', await until(() => media().state === 3 && sounds(), 40000));
sh('cmd uimode night yes'); await W(2500); see('13-widget-night'); sh('cmd uimode night no');
writeFileSync('seen/log.txt', adb('logcat', '-d')); const crash = adb('logcat', '-d', '-b', 'crash'); ok('no crash', !crash.includes(APP), crash.split('\n').filter((l) => /Exception|at io\.github|FATAL/.test(l)).slice(0, 8).join('\n'));
if (bad) console.log('why it ended:\n' + sh(`dumpsys activity exit-info ${APP}`).slice(0, 5000));
if (bad) console.log(adb('logcat', '-d', '-b', 'all').split('\n').filter((l) => /am_kill|am_proc_died|am_anr|am_crash|lowmemorykiller|killinfo|ActivityManager: (Killing|Process .* has died|ANR|Force stopping)|Fatal signal|installPackage|chromium.*(FATAL|CHECK|crash)/i.test(l) && !/monkey|shell/.test(l)).slice(-40).join('\n'));
if (bad) console.log(adb('logcat', '-d').split('\n').filter((l) => /AndroidRuntime|rolledbytwo.*(E |denied|not allowed)|chromium.*(Uncaught|ERROR)|ForegroundService/i.test(l)).slice(-25).join('\n'));
console.log(bad ? `${bad} bad` : 'all good'); process.exit(bad ? 1 : 0);
