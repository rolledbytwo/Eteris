// Where a thing is on the screen, in the same measure as the pointer. On TVs and very large screens parts of the page are enlarged with zoom,
// and browsers before Chrome 128, nearly all TVs, then tell the place as if they were not.
let fair; const known = new Map();
function honest() {
  if (fair === undefined) { const e = document.body.appendChild(document.createElement('div')); e.style.cssText = 'position:fixed;width:10px;height:0;zoom:2'; fair = Math.round(e.getBoundingClientRect().width) !== 10; e.remove(); }
  return fair;
}
function scale(el) {
  if (!el) return 1; if (known.has(el)) return known.get(el);
  if (!known.size) setTimeout(() => known.clear());
  const k = scale(el.parentElement) * (parseFloat(getComputedStyle(el).zoom) || 1); known.set(el, k); return k;
}
export function rect(el) {
  const r = el.getBoundingClientRect(); if (honest()) return r;
  const k = scale(el); return k === 1 ? r : new DOMRect(r.x * k, r.y * k, r.width * k, r.height * k);
}
