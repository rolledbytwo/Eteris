// The top row on a TV: four plain buttons side by side, like the tabs under them. With a text field and lists in it a TV may take the
// whole row for one thing. The real field and lists wait in the closed window of park.js; the field stands in the row only while it is typed in.
import { menu } from './remote.js';
const button = (look, name, text) => { const b = document.createElement('button'); b.className = look; b.setAttribute('aria-label', name); b.append(Object.assign(document.createElement('span'), { textContent: text })); return b; };
export function toprow() {
  const names = [], lot = document.getElementById('park'), q = document.getElementById('q'), name = (el) => el.getAttribute('aria-label') ?? '';
  for (const box of document.querySelectorAll('.find .land, .find .lang')) {
    const select = box.querySelector('select'), b = button(box.className, name(select), box.querySelector('span').textContent);
    names.push(() => { b.setAttribute('aria-label', name(select)); if (!select.id) b.firstChild.textContent = select.value.toUpperCase(); }); b.id = select.id ? 'ask-place' : 'ask-tongue'; b.onclick = () => menu(select, b); lot.append(select); box.replaceWith(b);
  }
  const ask = button('', name(q), ''); ask.id = 'ask';
  const label = () => { ask.firstChild.textContent = q.value || q.placeholder; ask.classList.toggle('full', !!q.value); };
  const back = () => setTimeout(() => { if (document.activeElement === q || !q.closest('.find')) return; q.classList.remove('aim'); label(); q.replaceWith(ask); lot.append(q); });
  const type = () => { if (!q.closest('.find')) { ask.replaceWith(q); q.classList.remove('aim'); } q.focus(); };
  ask.onclick = type; q.addEventListener('blur', back); label(); q.replaceWith(ask); lot.append(q);
  names.push(() => { ask.setAttribute('aria-label', name(q)); label(); });
  return { label, type, words: () => names.forEach((f) => f()) };
}
