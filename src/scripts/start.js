import { dressed } from './older.js'; import { ready } from './tongue.js';
Promise.all([ready, dressed]).then(() => import('./app.js'));
