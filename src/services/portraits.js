// Portrait lookup for the opponent roster (0.6.1). Split out of
// `opponents.js` on purpose: this file uses `import.meta.glob`, which only a
// bundler understands, while the roster data is also read by node-side tests
// and report scripts. Components import this; services never do.
//
// Drop `src/assets/planeswalkers/<id>.png` (or .jpg/.jpeg/.webp) and it is
// picked up on the next reload — see the README in that folder. Vite hashes
// and rewrites the URL, so this works from Electron's file:// origin too,
// which a `/public` path would not.

import { customOpponent } from './opponents';

const FILES = import.meta.glob('../assets/planeswalkers/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
});

const BY_ID = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [
    path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase(),
    url
  ])
);

/**
 * The portrait URL for an opponent id, or null when none has been added.
 * 0.8.0 S3 — a custom persona carries its portrait as a data URL on the
 * persona itself (a character card's PNG, or an upload in the editor).
 */
export const portraitFor = (id) =>
  BY_ID[String(id || '').toLowerCase()] || customOpponent(id)?.portrait || null;
