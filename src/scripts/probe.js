// What the remote really sends, shown on the TV itself. Opened by typing "tvtest" in the search; nothing leaves the screen.
const name = (e) => (!e || e === document.body || !e.dataset ? '-' : e.id || e.dataset.kind || e.dataset.moment || e.dataset.id || Object.keys(e.dataset)[0] || e.tagName.toLowerCase());
const near = (e) => name(e instanceof Element ? e.closest('a[href],button,select,input') : null);
const box = document.createElement('pre'), lines = [], t0 = performance.now(); let was = '', count = 0;
box.id = 'probe'; box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;margin:0;padding:12px 16px;max-width:46vw;background:#000;color:#fff;font:18px/1.35 monospace;white-space:pre-wrap;pointer-events:none';
function put(kind, text, same) {
  const at = ((performance.now() - t0) / 1000).toFixed(2), last = lines[lines.length - 1];
  if (same && last?.kind === kind) Object.assign(last, { text, n: last.n + 1 }); else lines.push({ kind, text, n: 1, at, no: ++count });
  while (lines.length > 15) lines.shift(); draw();
}
const draw = () => { box.textContent = head + '\n' + lines.map((l) => `${l.no} ${l.at} ${l.kind}${l.n > 1 ? ' x' + l.n : ''} ${l.text}`).join('\n'); };
const app = performance.getEntriesByType('resource').map((r) => /app\.([\w-]+)\.js/.exec(r.name)?.[1]).find(Boolean) ?? '?';
const head = `${app} Chrome ${/Chrom\w*\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? '?'} ${innerWidth}x${innerHeight} @${devicePixelRatio} zoom ${getComputedStyle(document.querySelector('main')).zoom} ${document.documentElement.className}`;
function frame() { const now = `${name(document.querySelector('.aim'))} / ${name(document.activeElement)}`; if (now !== was) { was = now; put('FRAME', now); } }
const soon = () => setTimeout(frame, 40);
let from = null;
addEventListener('mousemove', (e) => { const last = lines[lines.length - 1]; if (last?.kind !== 'mouse') from = [e.clientX, e.clientY]; put('mouse', `${from} > ${e.clientX},${e.clientY} by ${e.movementX},${e.movementY} on ${near(e.target)}${e.isTrusted ? '' : ' made'}`, true); soon(); }, true);
for (const k of ['keydown', 'keyup']) addEventListener(k, (e) => { put(k === 'keydown' ? 'KEY' : 'up', `${e.key} ${e.keyCode}${e.repeat ? ' held' : ''}`, e.repeat); soon(); }, true);
for (const k of ['mousedown', 'click']) addEventListener(k, (e) => { put(k, `${e.clientX},${e.clientY} on ${near(e.target)} ${e.detail}`); soon(); }, true);
for (const k of ['wheel', 'touchstart']) addEventListener(k, (e) => put(k, near(e.target), true), { capture: true, passive: true });
addEventListener('focusin', (e) => { put('focus', name(e.target)); }, true);
export function open() { document.body.append(box); draw(); frame(); }
