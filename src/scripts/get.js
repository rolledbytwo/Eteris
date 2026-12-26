// The download page: its words, the woven cloth, and the file for the device in hand put first.
import { decimal, get as t } from './words.js';
import { weave } from './weave.js';
import { sums } from './sums.js';
const at = (s) => document.querySelector(s), ua = navigator.userAgent;
const mine = /android/i.test(ua) ? 'android' : /iphone|ipad/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : /windows/i.test(ua) ? 'windows' : /mac/i.test(ua) ? 'mac' : /linux/i.test(ua) && !/tizen|web0s|smart-?tv|CrOS/i.test(ua) ? 'linux' : '';
document.title = t.title; at('#h2').textContent = t.app; at('#lead').textContent = /android|iphone/.test(mine) ? t.phone : t.lead; at('#back').setAttribute('aria-label', t.back);
for (const li of document.querySelectorAll('#apps li')) {
  const { id } = li.dataset, a = li.querySelector('a'), size = a && +a.dataset.mb ? `${+a.dataset.mb % 1 ? decimal(+a.dataset.mb) : a.dataset.mb} MB` : '';
  li.querySelector('p').textContent = t[id];
  if (a) { a.textContent = 'ready' in li.dataset ? t.get : t.soon; if (a.href) a.setAttribute('aria-label', `${t.get}, ${li.querySelector('h2').textContent}`); }
  if (id !== mine) continue;
  li.parentElement.prepend(li); li.classList.add('mine');
  if (a?.href) { const m = at('#main'); m.href = a.href; m.children[0].textContent = `${t.for} ${li.querySelector('h2').textContent}`; m.children[1].textContent = size; m.hidden = false; }
}
// How many downloads, for the owner. Nothing about who.
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem('eteris.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('eteris.' + k, JSON.stringify(v)); } catch {} } };
const told = sums(keep, import.meta.env.PUBLIC_SONGS_URL || 'https://eteris-songs.rolledbytwo.workers.dev/songs');
document.addEventListener('click', (e) => { const a = e.target.closest('#main,#apps a'), id = a && (a.id === 'main' ? mine : a.closest('li').dataset.id); if (a?.href && id !== 'iphone') { told.did('feature', `download ${id}`); told.flush(); } });
function cloth() {
  const c = at('.cloth canvas'), box = c.parentElement, cell = box.clientWidth / 17 > 9 ? box.clientWidth / 34 : box.clientWidth / 17;
  const d = weave(c, 'eteris', '#a63a33', '#fbeadd', Math.round(box.clientWidth / cell / 17), box.clientHeight / cell);
  c.style.width = d.W * cell + 'px'; c.style.height = c.height * cell + 'px';
}
cloth(); addEventListener('resize', cloth);
