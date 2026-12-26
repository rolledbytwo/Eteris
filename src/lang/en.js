// The site
export const ui = {
  search: 'Search', all: 'All', mine: 'Mine', world: 'World', other: 'Other', place: 'Place',
  play: 'Play', stop: 'Stop', prev: 'Previous station', next: 'Next station', fav: 'Remember station', favs: 'Favourite stations', noFavs: 'Tap the heart next to any station and it will show up here.', name: 'Your name', top: 'Most played', week: 'This week', ever: 'All time', noTop: 'Listen, and the stations you play most will show up here.', noWeek: 'Nothing played this week yet.', sum: (time, date) => `You have listened for ${time} since ${date}`, taste: 'Mostly', hour: 'h', local: 'Favourites and listening history are kept in this browser.', wipe: 'Clear listening history', sure: 'Really clear it? Press again', skip1: 'Random', skip2: 'station', volume: 'Volume',
  dead: 'This station is not answering', dead2: 'Pick another or try again', mute: 'No sound in this preview', mute2: 'The real site would be playing here', load: 'Finding the signal', lost: 'Signal lost, reconnecting', touch: 'Tap anywhere to listen', title: 'Eteris radio',
  genres: 'Genres', every: 'All', moments: 'What are you doing?', tab: 'Moments', fold: 'Player size', go: 'Or go somewhere', nap1: 'Turn off in an hour',
  share: 'Same favourites everywhere', share2: 'Phone, computer, TV and car. No account', shareHow: 'Scan this with the other device, or type this code there:', shareOnly: 'Only the favourites are shared. Every device still plays on its own.', shareType: 'Code from the other device', shareBad: 'That code does not work any more', shareOff: 'No connection right now. Try again.', shareN: 'Linked devices', shareWait: 'Waiting for the other device', shareLink: 'Copy the link', shareStop: 'Stop on this device', shareAsk: 'Favourites from another device', shareSame: 'Both devices are mine', shareSame2: 'Connects them: add or remove a station on one, and it changes on the other too', shareOnce: 'A friend sent me this', shareOnce2: 'Adds these stations to mine. Nothing stays connected', shareDone: 'Done', oneClick: 'One click on the icon plays and stops, two clicks open this player',
  addon: 'Radio from the whole world, one button away. It plays on with no page open.', addonKey: 'Play or stop',
  pin: 'Put it on the home screen', pin2: 'A small player for the home screen',
  app: 'Get the app', newer: 'A new version of the app is out', newer2: 'Download', app2: 'For phones and computers, plays on when hidden',
  car: 'Car mode', car2: 'Big buttons, steering wheel buttons and your stations', leave: 'Exit', night: 'Night colours',
  busy: 'Searching', none: 'Nothing found. Try a shorter word.', blocked: 'A browser extension (such as an ad blocker) has hidden the player. Turn it off for this site and reload.', gone: 'That station is no longer in the list.', empty: 'No such stations here.', off: 'The world station list cannot be reached right now.', again: 'Try again', more: 'Show more',
  abroad: 'Around the world', heard: 'What you heard', web: 'Online', radio: 'Radio', seek: 'Find', seekSong: 'Find this song', full: 'Full screen', full2: 'A moving picture, gentle on TV screens', copy: 'Copy the name', send: 'Share this station', copied: 'Copied', napOff: 'Turn off in…', set: 'Settings', close: 'Close', eq: 'Equalizer', bands: ['Bass', 'Low', 'Voice', 'Clarity', 'High'],
  presets: { flat: 'Normal', bass: 'More bass', voice: 'Clear speech', bright: 'Brighter', soft: 'Softer', hall: 'Concert' }, fixed: (n, a) => `${n} does not let websites change its sound. Your choice is saved and works on other stations, such as ${a}.`,
  even: 'Even loudness', even2: 'Raises quiet parts, lowers loud ones', hiss: 'Hiss between stations', hiss2: 'Like an old radio, while a station connects', tongue: 'Language', till: (x) => `until ${x}`, cast: 'Play on a TV or speaker', castOn: (n) => `Playing on ${n}`, castEq: 'Another device is playing, so the equalizer has no effect.', ends: 'Off at', napH: 'When should the radio turn off?', napP: 'It will go quiet by itself, so you can fall asleep.', never: 'Do not turn off', hour1: '1 hour', hour2: '2 hours', minutes: 'minutes', keepIt: 'Remember', kept: 'Remembered', min: 'min', scale: 'FM scale', stations: 'stations',
  tuned: 'Chosen station', kinds: 'What do you want to hear',
};
// The download page
export const get = {
  title: 'Get the Eteris app', app: 'app', lead: 'The same radio, in its own window. Close it and it plays on.', phone: 'The same radio, one tap from your home screen.', get: 'Download', for: 'Download for', soon: 'Soon', back: 'Back to the radio',
  android: 'Open the file and allow the install when the phone asks. Android 8 or newer.',
  windows: 'Hides next to the clock and plays on. If Windows warns you, press “More info”, then “Run anyway”.',
  mac: 'Sits in the menu bar at the top. If the Mac will not open it: System Settings, Privacy & Security, “Open Anyway”.',
  linux: 'One file. Allow it to run in its properties, then open it.',
  iphone: 'Open Eteris in Safari, tap Share, then “Add to Home Screen”.',
};
// Short names of countries, for the closed button
export const short = { US: 'USA', GB: 'UK', AE: 'UAE', AG: 'Antigua', BA: 'Bosnia', BQ: 'Bonaire', CD: 'DR Congo', CF: 'Central Africa', CG: 'Congo', DO: 'Dominican Rep.', FK: 'Falklands', GQ: 'Eq. Guinea', HK: 'Hong Kong', KN: 'St. Kitts', KR: 'S. Korea', KP: 'N. Korea', KY: 'Cayman', MK: 'N. Macedonia', MM: 'Myanmar', MO: 'Macao', MP: 'N. Marianas', PF: 'Tahiti', PG: 'Papua', PM: 'St. Pierre', PS: 'Palestine', SB: 'Solomons', SJ: 'Svalbard', ST: 'São Tomé', TC: 'Turks & Caicos', TT: 'Trinidad', VC: 'St. Vincent', VG: 'British VI', VI: 'US VI', WF: 'Wallis' };
export const names = {}; // the data files hold these
