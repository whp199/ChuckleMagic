// 0.51.0 — the AI POKER FACE setting (services/aiTurnSkip.js states the
// rule): stored in localStorage under `POKER_FACE_KEY`, ON unless the string
// 'false' is stored. Tabletop reads it where it is used (`pokerFaceOn`), so
// a toggle holds from the next window on without a render; the Settings &
// Judge panel's row (PokerFaceSetting.jsx) follows it through
// useSyncExternalStore, and the dev verb `__chuckle.do.pokerFace` writes it
// through here so an open panel follows that too.
//
// UI-only, module-level, like boardPeekStore.js. No game state, no seat
// field. Plain .js, so react-refresh never applies.

import { POKER_FACE_KEY, pokerFaceFrom } from '../services/aiTurnSkip';

const listeners = new Set();

/** The setting now: true (the default) unless 'false' is stored; a blocked store reads as the default. */
export const readPokerFace = () => {
  try { return pokerFaceFrom(localStorage.getItem(POKER_FACE_KEY)); } catch { return true; }
};

/** Store it ('true' / 'false') and tell whoever renders it; returns what was stored. */
export const writePokerFace = (on) => {
  const next = !!on;
  try { localStorage.setItem(POKER_FACE_KEY, next ? 'true' : 'false'); } catch { /* storage blocked — the setting keeps its default */ }
  listeners.forEach(f => f());
  return next;
};

export const subscribePokerFace = (f) => { listeners.add(f); return () => { listeners.delete(f); }; };
