# Eteris

Lithuanian radio first, and the rest of the world behind it: search, see what each station is playing, tap to listen.
Static site built with Astro. Sound goes straight from each station to the listener.

    npm install
    npm run dev                                      # the site
    npm run songs                                    # song names, on your computer
    PUBLIC_SONGS_URL=http://localhost:8788/songs npm run dev

`npm test` checks the station list and the song reader. `BASE=/eteris/ npm run build` builds for GitHub Pages.

## Song names

Stations put the song name inside their own stream. Only a station that allows it can be read by a web page
(`"song": "direct"` in `src/data/stations.json`). The rest (`"icy"`) go through `worker/`, a small Cloudflare Worker:
`cd worker && npx wrangler deploy`, then build the site with `PUBLIC_SONGS_URL=https://<worker address>/songs`.
Power Hit Radio (`"power"`) lists its songs on its own page instead. Foreign stations are asked for by their Radio Browser id.
A name that has not changed for ten minutes is hidden, because some stations get stuck; `"wary": true` marks the known ones.
Without the worker the site works and shows what kind of music a station plays instead.

## Stations

`src/data/stations.json` holds names, FM frequencies by city, stream addresses and colours, most popular first.
Music types are in `src/data/kinds.json`. Streams must be https.

## The world

Stations abroad come live from the free [Radio Browser](https://www.radio-browser.info/) list (`src/scripts/world.js`); nothing
about them is stored here. The place picker chooses a Lithuanian city, a country or the whole world, and search looks
everywhere, Lithuanian stations first. Visitors from abroad start in their own country, in the language
of their device. Each language is one file in `src/lang/` and a line in `src/scripts/tongue.js`; only the one in use is loaded.

## On a phone

`public/manifest.webmanifest` and `public/sw.js` let people add it to the home screen and open it without a connection.
Change the `BOX` name in `sw.js` when old saved copies should be thrown away.

The worker also counts how many people listen to each station (`worker/plays.mjs`): only totals per day, never who.
It keeps other sums too: different people per day, week and month, hours listened, countries, languages, devices, what is used, stations that did not play.
`src/data/counted.js` lists everything that can be counted; the browser remembers by itself what it was counted for (`src/scripts/sums.js`).
They can be seen only in the owner's Cloudflare dashboard.

`pc/` is Eteris for the computer (Electron): the live site in its own window, which hides next to the clock when closed.
`android/` is the Android app: the live site as a Trusted Web Activity. Both are built by `.github/workflows/apps.yml`.
The signed Android file is `public/Eteris.apk`, so its link is https://rolledbytwo.github.io/Eteris/Eteris.apk.
Signing keys are never kept here.
