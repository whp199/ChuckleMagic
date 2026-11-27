// src/services/hangoutStore.js — where a Brew Night room is kept between
// sittings (0.96.0).
//
// THE PROBLEM THIS SOLVES. A deck is not built in one sitting. The player
// opens a few packs, crowns a commander, goes to bed, and expects the table
// to be as they left it: the same pool, the same half-built deck, the same
// conversation. A room is too big and too personal for the flat keys the
// home screen remembers things in — a few hundred cards, a deck with its
// reasons, an undo history — so it gets a file of its own.
//
// Same two backends as the Deck Box (`deckLibrary.js`): the Electron bridge
// writes one JSON file under the app's own data folder (the renderer has no
// filesystem access), and a plain browser falls back to one localStorage key.
// Same posture, too: a corrupt file reads as empty, never as a crash.
//
// Four things are different, and each for a reason:
//
//   * A FEW ROOMS, NOT A LIBRARY. A room is a night in progress, not a thing
//     collected. The bridge keeps the three most recently touched; the
//     browser keeps only the latest, because its quota is shared with the
//     card cache and one room is what fits beside it.
//   * A FULL DISK TOUCHES NOTHING ELSE. The card cache answers a full quota
//     by deleting every card it holds. A room that will not fit is not worth
//     another module's data: the save reports `{ ok: false, error }`, the
//     room that was there before is still there, and no other key is read,
//     written or removed.
//   * A READ THAT FAILED IS NOT AN EMPTY FILE. When the bridge cannot read
//     the file — as against finding none, or finding nonsense — a save does
//     not go ahead and write over rooms it never saw.
//   * WHAT IS WRITTEN IS `serializeRoom`'s ANSWER, and only that: the room
//     read field by field. Other rooms already in the file are carried over
//     as they were written, unread, so a room whose guests the roster has not
//     loaded yet is not lost by saving a different one.
//
// Every function resolves `{ ok, … }` and none throws. Saves and deletes run
// one at a time, in the order they were asked for: each reads the file and
// writes it back, and two doing that at once would each undo the other.
//
// Never put the AI API key or anything from `aiConfig` in this payload.

import { normalizeRoom, serializeRoom } from './hangoutRoom';

const STORAGE_KEY = 'chucklemagic_hangout_v1';

/**
 * How many rooms each backend keeps, and the longest text the bridge will
 * write — the same eight megabytes the main process refuses beyond.
 */
export const HANGOUT_STORE_LIMITS = Object.freeze({ bridge: 3, browser: 1, chars: 8 * 1024 * 1024 });

const currentVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown');

// The Electron bridge, when this copy of the app has one that keeps rooms.
const nativeBridge = () => {
  const native = typeof window !== 'undefined' ? window.chuckleNative : null;
  return native?.readHangout && native?.writeHangout ? native : null;
};

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const messageOf = (err, fallback) => (err && typeof err.message === 'string' && err.message ? err.message : fallback);

// A browser that has run out of room says so in several dialects.
const isQuota = (err) => err?.name === 'QuotaExceededError' || err?.name === 'NS_ERROR_DOM_QUOTA_REACHED'
  || err?.code === 22 || err?.code === 1014 || /quota/i.test(String(err?.message || ''));

// Newest first. Rooms are dated by the reducer in one format, so the text
// compares as the time does; an undated room sorts last.
const newestFirst = (a, b) => String(b?.updatedAt || '').localeCompare(String(a?.updatedAt || ''))
  || String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''));

// What is on file, as written: `{ ok, rooms }`. No file, an empty file and a
// file of nonsense are all "no rooms". Only a backend that could not be read
// at all is `ok: false` — that is the one case in which nobody knows what is
// there.
const readRaw = async () => {
  const native = nativeBridge();
  let text;
  if (native) {
    let answer;
    try {
      answer = await native.readHangout();
    } catch (err) {
      return { ok: false, rooms: [], error: messageOf(err, 'Could not read the saved rooms.') };
    }
    if (!answer?.ok) return { ok: false, rooms: [], error: answer?.error || 'Could not read the saved rooms.' };
    text = answer.contents;
  } else {
    try {
      text = localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return { ok: false, rooms: [], error: messageOf(err, 'This browser\'s storage is not available.') };
    }
  }
  if (!text) return { ok: true, rooms: [] };
  try {
    const parsed = JSON.parse(text);
    // A room on file is at least an object with an id; anything else in the
    // list is not one, and is not carried forward.
    const rooms = Array.isArray(parsed?.rooms) ? parsed.rooms.filter(room => isObject(room) && typeof room.id === 'string' && room.id) : [];
    return { ok: true, rooms };
  } catch {
    return { ok: true, rooms: [] }; // a corrupt file is the same as an empty one, not a crash
  }
};

const envelope = (rooms) => JSON.stringify({ app: 'ChuckleMagic', version: currentVersion(), rooms });

const writeText = async (text) => {
  const native = nativeBridge();
  if (native) {
    try {
      const answer = await native.writeHangout(text);
      // The bridge also says where it wrote. That is nobody's business here.
      return answer?.ok ? { ok: true } : { ok: false, error: answer?.error || 'Could not save the room.' };
    } catch (err) {
      return { ok: false, error: messageOf(err, 'Could not save the room.') };
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  } catch (err) {
    // Nothing is cleared to make space: the room that was saved before is
    // still saved, and every other key is as it was.
    return {
      ok: false,
      error: isQuota(err)
        ? 'This browser has no storage left, so the room could not be saved. Everything already saved is untouched.'
        : `Could not save the room: ${messageOf(err, 'the browser refused.')}`
    };
  }
};

// One save or delete at a time, in the order asked. A job that throws —
// nothing here is expected to — is answered like any other failure, so the
// caller is told and the jobs waiting behind it still get their turn.
let lastJob = Promise.resolve();
const inTurn = (job, failure) => {
  lastJob = lastJob.then(async () => {
    try {
      return await job();
    } catch {
      return { ok: false, error: failure };
    }
  });
  return lastJob;
};

/**
 * The saved rooms, newest first, each read through `normalizeRoom` — so a
 * room whose guests the roster no longer knows (`isKnownGuest(id)`) comes
 * back without them, or not at all when none is left. `{ ok, rooms }`; a
 * missing or corrupt file is `ok` with no rooms, and only a backend that
 * could not be read is `ok: false` (with `error`).
 */
export const listRooms = async ({ isKnownGuest } = {}) => {
  const read = await readRaw();
  const options = typeof isKnownGuest === 'function' ? { isKnownGuest } : {};
  const seen = new Set();
  const rooms = read.rooms
    .map(raw => normalizeRoom(raw, options))
    .filter(Boolean)
    .sort(newestFirst)
    // The same room twice is one room: the newer of the two.
    .filter(room => !seen.has(room.id) && seen.add(room.id));
  return read.ok ? { ok: true, rooms } : { ok: false, rooms, error: read.error };
};

/**
 * Saves a room, replacing the one with the same id. The bridge keeps the
 * three rooms most recently touched (fewer, oldest first, when three would
 * not fit in the file); the browser keeps only this one. `{ ok }`, or
 * `{ ok: false, error }` — and on a failure nothing that was saved before
 * has been touched.
 */
export const saveRoom = (room) => inTurn(async () => {
  const saved = serializeRoom(room);
  if (!saved) return { ok: false, error: 'There is no room to save.' };

  const bridged = Boolean(nativeBridge());
  const limit = bridged ? HANGOUT_STORE_LIMITS.bridge : HANGOUT_STORE_LIMITS.browser;
  let others = [];
  if (limit > 1) {
    const read = await readRaw();
    if (!read.ok) return { ok: false, error: read.error };
    others = read.rooms.filter(other => other.id !== saved.id).sort(newestFirst);
  }
  // The room in hand is always written. The older ones give way first, one
  // at a time, when the file would be more than the bridge will take. The
  // browser has no such number to check against: its quota says no for itself.
  for (let keep = limit - 1; keep >= 0; keep -= 1) {
    const text = envelope([saved, ...others.slice(0, keep)]);
    if (!bridged || text.length <= HANGOUT_STORE_LIMITS.chars) return writeText(text);
  }
  return { ok: false, error: 'This room has grown too large to save.' };
}, 'Could not save the room.');

/** Forgets a saved room. One that is already gone is success. `{ ok, error? }`. */
export const deleteRoom = (id) => inTurn(async () => {
  const read = await readRaw();
  if (!read.ok) return { ok: false, error: read.error };
  const rooms = read.rooms.filter(room => room.id !== id);
  if (rooms.length === read.rooms.length) return { ok: true };
  return writeText(envelope(rooms));
}, 'Could not forget the room.');
