// The page nobody sees. It listens from its first moment, and answers once its language is there.
import { ready } from '../src/scripts/tongue.js';
let take; const able = new Promise((yes) => { take = yes; });
chrome.runtime.onMessage.addListener((m, _, answer) => { if (m?.to !== 'player') return; able.then((f) => f(m)).then(answer); return true; });
globalThis.EterisApp = true; // as in the phone app: nothing is kept busy while it is silent
ready.then(() => import('./play.js')).then((x) => take(x.told));
