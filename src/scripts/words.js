import { book, here, lang, tongues, turn } from './tongue.js';
export { here, lang, tongues };
export let t, get, short, names;
const back = new Map(), flat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function take() {
  ({ ui: t, get, short, names } = book); document.documentElement.lang = { pt: 'pt-BR', zh: 'zh-Hans' }[lang] ?? lang;
  back.clear(); for (const [text, own] of Object.entries(names)) if (!back.has(flat(own))) back.set(flat(own), text.toLowerCase());
}
take();
export const swap = async (to) => { const yes = await turn(to); if (yes) take(); return yes; };
// Moments, genres and descriptions. The data files hold English and Lithuanian, the rest is in lang/.
export const phrase = (text) => names[text] ?? text;
export const called = (x) => (lang === 'lt' && x.lt) || phrase(x.en);
// "Klassik" or "ジャズ" typed in the search is a genre the world list knows by its English name.
export const english = (q) => back.get(flat(q)) ?? q;
export const decimal = (n) => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
