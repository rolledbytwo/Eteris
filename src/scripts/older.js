// Small things that browsers of a few years ago, as in TVs, do not know yet.
for (const C of [Array, String]) C.prototype.at ??= function (n) { n = Math.trunc(n) || 0; return this[n < 0 ? this.length + n : n]; };
Object.hasOwn ??= (o, k) => Object.prototype.hasOwnProperty.call(o, k);
Element.prototype.replaceChildren ??= function (...all) { while (this.firstChild) this.firstChild.remove(); this.append(...all); };
// Styles that depend on the room there is came with Chrome 105. Before that they are worked out by a script.
export const dressed = CSS.supports('container-type:inline-size') ? Promise.resolve() : import('./old.js').then((x) => x.dress(), () => {});
