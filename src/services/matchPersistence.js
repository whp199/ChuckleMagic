// Save/resume (0.4.1). Persists ONE continuous in-progress match — not a
// save library. See docs/milestones/save-resume-041.md.
//
// `gameState` is already plain JSON: no functions, no Date/Map/Set, no
// circular references. `Tabletop.jsx`'s undo history round-trips it through
// `JSON.parse(JSON.stringify(...))` already, which is the same proof. Every
// card carries its own printed data, so a saved `gameState` is
// self-contained — nothing else needs to be persisted to reconstruct a match.
//
// Electron writes through the main process (the renderer has no filesystem
// access — same bridge as debugLog.js's write-debug-log). Unlike a debug
// log, a save has to be READ BACK by the app itself, so the browser/dev
// fallback here is localStorage, not a download.
//
// Never put the AI API key or anything from `aiConfig` in this payload.

import {migrateClassLevels} from '../engine/classLevels';

const STORAGE_KEY = 'chucklemagic_save_v1';

const currentVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown');

const buildPayload = (gameState) => JSON.stringify({
  app: 'ChuckleMagic',
  version: currentVersion(),
  savedAt: new Date().toISOString(),
  gameState
});

const nativeBridge = () => (typeof window !== 'undefined' ? window.chuckleNative : null);

export const saveMatch = async (gameState) => {
  if (!gameState) return { ok: false, error: 'No game state to save.' };
  const text = buildPayload(gameState);

  const native = nativeBridge();
  if (native?.writeSave) return native.writeSave(text);

  try {
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};

/** Returns the saved gameState, or null if there isn't one / it's unreadable. */
export const loadMatch = async () => {
  const native = nativeBridge();
  let raw;
  if (native?.readSave) {
    const res = await native.readSave();
    if (!res?.ok || !res.contents) return null;
    raw = res.contents;
  } else {
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return migrateClassLevels(parsed?.gameState || null);
  } catch {
    return null; // a corrupt save is the same as no save, not a crash
  }
};

export const clearMatch = async () => {
  const native = nativeBridge();
  if (native?.deleteSave) return native.deleteSave();

  try {
    localStorage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};
