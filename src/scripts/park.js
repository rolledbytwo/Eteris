// A TV that moves its own pointer also counts what is hidden: it marks the whole box around it, and OK then opens something nobody sees.
// So parts of the page that are hidden wait outside of it, in a closed window, and come back to their place when they are shown.
export function park(els) {
  const lot = document.createElement('dialog'); lot.id = 'park'; document.getElementById('app').append(lot);
  for (const el of els) {
    const spot = document.createComment(''); el.before(spot);
    const put = (away) => { if (away === (el.parentNode === lot)) return; if (away) lot.append(el); else spot.after(el); };
    Object.defineProperty(el, 'hidden', { configurable: true, get: () => el.hasAttribute('hidden'), set(yes) { el.toggleAttribute('hidden', !!yes); put(!!yes); } });
    put(el.hidden);
  }
}
