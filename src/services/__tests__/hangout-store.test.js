// 0.96.0 — where a Brew Night room is kept between sittings
// (services/hangoutStore.js, and the two halves of the Electron bridge it
// writes through).
//
// A room is a night's work, so what is pinned here is that saving one can
// never cost the player anything they had:
//
//   - a room saved is the room read back, in the browser and through the
//     bridge alike, and what is on file is `serializeRoom`'s answer inside
//     the app's usual envelope — never an AI setting or a key;
//   - the browser keeps the latest room, the bridge the three most recently
//     touched, and the room in hand is always one of them;
//   - a full browser quota is reported and touches nothing: not the room
//     saved before, and not one other key (every key the store so much as
//     reads is recorded, and there is only ever its own);
//   - a file that could not be READ is not treated as an empty one and
//     written over, and rooms the store did not write are carried forward
//     byte for byte;
//   - saves asked for at the same moment do not undo each other;
//   - the main process writes the one file under the app's own data folder,
//     whatever the renderer sends, and refuses what is not text or is too
//     much of it — run here on the REAL main.cjs and preload.cjs, with a
//     stand-in for Electron and for the disk.
//
// Nothing here touches the network, the real localStorage or the real disk.

import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import process from 'node:process';
import { join } from 'node:path';
import { act, createRoom, roomReducer, serializeRoom } from '../hangoutRoom';
import { fixtureCard } from './hangout-fixture';

const KEY = 'chucklemagic_hangout_v1';

// The store touches localStorage: a Map stands in for it, same pattern as
// deckLibrary.test.js — with a switch that fills it up, and a record of
// every key anything asks it about.
const store = new Map();
let touched = [];
let quotaFull = false;
let unreadable = false;
const quotaError = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError', code: 22 });
globalThis.localStorage = {
  getItem: (k) => {
    touched.push(k);
    if (unreadable) throw new Error('The operation is insecure.');
    return store.has(k) ? store.get(k) : null;
  },
  setItem: (k, v) => {
    touched.push(k);
    if (quotaFull) throw quotaError();
    store.set(k, String(v));
  },
  removeItem: (k) => {
    touched.push(k);
    store.delete(k);
  },
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};
// A room is saved to a file, never sent anywhere: no real fetch can escape.
globalThis.fetch = () => { throw new Error('Unexpected request from the room store'); };

const { HANGOUT_STORE_LIMITS, deleteRoom, listRooms, saveRoom } = await import('../hangoutStore');

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');

const START = Date.parse('2026-11-27T20:00:00.000Z');
const minutesOn = (n) => new Date(START + n * 60000).toISOString();

/** A room with a commander and a card in it, last touched `minutes` after the start. */
const roomAt = (id, minutes, guests = ['liliana']) => [
  act.cardsLearn({ cards: [MEREN, SOL_RING] }),
  act.deckCrown({ cardId: MEREN.id }),
  act.deckAdd({ cardId: SOL_RING.id, now: minutesOn(minutes) })
].reduce(roomReducer, createRoom({ id, seed: 5, guests, now: minutesOn(0) }));

const onFile = (text) => JSON.parse(text);
const idsOf = (listing) => listing.rooms.map(room => room.id);

beforeEach(() => {
  store.clear();
  touched = [];
  quotaFull = false;
  unreadable = false;
  delete globalThis.window;
});

describe('the room store — browser fallback (no window.chuckleNative)', () => {
  it('reads back the room it saved', async () => {
    const room = roomAt('room-1', 5);
    expect(await saveRoom(room)).toEqual({ ok: true });
    const listing = await listRooms();
    expect(listing).toEqual({ ok: true, rooms: [serializeRoom(room)] });
    expect(listing.rooms[0].deck.commanderId).toBe(MEREN.id);
    expect(listing.rooms[0].cards[SOL_RING.id].name).toBe('Sol Ring');
  });

  it('writes the serialised room inside the app\'s envelope', async () => {
    const room = roomAt('room-1', 5);
    await saveRoom(room);
    const file = onFile(store.get(KEY));
    expect(Object.keys(file)).toEqual(['app', 'version', 'rooms']);
    expect(file.app).toBe('ChuckleMagic');
    expect(typeof file.version).toBe('string');
    expect(file.rooms).toEqual([JSON.parse(JSON.stringify(serializeRoom(room)))]);
  });

  it('lists nothing when nothing was ever saved', async () => {
    expect(await listRooms()).toEqual({ ok: true, rooms: [] });
  });

  it('never takes a file of nonsense for an empty one, and keeps it (0.101.0)', async () => {
    for (const nonsense of ['{not json', '"rooms"', '{"rooms":"three"}', 'null']) {
      store.clear();
      store.set(KEY, nonsense);
      const answer = await saveRoom(roomAt('room-1', 5));
      expect(answer.ok, nonsense).toBe(false);
      expect(answer.error).toMatch(/^Your list of Brew Night rooms could not be read: the file is damaged/);
      // Moved to a key of its own, word for word; nothing was written in its place.
      expect([...store.values()], nonsense).toEqual([nonsense]);
      expect(store.has(KEY)).toBe(false);
      // The player has been told, and the next room starts a new list.
      expect(await saveRoom(roomAt('room-1', 5)), nonsense).toEqual({ ok: true });
      expect([...store.values()]).toContain(nonsense);
    }
  });

  it('leaves out of a list whatever is not a room', async () => {
    store.set(KEY, '{"rooms":[null,7,"room",{"guests":["liliana"]},{"id":""}]}');
    expect(await listRooms()).toEqual({ ok: true, rooms: [] });
  });

  it('keeps only the latest room: the quota is shared with the card cache', async () => {
    await saveRoom(roomAt('room-1', 5));
    await saveRoom(roomAt('room-2', 1));
    expect(idsOf(await listRooms())).toEqual(['room-2']);
    expect(onFile(store.get(KEY)).rooms).toHaveLength(HANGOUT_STORE_LIMITS.browser);
  });

  it('reports a full quota and touches nothing — not the room saved before, not one other key', async () => {
    await saveRoom(roomAt('room-1', 5));
    store.set('scryfall_card_v3_sol ring', '{"name":"Sol Ring"}');
    store.set('chucklemagic_decks_v1', '{"decks":[]}');
    store.set('ai_config', '{"provider":"practice"}');
    const before = new Map(store);
    touched = [];
    quotaFull = true;

    const answer = await saveRoom(roomAt('room-2', 9));
    expect(answer).toEqual({
      ok: false,
      error: 'This browser has no storage left, so the room could not be saved. Everything already saved is untouched.'
    });
    expect(new Map(store)).toEqual(before);
    // Not so much as a read of anybody else's key.
    expect(touched.length).toBeGreaterThan(0);
    expect([...new Set(touched)]).toEqual([KEY]);
    quotaFull = false;
    expect(idsOf(await listRooms())).toEqual(['room-1']);
  });

  it('says what the browser said when the write fails for another reason', async () => {
    const real = globalThis.localStorage.setItem;
    globalThis.localStorage.setItem = () => { throw new Error('The operation is insecure.'); };
    try {
      expect(await saveRoom(roomAt('room-1', 5))).toEqual({ ok: false, error: 'Could not save the room: The operation is insecure.' });
    } finally {
      globalThis.localStorage.setItem = real;
    }
  });

  it('reports storage that cannot be read, rather than calling it empty', async () => {
    await saveRoom(roomAt('room-1', 5));
    unreadable = true;
    expect(await listRooms()).toEqual({ ok: false, rooms: [], error: 'The operation is insecure.' });
    expect(await deleteRoom('room-1')).toEqual({ ok: false, error: 'The operation is insecure.' });
    unreadable = false;
    expect(idsOf(await listRooms())).toEqual(['room-1']);
  });

  it('has no room to save in a thing that is not one', async () => {
    for (const nothing of [null, undefined, 'room', {}, { id: 'room-1', guests: [] }]) {
      expect(await saveRoom(nothing)).toEqual({ ok: false, error: 'There is no room to save.' });
    }
    expect(store.has(KEY)).toBe(false);
  });

  it('reports a room that cannot be written down as JSON, and saves the next one all the same', async () => {
    await saveRoom(roomAt('room-1', 5));
    const knotted = { ...SOL_RING, id: 'a-card-in-a-knot' };
    knotted.itself = knotted;
    const room = roomReducer(roomAt('room-2', 6), act.deckMaybe({ cardId: knotted.id, cards: [knotted] }));
    const answers = await Promise.all([saveRoom(room), deleteRoom('room-7'), saveRoom(roomAt('room-3', 7))]);
    expect(answers).toEqual([{ ok: false, error: 'Could not save the room.' }, { ok: true }, { ok: true }]);
    expect(idsOf(await listRooms())).toEqual(['room-3']);
  });

  it('never writes the AI config into the payload', async () => {
    const room = roomAt('room-1', 5);
    await saveRoom({ ...room, aiConfig: { provider: 'custom', apiKey: 'sk-test-0000' }, ai: { ...room.ai, apiKey: 'sk-test-0000' } });
    expect(store.get(KEY)).not.toMatch(/apiKey|sk-test|aiConfig/i);
    expect(idsOf(await listRooms())).toEqual(['room-1']);
  });

  it('forgets a room, and counts one already gone as forgotten', async () => {
    await saveRoom(roomAt('room-1', 5));
    expect(await deleteRoom('room-9')).toEqual({ ok: true });
    expect(idsOf(await listRooms())).toEqual(['room-1']);
    expect(await deleteRoom('room-1')).toEqual({ ok: true });
    expect(await listRooms()).toEqual({ ok: true, rooms: [] });
    expect(await deleteRoom('room-1')).toEqual({ ok: true });
    expect([...new Set(touched)]).toEqual([KEY]);
  });

  it('reads a room back without the guests the roster no longer knows, or not at all', async () => {
    await saveRoom(roomAt('room-1', 5, ['liliana', 'custom-old-friend']));
    expect((await listRooms()).rooms[0].guests).toEqual(['liliana', 'custom-old-friend']);
    expect((await listRooms({ isKnownGuest: (id) => id === 'liliana' })).rooms[0].guests).toEqual(['liliana']);
    expect(await listRooms({ isKnownGuest: () => false })).toEqual({ ok: true, rooms: [] });
    // Reading it that way changed nothing on file.
    expect(onFile(store.get(KEY)).rooms[0].guests).toEqual(['liliana', 'custom-old-friend']);
  });
});

/** A stand-in for the bridge: one file held in memory, every write kept. */
const bridgeOver = (initial = null) => {
  const disk = { contents: initial, writes: [], reads: 0 };
  disk.api = {
    readHangout: async () => {
      disk.reads += 1;
      return { ok: true, contents: disk.contents };
    },
    writeHangout: async (text) => {
      disk.writes.push(text);
      disk.contents = text;
      return { ok: true, path: '/fake/hangout/rooms.json' };
    }
  };
  return disk;
};

describe('the room store — Electron bridge (window.chuckleNative)', () => {
  afterEach(() => {
    delete globalThis.window;
  });

  it('writes through the bridge as one JSON string, and keeps where it went to itself', async () => {
    const disk = bridgeOver();
    globalThis.window = { chuckleNative: disk.api };
    const room = roomAt('room-1', 5);
    expect(await saveRoom(room)).toEqual({ ok: true });
    expect(disk.writes).toHaveLength(1);
    const file = onFile(disk.writes[0]);
    expect(file.app).toBe('ChuckleMagic');
    expect(file.rooms).toEqual([JSON.parse(JSON.stringify(serializeRoom(room)))]);
    expect(await listRooms()).toEqual({ ok: true, rooms: [serializeRoom(room)] });
    // The browser's key is not a second copy.
    expect(touched).toEqual([]);
  });

  it('treats a bridge with no file yet as no rooms', async () => {
    const disk = bridgeOver(null);
    globalThis.window = { chuckleNative: disk.api };
    expect(await listRooms()).toEqual({ ok: true, rooms: [] });
    expect(await deleteRoom('room-1')).toEqual({ ok: true });
    // Forgetting a room that is not there is not a reason to write the file.
    expect(disk.writes).toEqual([]);
  });

  it('keeps the three rooms most recently touched, newest first', async () => {
    const disk = bridgeOver();
    globalThis.window = { chuckleNative: disk.api };
    for (const [id, minutes] of [['room-a', 1], ['room-b', 2], ['room-c', 3], ['room-d', 4]]) await saveRoom(roomAt(id, minutes));
    expect(idsOf(await listRooms())).toEqual(['room-d', 'room-c', 'room-b']);
    expect(onFile(disk.contents).rooms).toHaveLength(HANGOUT_STORE_LIMITS.bridge);
  });

  it('replaces a room by its id rather than keeping two of it', async () => {
    const disk = bridgeOver();
    globalThis.window = { chuckleNative: disk.api };
    await saveRoom(roomAt('room-a', 1));
    await saveRoom(roomAt('room-b', 2));
    await saveRoom(roomAt('room-a', 7));
    const listing = await listRooms();
    expect(idsOf(listing)).toEqual(['room-a', 'room-b']);
    expect(listing.rooms[0].updatedAt).toBe(minutesOn(7));
    // One of it on file, too — not an older copy kept behind the newer.
    expect(onFile(disk.contents).rooms.map(room => room.id)).toEqual(['room-a', 'room-b']);
  });

  it('lists two rooms last touched at the same moment with the one made later first', async () => {
    const madeAt = (id, minutes) => roomReducer(createRoom({ id, seed: 5, guests: ['liliana'], now: minutesOn(minutes) }), act.beatNext({ now: minutesOn(30) }));
    const rooms = [madeAt('room-early', 1), madeAt('room-late', 9), madeAt('room-middle', 5)].map(room => JSON.parse(JSON.stringify(serializeRoom(room))));
    expect(new Set(rooms.map(room => room.updatedAt))).toEqual(new Set([minutesOn(30)]));
    globalThis.window = { chuckleNative: bridgeOver(JSON.stringify({ rooms })).api };
    expect(idsOf(await listRooms())).toEqual(['room-late', 'room-middle', 'room-early']);
  });

  it('always keeps the room in hand, however long ago it was last touched', async () => {
    const disk = bridgeOver();
    globalThis.window = { chuckleNative: disk.api };
    for (const [id, minutes] of [['room-b', 20], ['room-c', 30], ['room-d', 40]]) await saveRoom(roomAt(id, minutes));
    expect(await saveRoom(roomAt('room-old', 1))).toEqual({ ok: true });
    expect(idsOf(await listRooms())).toEqual(['room-d', 'room-c', 'room-old']);
  });

  it('carries the other rooms forward exactly as they were written', async () => {
    // A room saved while a custom guest was on the roster, by a build that
    // wrote a field this one does not know.
    const theirs = { ...JSON.parse(JSON.stringify(serializeRoom(roomAt('room-theirs', 3, ['custom-old-friend'])))), keepsake: { from: 'another build' } };
    const disk = bridgeOver(JSON.stringify({ app: 'ChuckleMagic', version: '0.0.0', rooms: [theirs, 'not a room', { guests: ['liliana'] }] }));
    globalThis.window = { chuckleNative: disk.api };
    await saveRoom(roomAt('room-mine', 9));
    const rooms = onFile(disk.contents).rooms;
    expect(rooms.map(room => room.id)).toEqual(['room-mine', 'room-theirs']);
    expect(rooms[1]).toEqual(theirs);
    // Listed, it is read like any other room — and the roster decides about its guest.
    expect(idsOf(await listRooms({ isKnownGuest: (id) => id === 'liliana' }))).toEqual(['room-mine']);
    expect(idsOf(await listRooms())).toEqual(['room-mine', 'room-theirs']);
  });

  it('lists a room once when the file somehow holds it twice: the newer of the two', async () => {
    const older = JSON.parse(JSON.stringify(serializeRoom(roomAt('room-a', 1))));
    const newer = JSON.parse(JSON.stringify(serializeRoom(roomAt('room-a', 8))));
    globalThis.window = { chuckleNative: bridgeOver(JSON.stringify({ rooms: [older, newer] })).api };
    const listing = await listRooms();
    expect(idsOf(listing)).toEqual(['room-a']);
    expect(listing.rooms[0].updatedAt).toBe(minutesOn(8));
  });

  it('does not write over a file it could not read', async () => {
    const disk = bridgeOver();
    disk.api.readHangout = async () => ({ ok: false, error: 'Could not read Brew Night rooms: EACCES' });
    globalThis.window = { chuckleNative: disk.api };
    expect(await saveRoom(roomAt('room-1', 5))).toEqual({ ok: false, error: 'Could not read Brew Night rooms: EACCES' });
    expect(await deleteRoom('room-1')).toEqual({ ok: false, error: 'Could not read Brew Night rooms: EACCES' });
    expect(await listRooms()).toEqual({ ok: false, rooms: [], error: 'Could not read Brew Night rooms: EACCES' });
    expect(disk.writes).toEqual([]);
  });

  it('reports a bridge that refuses the write, or throws, and never throws itself', async () => {
    const disk = bridgeOver();
    disk.api.writeHangout = async () => ({ ok: false, error: 'Brew Night rooms are too large to write (>8MB).' });
    globalThis.window = { chuckleNative: disk.api };
    expect(await saveRoom(roomAt('room-1', 5))).toEqual({ ok: false, error: 'Brew Night rooms are too large to write (>8MB).' });
    disk.api.writeHangout = async () => { throw new Error('The bridge is gone.'); };
    expect(await saveRoom(roomAt('room-1', 5))).toEqual({ ok: false, error: 'The bridge is gone.' });
    disk.api.readHangout = async () => { throw new Error('The bridge is gone.'); };
    expect(await listRooms()).toEqual({ ok: false, rooms: [], error: 'The bridge is gone.' });
    disk.api.readHangout = async () => undefined;
    expect(await listRooms()).toEqual({ ok: false, rooms: [], error: 'Could not read the saved rooms.' });
  });

  it('lets the older rooms go, oldest first, when three would not fit in the file', async () => {
    const heavy = (id, minutes) => ({ ...JSON.parse(JSON.stringify(serializeRoom(roomAt(id, minutes)))), ballast: 'x'.repeat(3 * 1024 * 1024) });
    const disk = bridgeOver(JSON.stringify({ rooms: [heavy('room-a', 1), heavy('room-b', 2), heavy('room-c', 3)] }));
    globalThis.window = { chuckleNative: disk.api };
    expect(await saveRoom(roomAt('room-mine', 9))).toEqual({ ok: true });
    expect(disk.writes[0].length).toBeLessThanOrEqual(HANGOUT_STORE_LIMITS.chars);
    expect(onFile(disk.contents).rooms.map(room => room.id)).toEqual(['room-mine', 'room-c', 'room-b']);

    const heavier = (id, minutes) => ({ ...heavy(id, minutes), ballast: 'x'.repeat(5 * 1024 * 1024) });
    const tight = bridgeOver(JSON.stringify({ rooms: [heavier('room-a', 1), heavier('room-b', 2)] }));
    globalThis.window = { chuckleNative: tight.api };
    expect(await saveRoom(roomAt('room-mine', 9))).toEqual({ ok: true });
    expect(onFile(tight.contents).rooms.map(room => room.id)).toEqual(['room-mine', 'room-b']);
  });

  it('says so, and writes nothing, when the room alone is more than the file can hold', async () => {
    const disk = bridgeOver(JSON.stringify({ rooms: [JSON.parse(JSON.stringify(serializeRoom(roomAt('room-a', 1))))] }));
    globalThis.window = { chuckleNative: disk.api };
    const enormous = { ...SOL_RING, id: 'a-very-long-card', artist: 'x'.repeat(HANGOUT_STORE_LIMITS.chars) };
    const room = roomReducer(roomAt('room-mine', 9), act.deckMaybe({ cardId: enormous.id, cards: [enormous] }));
    expect(await saveRoom(room)).toEqual({ ok: false, error: 'This room has grown too large to save.' });
    expect(disk.writes).toEqual([]);
    expect(idsOf(await listRooms())).toEqual(['room-a']);
  });

  it('does saves asked for at the same moment one at a time, so none undoes another', async () => {
    const disk = bridgeOver();
    const pause = () => new Promise(resolve => setTimeout(resolve, 2));
    const slowRead = disk.api.readHangout;
    disk.api.readHangout = async () => {
      // Read first, answer later: two saves reading at once would both see
      // the file as it was before either wrote.
      const answer = await slowRead();
      await pause();
      return answer;
    };
    globalThis.window = { chuckleNative: disk.api };
    const answers = await Promise.all([saveRoom(roomAt('room-a', 1)), saveRoom(roomAt('room-b', 2)), deleteRoom('room-a'), saveRoom(roomAt('room-c', 3))]);
    expect(answers).toEqual([{ ok: true }, { ok: true }, { ok: true }, { ok: true }]);
    expect(idsOf(await listRooms())).toEqual(['room-c', 'room-b']);
    expect(disk.writes).toHaveLength(4);
  });

  it('goes on saving after a save that failed', async () => {
    const disk = bridgeOver();
    const write = disk.api.writeHangout;
    let failing = true;
    disk.api.writeHangout = async (text) => {
      if (!failing) return write(text);
      failing = false;
      throw new Error('The disk is full.');
    };
    globalThis.window = { chuckleNative: disk.api };
    // Both asked for before either has run: the second waits behind the first.
    const both = [saveRoom(roomAt('room-a', 1)), saveRoom(roomAt('room-b', 2))];
    expect(await Promise.all(both)).toEqual([{ ok: false, error: 'The disk is full.' }, { ok: true }]);
    expect(idsOf(await listRooms())).toEqual(['room-b']);
  });

  it('uses the browser\'s key for a copy of the app whose bridge keeps no rooms', async () => {
    globalThis.window = { chuckleNative: { readDecks: async () => ({ ok: true, contents: null }), writeDecks: async () => ({ ok: true }) } };
    expect(await saveRoom(roomAt('room-1', 5))).toEqual({ ok: true });
    expect(store.has(KEY)).toBe(true);
    expect(idsOf(await listRooms())).toEqual(['room-1']);
  });
});

// ─── The two halves of the bridge itself ────────────────────────────────────
//
// main.cjs and preload.cjs are loaded as they ship. Only what they `require`
// is stood in for: `electron` (which outside the app is just the path to a
// binary) and `fs/promises` (so nothing here writes to a real disk; a real one
// is what electron/__tests__/safe-store.test.js is about). The
// stand-ins answer only requests made from inside electron/, so the test
// runner's own modules are untouched.

const require = createRequire(import.meta.url);
const Module = require('node:module');

// main.cjs names its single-copy lock after this folder, for the whole computer,
// so two test runs at once need different ones.
const DATA = join('/', `app-data-${process.pid}`);
const ROOMS_FILE = join(DATA, 'userData', 'hangout', 'rooms.json');

const disk = new Map();
const made = [];
let diskFault = null;
let inode = 0;
const missing = (file) => Object.assign(new Error(`ENOENT: no such file or directory, open '${file}'`), { code: 'ENOENT' });
const fakeFs = {
  mkdir: async (dir, options) => {
    if (diskFault) throw diskFault;
    made.push([dir, options]);
  },
  open: async (file, flags) => {
    if (diskFault) throw diskFault;
    if (flags !== 'w') throw missing(file); // folders are not opened here
    return {
      writeFile: async (contents, encoding) => { disk.set(file, { contents, encoding, inode: inode += 1 }); },
      sync: async () => {},
      close: async () => {}
    };
  },
  // No file here is a link, and this is how a disk says so.
  readlink: async (file) => {
    throw disk.has(file) ? Object.assign(new Error(`EINVAL: invalid argument, readlink '${file}'`), { code: 'EINVAL' }) : missing(file);
  },
  stat: async (file) => {
    if (!disk.has(file)) throw missing(file);
    return { ino: disk.get(file).inode, size: disk.get(file).contents.length, mtimeMs: 0 };
  },
  link: async (from, to) => {
    if (!disk.has(from)) throw missing(from);
    disk.set(to, disk.get(from));
  },
  rename: async (from, to) => {
    if (!disk.has(from)) throw missing(from);
    disk.set(to, disk.get(from));
    disk.delete(from);
  },
  readFile: async (file) => {
    if (diskFault) throw diskFault;
    if (!disk.has(file)) throw missing(file);
    return disk.get(file).contents;
  },
  unlink: async (file) => {
    disk.delete(file);
  }
};

const handlers = new Map();
const exposed = {};
const fakeElectron = {
  app: { commandLine: { hasSwitch: () => true }, getPath: (name) => join(DATA, name), whenReady: () => new Promise(() => {}), on: () => {}, requestSingleInstanceLock: () => true },
  ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) },
  ipcRenderer: { invoke: (channel, ...args) => handlers.get(channel)({ sender: 'renderer' }, ...args), on: () => {}, removeListener: () => {} },
  contextBridge: { exposeInMainWorld: (name, api) => { exposed[name] = api; } },
  BrowserWindow: { getAllWindows: () => [] },
  shell: {}, Menu: {}, screen: {}
};

const realLoad = Module._load;
Module._load = function load(request, parent, ...rest) {
  if (/[\\/]electron[\\/][^\\/]+\.cjs$/.test(parent?.filename || '')) {
    if (request === 'electron') return fakeElectron;
    if (request === 'fs/promises') return fakeFs;
  }
  return realLoad.call(this, request, parent, ...rest);
};
require('../../../electron/main.cjs');
require('../../../electron/preload.cjs');

afterAll(() => {
  Module._load = realLoad;
});

describe('the bridge — the main process', () => {
  const write = (...args) => handlers.get('write-hangout')({ sender: 'renderer' }, ...args);
  const read = (...args) => handlers.get('read-hangout')({ sender: 'renderer' }, ...args);

  beforeEach(() => {
    disk.clear();
    made.length = 0;
    diskFault = null;
  });

  it('writes the rooms to one file under the app\'s own data folder, and reads them back', async () => {
    expect(await write('{"rooms":[]}')).toEqual({ ok: true, path: ROOMS_FILE });
    expect([...disk.keys()]).toEqual([ROOMS_FILE]);
    expect(disk.get(ROOMS_FILE)).toMatchObject({ contents: '{"rooms":[]}', encoding: 'utf8' });
    expect(made).toEqual([[join(DATA, 'userData', 'hangout'), { recursive: true }]]);
    expect(await read()).toEqual({ ok: true, contents: '{"rooms":[]}' });
  });

  it('takes no path from the renderer, whatever else is sent along', async () => {
    await write('{"rooms":[1]}', '/somewhere/else.json', { path: '../../escape.json' });
    await read('/somewhere/else.json');
    expect([...disk.keys()]).toEqual([ROOMS_FILE]);
  });

  it('keeps its file apart from the deck box, the persona library and the match slot', async () => {
    await write('{"rooms":[]}');
    await handlers.get('write-decks')({}, '{"decks":[]}');
    await handlers.get('write-personas')({}, '{"personas":[]}');
    await handlers.get('write-save')({}, '{"gameState":{}}');
    expect(disk.size).toBe(4);
    expect(disk.get(ROOMS_FILE).contents).toBe('{"rooms":[]}');
    expect((await handlers.get('read-decks')({})).contents).toBe('{"decks":[]}');
  });

  it('reads a file that is not there yet as no rooms', async () => {
    expect(await read()).toEqual({ ok: true, contents: null });
  });

  it('refuses what is not text, and text with nothing in it', async () => {
    for (const nothing of [undefined, null, '', 7, { rooms: [] }, ['{}']]) {
      expect(await write(nothing)).toEqual({ ok: false, error: 'Nothing to save.' });
    }
    expect(disk.size).toBe(0);
  });

  it('refuses more than eight megabytes, which is the number the store works to', async () => {
    expect(HANGOUT_STORE_LIMITS.chars).toBe(8 * 1024 * 1024);
    expect(await write('x'.repeat(HANGOUT_STORE_LIMITS.chars + 1))).toEqual({ ok: false, error: 'Brew Night rooms are too large to write (>8MB).' });
    expect(disk.size).toBe(0);
    expect((await write('x'.repeat(HANGOUT_STORE_LIMITS.chars))).ok).toBe(true);
  });

  it('reports a disk that will not be written or read, and does not throw', async () => {
    diskFault = Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
    expect(await write('{"rooms":[]}')).toEqual({ ok: false, error: 'Could not write Brew Night rooms: EACCES: permission denied' });
    expect(await read()).toEqual({ ok: false, error: 'Could not read Brew Night rooms: EACCES: permission denied' });
  });
});

describe('the bridge — the preload, and the whole way through', () => {
  beforeEach(() => {
    disk.clear();
    diskFault = null;
  });

  afterEach(() => {
    delete globalThis.window;
  });

  it('adds the two room methods to chuckleNative and leaves the others there', () => {
    const native = exposed.chuckleNative;
    expect(typeof native.writeHangout).toBe('function');
    expect(typeof native.readHangout).toBe('function');
    for (const method of ['writeDebugLog', 'writeSave', 'readSave', 'deleteSave', 'writeDecks', 'readDecks', 'writePersonas', 'readPersonas']) {
      expect(typeof native[method], method).toBe('function');
    }
    expect(typeof native.updates.check).toBe('function');
  });

  it('saves a room from the store to the file and lists it again', async () => {
    globalThis.window = { chuckleNative: exposed.chuckleNative };
    const room = roomAt('room-1', 5);
    expect(await saveRoom(room)).toEqual({ ok: true });
    expect([...disk.keys()]).toEqual([ROOMS_FILE]);
    expect(onFile(disk.get(ROOMS_FILE).contents).rooms[0].id).toBe('room-1');
    expect(await listRooms()).toEqual({ ok: true, rooms: [serializeRoom(room)] });
    expect(await deleteRoom('room-1')).toEqual({ ok: true });
    expect(await listRooms()).toEqual({ ok: true, rooms: [] });
    expect(touched).toEqual([]);
  });

  it('tells the store when the disk failed, and the store tells its caller', async () => {
    globalThis.window = { chuckleNative: exposed.chuckleNative };
    await saveRoom(roomAt('room-1', 5));
    diskFault = Object.assign(new Error('EIO: i/o error'), { code: 'EIO' });
    expect(await saveRoom(roomAt('room-2', 6))).toEqual({ ok: false, error: 'Could not read Brew Night rooms: EIO: i/o error' });
    diskFault = null;
    expect(idsOf(await listRooms())).toEqual(['room-1']);
  });
});
