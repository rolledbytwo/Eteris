# The small player for Chrome

A button next to the address bar. Press it, press play, and the radio goes on with no page open. Works in Chrome, Edge, Brave and Opera from version 116.

- `popup.*` is what opens under the button. It wears the site's own styles and shares its code.
- `player.*` is a page nobody sees. It makes the sound, and Chrome closes it half a minute after the sound ends.
- `back.js` colours the button like the station that plays and starts the player for keyboard shortcuts.

`node addon/build.mjs` makes `addon/dist`, the folder to load in Chrome, and `addon/eteris-chrome.zip`.
One click plays or stops, two clicks open the player. The first click ever opens it, as nothing was played yet.

It asks for `offscreen` (playing with no page open) and `contextMenus` (open, next and random under the right button). None of them shows a warning. It sees no pages and no history.

In the same Chrome the site and the player find each other (`src/scripts/beside.js`): the same favourites, and only one of them plays. That needs the player's number in the site's list; add the one from the store there after the first upload.
