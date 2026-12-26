// The window for sharing favourites: a square to scan and a code to type, and on the other side the question what to do with them.
import { LINK } from './share.js';
import { t } from './words.js';
const $ = (id) => document.getElementById(id);
export function linking({ share, know, add, tv }) {
  const d = $('link'); let turn = 0, beat, asked = null, ready = 0;
  const tell = (x) => { $('link-n').textContent = x; };
  const count = () => { $('link-stop').hidden = share.n < 2; tell(share.n > 1 ? `${t.shareN}: ${share.n}` : t.shareWait); };
  const side = (got) => { $('give').hidden = !!got; $('got').hidden = !got; if (!d.open) { d.showModal(); d.scrollTop = 0; } };
  const words = () => { // said again when the language changes
  for (const [id, x] of [['link-h', t.share], ['link-p', t.shareHow], ['link-o', t.shareOnly], ['link-l', t.shareType], ['link-copy', t.shareLink], ['link-stop', t.shareStop], ['got-h', t.shareAsk], ['got-no', t.close]]) $(id).textContent = x;
  for (const [id, a, b] of [['got-same', t.shareSame, t.shareSame2], ['got-once', t.shareOnce, t.shareOnce2]]) $(id).replaceChildren(...[['b', a], ['small', b]].map(([k, x]) => Object.assign(document.createElement(k), { textContent: x })));
  $('link-x').setAttribute('aria-label', t.close);
  };
  words(); $('link-x').onclick = $('got-no').onclick = () => d.close();

  async function give(again) {
    const me = ++turn; clearInterval(beat); side(false); if (!again) $('link-in').value = ''; $('qr').innerHTML = ''; $('link-code').textContent = ''; $('link-copy').hidden = true; $('link-copy').textContent = t.shareLink; $('link-stop').hidden = true; tell(t.busy);
    try {
      const key = await share.open(); if (me !== turn) return; const [code, { square }] = await Promise.all([share.code(), import('./qr.js')]); if (me !== turn) return;
      square($('qr'), LINK + key); $('link-code').textContent = `${code.slice(0, 3)} ${code.slice(3)}`; ready = Date.now(); count(); $('link-copy').hidden = tv || !navigator.clipboard;
      $('link-copy').onclick = () => navigator.clipboard.writeText(LINK + key).then(() => { $('link-copy').textContent = t.copied; }, () => {});
      // While the window is open it looks whether the other device has come, for as long as the code holds.
      beat = setInterval(() => { if (Date.now() - ready > 600e3) { give(true); return; } if (!document.hidden) share.sync().then(() => { if (me === turn) count(); }, () => {}); }, 4000);
    } catch { if (me === turn) { tell(t.shareOff); beat = setInterval(() => give(true), 5000); } } // tries again by itself
  }
  async function got(key) {
    if (share.key === key) { give(); return; } // linked already
    const me = ++turn; clearInterval(beat); asked = null; side(true); $('got-n').textContent = t.busy; for (const id of ['got-same', 'got-once']) $(id).disabled = true;
    try { const ids = await share.peek(key); if (me !== turn) return; const known = await know(ids); if (me !== turn) return; asked = { key, ids }; $('got-n').textContent = known.slice(0, 6).join(', ') + (known.length > 6 ? ` +${known.length - 6}` : ''); $('got-same').disabled = false; $('got-once').disabled = !ids.length; $('got-same').focus(); }
    catch { if (me === turn) $('got-n').textContent = t.shareOff; }
  }
  const done = (f) => async () => { if (!asked) return; const me = turn, a = asked; asked = null; $('got-n').textContent = t.busy; try { await f(a); if (me !== turn) return; $('got-n').textContent = t.shareDone; setTimeout(() => { if (me === turn) d.close(); }, 1100); } catch { if (me === turn) { asked = a; $('got-n').textContent = t.shareOff; } } };
  $('got-same').onclick = done((a) => share.join(a.key)); $('got-once').onclick = done((a) => add(a.ids));
  $('link-f').onsubmit = async (e) => {
    e.preventDefault(); const code = $('link-in').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!code) return;
    try { got(await share.find(code)); } catch (x) { tell(x === 404 ? t.shareBad : t.shareOff); $('link-in').select(); }
  };
  $('link-stop').onclick = async () => { turn++; await share.leave(); d.close(); };
  d.addEventListener('close', () => { if (d.open) return; /* opened again already, for something else */ turn++; clearInterval(beat); });
  return { give, got, words };
}
