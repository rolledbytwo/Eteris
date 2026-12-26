// Puts the small player together: everything it runs is inside, as the Chrome store asks.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), out = at('dist');
await build({ root: at('.'), base: './', configFile: false, logLevel: 'warn', publicDir: false,
  build: { outDir: out, emptyOutDir: true, target: 'chrome116', assetsInlineLimit: 0, modulePreload: false, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { popup: at('popup.html'), player: at('player.html'), back: at('back.js') }, output: { entryFileNames: (c) => (c.name === 'back' ? 'back.js' : 'x/[name]-[hash].js'), chunkFileNames: 'x/[name]-[hash].js', assetFileNames: 'x/[name]-[hash][extname]' } } } });
cpSync(at('manifest.json'), `${out}/manifest.json`); for (const n of [16, 32, 48, 128]) cpSync(at(`icons/icon-${n}.png`), `${out}/icon-${n}.png`);
const open = JSON.parse(readFileSync(at('../pc/words.json'), 'utf8')); // the same words as in the computer app's menu
const CODES = { pt: ['pt_BR', 'pt_PT'], zh: ['zh_CN'] };
for (const f of readdirSync(at('../src/lang'))) {
  const l = f.slice(0, -3), { ui } = await import(`../src/lang/${f}`); const words = { about: ui.addon, toggle: ui.addonKey, next: ui.next, open: open[l][0], random: open[l][5], hint: ui.oneClick };
  for (const code of CODES[l] ?? [l]) { mkdirSync(`${out}/_locales/${code}`, { recursive: true }); writeFileSync(`${out}/_locales/${code}/messages.json`, JSON.stringify(Object.fromEntries(Object.entries(words).map(([k, message]) => [k, { message }])))); }
}
// The store gives the player its own number and wants no key in it. By hand, the key keeps the number the site knows.
const whole = readFileSync(`${out}/manifest.json`, 'utf8'); writeFileSync(`${out}/manifest.json`, whole.replace(/  "key": .*\n/, ''));
rmSync(at('eteris-chrome.zip'), { force: true }); execFileSync('zip', ['-qrX', '../eteris-chrome.zip', '.'], { cwd: out }); writeFileSync(`${out}/manifest.json`, whole);
// One more without languages in the manifest, simpler to unpack by hand for a try.
const easy = at('dist-try'), { ui } = await import('../src/lang/en.js'); rmSync(easy, { recursive: true, force: true }); cpSync(out, easy, { recursive: true }); rmSync(`${easy}/_locales`, { recursive: true });
const plain = readFileSync(at('manifest.json'), 'utf8').replace(', "default_locale": "en"', '').replace('__MSG_about__', ui.addon).replace('__MSG_toggle__', ui.addonKey).replace('__MSG_next__', ui.next); writeFileSync(`${easy}/manifest.json`, plain);
rmSync(at('eteris-try.zip'), { force: true }); execFileSync('zip', ['-qrX', '../eteris-try.zip', '.'], { cwd: easy });
console.log(readdirSync(out).join(' '), Math.round(readFileSync(at('eteris-chrome.zip')).length / 1024), 'KB');
