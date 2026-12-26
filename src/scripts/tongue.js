// Which language, and only that one loaded before the page starts.
import zones from '../data/zones.json';
import * as en from '../lang/en.js';
// The menu. A new language is one more file in lang/ and a line here.
export const tongues = { en: 'English', lt: 'Lietuvių', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português', it: 'Italiano', pl: 'Polski', tr: 'Türkçe', uk: 'Українська', ru: 'Русский', ja: '日本語', ko: '한국어', zh: '中文', hi: 'हिन्दी', id: 'Bahasa Indonesia' };
let saved; try { saved = JSON.parse(localStorage.getItem('eteris.lang')); } catch {}
// The country the device is in, told by its time zone. If that says nothing, by its language.
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const here = Object.keys(zones).find((c) => zones[c].split(' ').includes(zone)) ?? (() => { try { return new Intl.Locale(navigator.language).region ?? ''; } catch { return ''; } })();
// What is picked in the menu, else Lithuanian in Lithuania, else the language of the device if it is here, else English.
const own = (navigator.language ?? '').split('-')[0].toLowerCase();
// A shared link carries the language of the one who sent it. It counts for those who have not picked one.
const sent = Object.keys(tongues).find((k) => new URLSearchParams(window.came?.search ?? location.search).has(k));
export let lang = tongues[saved] ? saved : sent ? sent : here === 'LT' ? 'lt' : tongues[own] ? own : 'en';
export const book = {};
const files = import.meta.glob(['../lang/*.js', '!../lang/en.js']);
// English is always at hand, for when the file of another language does not arrive.
const file = (l) => (l === 'en' ? Promise.resolve(en) : files[`../lang/${l}.js`]());
export const ready = file(lang).catch(() => en).then((x) => Object.assign(book, x));
// Another one while the page is open. The last one asked for wins.
let asked;
export async function turn(to) { asked = to; const x = await file(to); if (asked !== to) return false; Object.assign(book, x); lang = to; return true; }
