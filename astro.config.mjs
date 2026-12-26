import { defineConfig } from 'astro/config';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// The page picks its language first and then starts, so tell the browser at once which parts it will need after that.
// `sums` also holds the words of the language
const early = { name: 'early', hooks: { 'astro:build:done': ({ dir }) => {
  const at = (p) => fileURLToPath(new URL(p, dir)), files = readdirSync(at('_astro')), base = (process.env.BASE ?? '/').replace(/\/?$/, '/');
  for (const [page, parts] of [['index.html', ['tongue', 'sums', 'app']], ['app/index.html', ['tongue', 'sums', 'get']]]) {
    const links = parts.map((p) => files.find((f) => new RegExp(`^${p}\\.[^.]+\\.js$`).test(f))).map((f) => { if (!f) throw new Error('a part of ' + page + ' is missing'); return `<link rel="modulepreload" href="${base}_astro/${f}">`; }).join('');
    writeFileSync(at(page), readFileSync(at(page), 'utf8').replace('</head>', links + '</head>'));
  }
} } };
export default defineConfig({
  integrations: [early],
  base: process.env.BASE ?? '/',
  build: { inlineStylesheets: 'always', concurrency: 8 },
  // Browsers in TVs are often years behind.
  vite: { build: { target: ['chrome85', 'safari14', 'firefox85'], cssTarget: ['chrome88', 'safari14'] } },
  devToolbar: { enabled: false },
});
