// What may be counted for the owner: only these words, so nothing about a person can ever get in. Used by the site and by the helper.
export const SPANS = ['day', 'week', 'month', 'ever'];
export const COUNTED = {
  feature: ['favourite', 'random', 'search', 'genres', 'country', 'language', 'sleep timer', 'equalizer', 'cast', 'full screen', 'car mode', 'find song', 'share favourites', 'app page', 'download android', 'download windows', 'download mac', 'download linux'],
  app: ['website', 'home screen', 'android app', 'pc app'], device: ['phone', 'tablet', 'computer', 'tv', 'car'], hour: Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + ':00'),
};
// The day, the week (its Monday) and the month a moment falls in, by the clock in Vilnius
export function when(now = Date.now()) {
  const day = new Date(now).toLocaleDateString('sv-SE', { timeZone: 'Europe/Vilnius' }), d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return { day, week: d.toISOString().slice(0, 10), month: day.slice(0, 7) };
}
