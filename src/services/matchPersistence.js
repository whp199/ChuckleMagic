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
// 0.101.0 — a save says which SHAPE it has (`schema`), and that is checked
// when it is read. Updates install themselves on quit, so the version that
// resumes a match is often not the one that saved it, and a player who goes
// back a version finds a save from the future. "No match", "a match made by a
// newer version" and "a match that cannot be read" are three answers now
// (`readMatch`), and only the first of them is nothing.
//
// Never put the AI API key or anything from `aiConfig` in this payload.

import {migrateClassLevels} from '../engine/classLevels';
import { matchReadAgain, notedStamps } from '../engine/savedAbilities';
import { canRestorePendingRequests } from './captureEligibility';
import { asidePrefix, attempt, readSaved } from './savedData';

const STORAGE_KEY = 'chucklemagic_save_v1';

/**
 * The shape of a saved match. Raise it when `gameState` changes in a way an
 * older version could not play on from, and give `readMatch` the step that
 * brings the shape before it up to date. Saves from before 0.101.0 have no
 * number and count as 0; 1 is the same shape with the number written down.
 */
export const SAVE_SCHEMA = 1;

const currentVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown');

const buildPayload = (gameState) => {
  // What waits on the stack is compiled again by the version that resumes it,
  // which must know what was written on it since (engine/savedAbilities.js).
  const stamps = notedStamps(gameState);
  return JSON.stringify({
    app: 'ChuckleMagic',
    version: currentVersion(),
    schema: SAVE_SCHEMA,
    savedAt: new Date().toISOString(),
    ...(stamps ? { stamps } : {}),
    gameState
  });
};

const nativeBridge = () => (typeof window !== 'undefined' ? window.chuckleNative : null);

export const saveMatch = async (gameState) => {
  if (!gameState) return { ok: false, error: 'No game state to save.' };
  const text = buildPayload(gameState);

  const native = nativeBridge();
  return attempt(() => {
    if (native?.writeSave) return native.writeSave(text);
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  });
};

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * The saved match, as one of:
 *
 *   { status: 'none' }                  nothing is saved
 *   { status: 'ready', gameState }      a match to resume
 *   { status: 'newer', version }        saved by a version of ChuckleMagic that
 *                                       writes a shape this one does not know;
 *                                       it is left exactly as it is
 *   { status: 'unreadable', error, damaged }
 *                                       there is a save and it cannot be read
 */
export const readMatch = async () => {
  const native = nativeBridge();
  const read = await readSaved({
    id: 'match',
    key: STORAGE_KEY,
    ask: native?.readSave ? () => native.readSave() : null,
    holds: isObject,
    tells: false // the home screen has a line of its own for this, with Discard on it
  });
  if (!read.ok) return { status: 'unreadable', error: read.error, damaged: read.damaged === true };
  if (!read.data) return { status: 'none' };
  const { schema = 0, version, stamps, gameState } = read.data;
  // Anything but a number this version has written came from somewhere it has not been.
  if (!Number.isInteger(schema) || schema < 0 || schema > SAVE_SCHEMA) {
    return { status: 'newer', version: typeof version === 'string' ? version : '' };
  }
  try {
    if (isObject(gameState)) return { status: 'ready', gameState: matchReadAgain(migrateClassLevels(gameState), { stamps, playable: canRestorePendingRequests }) };
  } catch { /* a state no migration can walk is not a match either */ }
  return { status: 'unreadable', error: 'There is no match in the saved file.', damaged: true };
};

/** The saved gameState, or null when there is none to resume. `readMatch` says why. */
export const loadMatch = async () => {
  const saved = await readMatch();
  return saved.status === 'ready' ? saved.gameState : null;
};

/** Deletes the saved match, its backup, and any damaged copy that was kept. */
export const clearMatch = async () => {
  const native = nativeBridge();
  return attempt(() => {
    if (native?.deleteSave) return native.deleteSave();
    localStorage.removeItem(STORAGE_KEY);
    Array.from({ length: localStorage.length }, (_one, i) => localStorage.key(i))
      .filter(key => key?.startsWith(asidePrefix(STORAGE_KEY)))
      .forEach(key => localStorage.removeItem(key));
    return { ok: true };
  });
};
