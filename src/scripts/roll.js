// Words that do not fit go by, like on a car radio: they stand long enough to be read from the start, glide on until their beginning is back, and stand again.
// Whatever fits never moves. Without this, or where somebody asked for less movement, the end of a long line is dots.
const still = matchMedia('(prefers-reduced-motion:reduce)'), REST = 2400, SPEED = 2.5; // heights of a letter in a second
const born = new Map(); // since when a text goes by: drawn anew, it goes on from where it was
/** Back to plain text, so that it can be measured. */
export const bare = (e) => { if (e.firstElementChild?.localName === 'roll-on') { e.classList.remove('rolls'); e.textContent = e.textContent; } };
function fit(e) {
  const text = e.textContent, on = e.firstElementChild?.localName === 'roll-on', wide = e.clientWidth;
  if (on && e.firstElementChild.dataset.w === `${wide}`) return;
  bare(e); if (!wide || still.matches || !e.animate || e.children.length || e.scrollWidth <= wide + 1) return;
  const run = document.createElement('roll-on'), size = parseFloat(getComputedStyle(e).fontSize); run.textContent = run.dataset.t = text; e.classList.add('rolls'); e.replaceChildren(run); run.dataset.w = e.clientWidth;
  // The second copy is drawn after the first (site.css); one turn is the way to it.
  const way = run.offsetWidth / 2, all = REST + (way / (size * SPEED)) * 1000, since = born.get(text) ?? document.timeline.currentTime;
  const a = run.animate([{ transform: 'none' }, { transform: 'none', offset: REST / all, easing: 'cubic-bezier(.06,0,.94,1)' }, { transform: `translate3d(${-way}px,0,0)` }], { duration: all, iterations: Infinity });
  a.startTime = since; born.delete(text); born.set(text, since); if (born.size > 40) born.delete(born.keys().next().value);
}
/** Minds the lines that `lines(box)` gives, whenever something in the box changes. */
export function roll(box, lines = (b) => b.children, watch = {}) {
  let due = 0; const look = () => { due = 0; for (const e of lines(box)) if (e.localName !== 'button') fit(e); seen.takeRecords(); }, soon = () => { due ||= requestAnimationFrame(look); };
  const seen = new MutationObserver(soon); seen.observe(box, { childList: true, subtree: true, characterData: true, ...watch }); new ResizeObserver(soon).observe(box); still.addEventListener?.('change', soon); document.fonts?.ready.then(soon);
}
/** In a list only the station that is on goes by, and the one pointed at. All of them at once would be a mess. */
export function rollRow(box) {
  let over = null; const turn = (to) => { if (to === over) return; const was = over; over = to; if (was && !was.matches('[aria-current=true]')) for (const e of was.children) bare(e); if (to) for (const e of to.children) if (e.matches('b,span')) { born.delete(e.textContent); fit(e); } };
  roll(box, (b) => { if (over && !over.isConnected) over = null; const all = [...b.querySelectorAll('[aria-current=true]'), over].filter(Boolean); for (const e of b.querySelectorAll('.rolls')) if (!all.includes(e.parentElement)) bare(e); return all.flatMap((r) => [...r.children].filter((e) => e.matches('b,span'))); }, { attributes: true, attributeFilter: ['aria-current'] });
  const row = (e) => e.target.closest?.('a,button') ?? null;
  box.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && turn(row(e))); box.addEventListener('pointerleave', () => turn(null)); box.addEventListener('focusin', (e) => turn(row(e))); box.addEventListener('focusout', () => turn(null));
}
