import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// world.js is written for the bundler; give it plain Node's import and env.
const data = new URL('../src/data/stations.json', import.meta.url);
const code = readFileSync(new URL('../src/scripts/world.js', import.meta.url), 'utf8')
  .replace("'../data/stations.json'", `'${data}' with { type: 'json' }`)
  .replace("'../data/genres.js'", `'${new URL('../src/data/genres.js', import.meta.url)}'`).replace("'../data/blocked.js'", `'${new URL('../src/data/blocked.js', import.meta.url)}'`)
  .replace("'../data/shaky.json'", `'${new URL('../src/data/shaky.json', import.meta.url)}' with { type: 'json' }`)
  .replace(/import \{ english, lang, t \}.*/, "const lang = 'lt', t = { radio: 'Radijas' }, english = (q) => q;").replaceAll('import.meta.env.PUBLIC_PREVIEW', 'undefined');
const names = readFileSync(new URL('../src/scripts/names.js', import.meta.url), 'utf8').replace("'../data/stations.json'", `'${data}' with { type: 'json' }`), namesAt = 'data:text/javascript,' + encodeURIComponent(names);
const { clean, landOf, shy, tidy } = await import('data:text/javascript,' + encodeURIComponent(code.replace("'./names.js'", () => JSON.stringify(namesAt))));
const raw = (o) => ({ stationuuid: 'abc', name: 'X', countrycode: 'FR', url_resolved: 'https://a/b', tags: '', ...o });

test('countries are understood with and without Lithuanian endings', () => {
  for (const [q, c] of [['Prancūzija', 'FR'], ['prancuzijos', 'FR'], ['latvija', 'LV'], ['lenkij', 'PL'], ['Vokietija', 'DE'], ['Japan', 'JP'], ['japonija', 'JP'], ['usa', 'US'], ['germany', 'DE']]) assert.equal(landOf(q), c, q);
  for (const q of ['nova', 'fip', 'indie', 'folk', 'dance', 'rock', 'chill', 'soul', 'latin']) assert.equal(landOf(q), null, q);
  for (const [q, c] of [['anglija', 'GB'], ['olandijos', 'NL'], ['korėja', 'KR'], ['JAV', 'US'], ['indija', 'IN'], ['kinija', 'CN'], ['graikija', 'GR'], ['maltos', 'MT']]) assert.equal(landOf(q), c, q);
});
test('foreign station names are cleaned', () => {
  assert.equal(tidy(raw({ name: 'Deutschlandfunk Nova | DLF | AAC 192k' })).name, 'Deutschlandfunk Nova');
  assert.equal(tidy(raw({ name: '\t -=Hot FM=- ' })).name, 'Hot FM');
  assert.equal(tidy(raw({ url_resolved: 'http://a/b' })), null);
  assert.equal(tidy(raw({ name: ' ' })), null);
  assert.equal(tidy(raw({ name: 'Radio ZET 107.5 FM' })).mhz, 107.5);
  assert.equal(tidy(raw({ name: 'Radio 128' })).mhz, 0);
  assert.equal(tidy(raw({ name: 'Громадське радіо' })).name, 'Громадське радіо');
  assert.equal(tidy(raw({ name: 'IBIZA CHILLOUT LOUNGE - Ambient, Deep House' })).name, 'IBIZA CHILLOUT LOUNGE');
  assert.equal(tidy(raw({ name: 'KEXP: The greatest radio station in the world' })).name, 'KEXP');
  assert.equal(tidy(raw({ name: 'LRT Opus', countrycode: 'LT' })), null);
});
test('every sash can be drawn', async () => {
  const { weave } = await import('../src/scripts/weave.js');
  const canvas = { getContext: () => ({ fillRect() {} }) };
  for (let i = 0; i < 400; i++) assert.ok(weave(canvas, 'w-' + i * 7919, '#000', '#fff', 1, 80).H);
});
test('a station is in a music type only when that is its main thing', async () => {
  const { plays } = await import('../src/data/genres.js'), r = (name, tags) => ({ name, tags });
  const out = [['Christmas Hits Radio NL', 'season,seasonal,xmas,xmas rock'], ['DJ DUGEM', 'dance,easy listening,general,local music,pop,pop rock'], ['Anon.FM', 'anime,dnb,downtempo,experimental,jazz,psychedelic,rock,trance'], ['SWR3', 'news,pop,rock'], ['Power POP', '1970s,1980s,1990s,2000s,pop,rock']];
  for (const [n, t] of out) assert.equal(plays(r(n, t), 'rokas'), false, n);
  for (const [n, t] of [['Slow Rock 90', '1990s,classic rock,general,rock,slow rock'], ['Rock Antenne', 'rock'], ['Megarock Radio', 'classic rock,hard rock,metal,requests']]) assert.equal(plays(r(n, t), 'rokas'), true, n);
  assert.equal(plays(r('DJ DUGEM', out[1][1]), 'sokiai'), true); assert.equal(plays(r('SWR3', out[3][1]), 'hitai'), true);
  assert.equal(plays(r('SomaFM Christmas Lounge', 'chillout,christmas'), 'rami'), false);
  assert.equal(plays(r('Jazz Radio', 'jazz'), 'dziazas'), true); assert.equal(plays(r('Fox News Radio', 'news'), 'naujienos'), true);
});
test('listening time adds up and ranks', async () => {
  const S = await import('../src/scripts/stats.js'), st = S.empty(), now = new Date(2026, 11, 25, 12).getTime(), old = now - 9 * 864e5;
  S.add(st, 'lrt', 7200, old); S.add(st, 'm1', 1200, now); S.add(st, 'rock', 3600, now); S.add(st, 'zip', 30, now); S.add(st, 'zip', -5, now);
  assert.deepEqual(S.rank(st, 'all', now).map((x) => x[0]), ['lrt', 'rock', 'm1']);
  assert.deepEqual(S.rank(st, 'week', now).map((x) => x[0]), ['rock', 'm1']);
  assert.equal(st.since, old); assert.equal(Object.keys(st.days).length, 1);
  assert.equal(S.lasted(3600, 'val.', 'min.'), '1 val.'); assert.equal(S.lasted(5400, 'val.', 'min.'), '1 val. 30 min.'); assert.equal(S.lasted(90, 'h', 'min'), '1 min');
  assert.equal(S.taste([['rock', 90], ['m1', 10]], [{ id: 'rokas', ids: ['rock'] }, { id: 'hitai', ids: ['m1'] }]).id, 'rokas');
});
test('values left at their default are not believed', async () => {
  const { mend, plays } = await import('../src/data/genres.js'), st = (o) => ({ name: '', homepage: '', tags: '', language: '', state: '', geo_lat: null, countrycode: '', ...o });
  assert.equal(mend(st({ name: 'Simulator FM', homepage: 'https://simulator.fm/', tags: 'pop', countrycode: 'AF' })).countrycode, '');
  assert.equal(mend(st({ name: 'Arman FM 98.1', language: 'dari,pashto', countrycode: 'AF' })).countrycode, 'AF');
  assert.equal(mend(st({ name: 'Radio Ghazal', tags: 'afghan music', countrycode: 'AF' })).countrycode, 'AF');
  assert.equal(mend(st({ name: 'Mosaique FM', countrycode: 'TN' })).countrycode, 'TN');
  assert.equal(plays(mend(st({ name: '103.9 rock', tags: 'classical', countrycode: 'HU' })), 'dziazas'), false);
  for (const name of ['Klassik Radio Bach', 'France Musique', 'Rondo Classic', 'Radio Clásica']) assert.equal(plays(mend(st({ name, tags: 'classical', countrycode: 'DE' })), 'dziazas'), true, name);
});
test('a station with another country\'s website and stream is moved there', async () => {
  const { mend, plays } = await import('../src/data/genres.js'), st = (o) => ({ name: '', homepage: '', url_resolved: '', tags: '', language: '', languagecodes: '', state: '', geo_lat: null, countrycode: '', ...o }), at = (o) => mend(st(o)).countrycode;
  assert.equal(at({ name: 'talkRADIO', homepage: 'https://www.talkradio.co.uk/', url_resolved: 'https://radio.talkradio.co.uk/stream', language: 'english', languagecodes: 'en', countrycode: 'UG' }), 'GB');
  assert.equal(at({ name: '107.3 BBC Radio Uganda', homepage: 'https://www.bbc.co.uk/', url_resolved: 'https://a.bbc.co.uk/x', languagecodes: 'en', countrycode: 'UG' }), 'UG');
  assert.equal(at({ name: 'Réunion La 1ère', homepage: 'https://la1ere.francetvinfo.fr/', url_resolved: 'https://x.radiofrance.fr/a', languagecodes: 'fr', countrycode: 'RE' }), 'RE');
  assert.equal(at({ name: 'BBC Pashto', homepage: 'https://a.bbc.co.uk/', url_resolved: 'https://b.bbc.co.uk/x', language: 'pashto', languagecodes: 'ps', countrycode: 'AF' }), 'AF');
  assert.equal(at({ name: 'Gachi Station #1', homepage: 'https://felixfester.neocities.org/', countrycode: 'AQ' }), '');
  assert.equal(plays(st({ name: 'Happy Hardcore', tags: 'electronic,hardcore' }), 'rokas'), false);
  assert.equal(plays(st({ name: 'Hardcore Punk', tags: 'hardcore,punk' }), 'rokas'), true);
  assert.equal(plays(st({ name: "181.FM - Kickin' Country", tags: 'country,pop,rock' }), 'hitai'), false);
  assert.equal(plays(st({ name: 'Dark Symphony Radio', tags: 'alternative,goth,hard rock,metal' }), 'dziazas'), false);
});
test('stations whose certificate browsers refuse are left out, and a good twin takes their place', () => {
  const l = clean([raw({ name: 'Twin', ssl_error: 1, url_resolved: 'https://bad/1' }), raw({ name: 'Twin', ssl_error: 0, url_resolved: 'https://good/1' }), raw({ name: 'Chifuru!', url_resolved: 'https://157.254.194.202/stream/nanahira@256' })]);
  assert.deepEqual(l.map((s) => s.streams[0]), ['https://good/1']);
});
test('stations that refuse most countries come last, and none is among the Moments', () => {
  const l = clean([raw({ stationuuid: '1', name: 'Techno One', url_resolved: 'https://trance-high.rautemusik.fm/' }), raw({ stationuuid: '2', name: 'Techno Two', url_resolved: 'https://epic-piano.com.example.org/x' })]);
  assert.deepEqual(l.map((s) => s.name), ['Techno Two', 'Techno One']);
  assert.ok(shy({ url: 'https://0nlineradio.radioho.st/90s' }) && !shy({ url: 'https://x.radiohost.de/a' }));
  const m = JSON.parse(readFileSync(new URL('../src/data/moments.json', import.meta.url)));
  assert.ok(Object.values(m).flat().every((x) => x.stations.length > 6 && !x.stations.some((s) => /^RM |Technolovers|^Epic /.test(s.name ?? ''))));
  for (const x of Object.values(m).flat()) assert.equal(new Set(x.stations.map((s) => s.id)).size, x.stations.length, x.id);
  const loved = new Set([...m.do, ...m.go].flatMap((x) => x.stations.map((s) => s.id)));
  for (const s of m.dig[0].stations) assert.ok((s.id === 'palanga' || (s.en && s.lt)) && !loved.has(s.id), s.name); // each gem says what it is, and is nowhere else
});
test('fine styles are told apart, and each has a name in both languages', async () => {
  const { suits, wants } = await import('../src/data/genres.js');
  const all = JSON.parse(readFileSync(new URL('../src/data/styles.json', import.meta.url))), items = all.flatMap((f) => f.items), of = (id) => items.find((x) => x.id === id);
  assert.equal(new Set(items.map((x) => x.id)).size, items.length);
  for (const x of [...all, ...items]) assert.ok(x.en && x.lt && (x.items || x.tags.length), x.id);
  const own = new Set(JSON.parse(readFileSync(data)).map((s) => s.id)); for (const x of [...all, ...items]) for (const id of x.own ?? []) assert.ok(own.has(id), id);
  const st = (name, tags) => ({ name, tags });
  assert.ok(suits(st('Punk FM', ''), of('punk')) > suits(st('Any FM', 'punk,ska'), of('punk')));
  assert.equal(suits(st('Any FM', 'pop,hits'), of('punk')), 0);
  assert.equal(suits(st('SomaFM Dub Step Beyond', 'dubstep'), of('dub')), 0); assert.ok(suits(st('King Dub Radio', ''), of('dub')));
  assert.equal(suits(st('# TOP 100 DJ CHARTS - DJ REMIX, House, Techno, Trance', 'charts'), of('trance')), 0);
  assert.equal(suits(st('Rock FM', 'pop,dance,jazz,news,folk,talk,punk'), of('punk')), 0);
  assert.deepEqual(wants(of('punk')), ['punk']); assert.deepEqual(wants(of('dub')), ['dub']);
});

test('a station has a readable name in an address', async () => {
  const { slugs } = await import(namesAt), id = 'w-93dda347-fb16-448c-9827-6028e0df82d2';
  for (const [name, slug] of [['Café del Mar', 'cafe-del-mar'], ['M-1', 'm-1'], ['Žinių radijas', 'ziniu-radijas'], ['Radio Złote Przeboje', 'radio-zlote-przeboje'], ['100% Hits & More', '100-hits-and-more']]) assert.deepEqual(slugs({ id, name }), [slug, slug + '-93dd'], name);
  assert.deepEqual(slugs({ id, name: 'Радио Лента' }), ['radio-93dda347']); // letters an address would garble
  assert.deepEqual(slugs({ id, name: 'Share' }), ['share-93dd']); // a name the site needs itself
});

test('the list of stations with a page tells them apart', async () => {
  const { mark } = await import(namesAt), all = new Set();
  for (let i = 0; i < 12000; i++) all.add(mark(`w-${String(i).padStart(8, '0')}`, 'radio-' + i));
  assert.ok(all.size > 11990); assert.notEqual(mark('m1', 'm-1'), mark('m1', 'm-1-m1'));
});
