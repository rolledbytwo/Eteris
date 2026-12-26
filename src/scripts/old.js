// For browsers without container queries: the page's own styles once more, with the parts for the room there is now, and with older names for a few selectors.
const RULE = /@container\s*([\w-]*)\s*((?:\([^()]*\)(?:\s*and\s*)?)+)\s*\{/g;
/** Does "(width>=560px) and (width<=799px)" hold for this width? */
export const holds = (when, width) => [...when.matchAll(/\(([^()]*)\)/g)].every(([, x]) => { const m = /^(?:(min|max)-)?width\s*(:|<=|>=|<|>)\s*([\d.]+)px$/.exec(x.trim()); if (!m) return false; const n = +m[3], op = m[1] === 'min' ? '>=' : m[1] === 'max' ? '<=' : m[2]; return op === '>=' ? width >= n : op === '<=' ? width <= n : op === '<' ? width < n : op === '>' ? width > n : width === n; });
/** The styles with every container part either put in place or left out. room(name, inner) tells how wide its container is. */
export function settle(css, room) {
  let out = '', at = 0, m; RULE.lastIndex = 0;
  while ((m = RULE.exec(css))) {
    let end = RULE.lastIndex, deep = 1; while (deep && end < css.length) { const c = css[end++]; if (c === '{') deep++; else if (c === '}') deep--; }
    const inner = css.slice(RULE.lastIndex, end - 1), width = room(m[1], inner); out += css.slice(at, m.index);
    if (holds(m[2], width)) out += inner.replace(/([\d.]+)cqw/g, (_, n) => (n * width) / 100 + 'px');
    at = RULE.lastIndex = end;
  }
  return out + css.slice(at);
}
const can = (x) => { try { return CSS.supports(`selector(${x})`); } catch { return false; } };
export function dress() {
  const style = [...document.querySelectorAll('style')].find((e) => e.textContent.includes('@container')); if (!style) return;
  let css = style.textContent.replace(/color-mix\(in srgb,\s*var\(--ink\) \d+%,\s*transparent\)/g, 'rgba(128,128,128,.6)');
  if (!can(':is(a)')) css = css.replaceAll(':is(', ':-webkit-any(');
  if (!can(':focus-visible')) css = css.replaceAll(':focus-visible', ':focus');
  const wide = (e) => (e ? e.clientWidth : 0), tuner = document.getElementById('tuner'), drive = document.getElementById('drive'), head = document.querySelector('main>header');
  let was = ''; const put = () => {
    const next = settle(css, (name, inner) => (name === 'head' ? wide(head) : inner.includes('.gates') ? wide(drive) || innerWidth : wide(tuner))); if (next !== was) style.textContent = was = next;
  };
  put(); if (window.ResizeObserver) { const o = new ResizeObserver(put); for (const e of [tuner, drive, head]) if (e) o.observe(e); } addEventListener('resize', put);
}
