// A wish to the player, which is started first if it is not there.
// With sound as its only reason Chrome would close it after 30 silent seconds, also while a station is still connecting. It keeps the favourites too, and closes itself when long idle (play.js).
export const wish = async (m, start = true) => {
  if (start) await chrome.offscreen.createDocument({ url: 'player.html', reasons: ['AUDIO_PLAYBACK', 'LOCAL_STORAGE'], justification: 'Plays the radio with no page open, and keeps the favourites' }).catch(() => {}); // there already
  return chrome.runtime.sendMessage({ to: 'player', ...m }).catch(() => undefined);
};
