// 0.96.0 — one Brew Night table (brewTable.js) and the readings the screen
// takes from it (useHangoutRoom.js's pure helpers). No DOM and no React: a
// table is made outside React precisely so that it can be driven like this.
//
// What is pinned:
//   - the store applies an action before `dispatch` returns, so the
//     controller never reads a stale room, and tells its subscribers once;
//   - the screen is TOLD who is thinking, how every guest took a beat (with a
//     stamp that only goes up), and when a brief is on the table;
//   - the room is saved a moment after it last changed — once for a burst of
//     changes, never for a change that moved nothing a save keeps — and at
//     once when the screen lets go.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QUIET, SAVE_AFTER_MS, createBrewTable, createRoomStore, createSignal } from '../brewTable';
import { chipsOf, personasOf, pullOf } from '../useHangoutRoom';
import { act, roomReducer } from '../../../services/hangoutRoom';
import { fixtureCard } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');

/** A clock the test turns by hand. */
const handClock = () => {
  let next = 1;
  const due = new Map();
  return {
    set: (fn, ms) => {
      due.set(next, { fn, ms });
      next += 1;
      return next - 1;
    },
    clear: (id) => due.delete(id),
    waiting: () => [...due.values()].map(one => one.ms),
    run: () => {
      const all = [...due.values()];
      due.clear();
      all.forEach(one => one.fn());
    }
  };
};

const tableFor = ({ guests = ['liliana', 'nissa'], world = worldOf() } = {}) => {
  const timers = handClock();
  const table = createBrewTable({ room: roomFor(guests), deps: world.deps, timers });
  return { table, timers, world, room: () => table.store.getRoom() };
};

const settle = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the two things React watches', () => {
  it('a signal tells its subscribers of a change, and not of a patch that changed nothing', () => {
    const signal = createSignal({ n: 1 });
    const heard = vi.fn();
    const stop = signal.subscribe(heard);
    signal.set({ n: 2 });
    signal.set(state => state);
    expect(signal.get()).toEqual({ n: 2 });
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    signal.set({ n: 3 });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('the room store applies an action before dispatch returns, and is silent for one that moved nothing', () => {
    const store = createRoomStore(roomFor(['liliana']));
    const heard = vi.fn();
    store.subscribe(heard);
    store.dispatch(act.viewSet({ view: 'build' }));
    expect(store.getRoom().view).toBe('build');
    store.dispatch(act.viewSet({ view: 'build' }));
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('what the screen is told', () => {
  it('starts quiet, with the engine index ready when one was handed in', () => {
    const { table } = tableFor();
    expect(table.signals.get()).toEqual({ ...QUIET, supportReady: true });
    expect(table.supportOf(SOL_RING).level).toBeTruthy();
  });

  it('every guest looks at a beat, each look stamped later than the last', async () => {
    const { table } = tableFor();
    const looks = [];
    table.signals.subscribe(() => {
      const look = table.signals.get().presence.liliana;
      if (look && look !== looks[looks.length - 1]) looks.push(look);
    });
    await table.controller.crown(MEREN, { override: true });
    expect(Object.keys(table.signals.get().presence).sort()).toEqual(['liliana', 'nissa']);
    // The crown is looked at the moment it happens — before anybody answers it.
    expect(looks[0]).toMatchObject({ cardId: MEREN.id, kind: 'crown' });
    await table.controller.add(SOL_RING, { override: true });
    expect(looks[looks.length - 1]).toMatchObject({ cardId: SOL_RING.id, kind: 'add' });
    const stamps = looks.map(look => look.stamp);
    expect(stamps).toEqual([...stamps].sort((a, b) => a - b));
    expect(new Set(stamps).size).toBe(stamps.length);
  });

  it('a brief dealt is on the table until it is shaken on', async () => {
    const { table, room } = tableFor();
    const dealt = await table.controller.dealBrief();
    expect(dealt.ok).toBe(true);
    expect(table.signals.get().pendingBrief.title).toBe(dealt.brief.title);
    expect(room().brief.constraints).toEqual([]);
    await table.controller.acceptBrief();
    expect(table.signals.get().pendingBrief).toBe(null);
    expect(room().brief.title).toBe(dealt.brief.title);
  });

  it('nobody is left thinking once a guest has answered', async () => {
    const { table } = tableFor();
    const seen = [];
    table.signals.subscribe(() => seen.push(table.signals.get().turn?.phase ?? null));
    await table.controller.say('What should lead this deck?');
    expect(seen).toContain('thinking');
    expect(table.signals.get().turn).toBe(null);
  });
});

describe('saving', () => {
  it('saves once, a moment after a burst of changes', async () => {
    const { table, timers, world } = tableFor();
    await table.controller.rename('One');
    await table.controller.rename('Two');
    await table.controller.rename('Three');
    expect(world.log.saves).toHaveLength(0);
    expect(timers.waiting()).toEqual([SAVE_AFTER_MS]);
    timers.run();
    await settle();
    expect(world.log.saves).toHaveLength(1);
    expect(world.log.saves[0].deck.name).toBe('Three');
  });

  it('does not save for a change no save keeps', async () => {
    const { table, timers, world } = tableFor();
    await table.controller.show('build');
    expect(timers.waiting()).toEqual([]);
    expect((await table.saveNow()).saved).toBe(false);
    expect(world.log.saves).toHaveLength(0);
  });

  it('saves at once when the screen lets go, and calls off whoever was thinking', async () => {
    const { table, timers, world } = tableFor();
    await table.controller.rename('Leaving');
    const done = await table.release();
    expect(done.saved).toBe(true);
    expect(world.log.saves).toHaveLength(1);
    expect(timers.waiting()).toEqual([]);
    expect(table.signals.get().turn).toBe(null);
    // Held again, it is the same table: nothing was torn down.
    table.hold();
    expect((await table.controller.rename('Back')).ok).toBe(true);
  });
});

describe('a save that failed, and a table that was left', () => {
  it('a failed save is still owed: the next change tries again, and letting go says it could not', async () => {
    const world = worldOf();
    let failing = true;
    const kept = world.deps.saveRoom;
    world.deps.saveRoom = async (room) => (failing ? { ok: false, error: 'The disk is full.' } : kept(room));
    const { table, timers } = tableFor({ world });
    await table.controller.rename('Owed');
    timers.run();
    await settle();
    expect(world.log.saves).toHaveLength(0);
    // Not marked as saved: leaving tries again, and reports the failure instead of a quiet "ok".
    const left = await table.release();
    expect(left).toMatchObject({ ok: false, saved: false });
    // And once the disk answers, the same room is written.
    failing = false;
    const later = await table.saveNow();
    expect(later).toMatchObject({ ok: true, saved: true });
    expect(world.log.saves.at(-1).deck.name).toBe('Owed');
  });

  it('a table that was left writes nothing more, whatever lands afterwards', async () => {
    const world = worldOf();
    let open;
    const gate = new Promise((resolve) => { open = resolve; });
    const search = world.deps.searchCatalogue;
    world.deps.searchCatalogue = async (...args) => {
      await gate;
      return search(...args);
    };
    const { table, timers } = tableFor({ world });
    await table.controller.rename('Leaving');
    // A brief is being probed against the catalogue when the player walks out.
    const dealing = table.controller.dealBrief();
    await settle();
    const left = await table.retire();
    expect(left).toMatchObject({ ok: true, saved: true });
    const saves = world.log.saves.length;
    const transcript = table.store.getRoom().transcript.length;
    // Now the catalogue answers. Nothing changes, and nothing is saved.
    open();
    await dealing;
    await table.controller.idle();
    timers.run();
    await settle();
    expect(world.log.saves).toHaveLength(saves);
    expect(table.store.getRoom().transcript).toHaveLength(transcript);
    expect(table.signals.get().pendingBrief).toBe(null);
    expect((await table.saveNow()).saved).toBe(false);
    // Retiring again is nothing.
    expect(await table.retire()).toMatchObject({ ok: true, saved: false });
  });

  it('says whether the script is the table\'s own choice or a model gone quiet', () => {
    expect(tableFor().table.practice()).toBe(true);
    const hosted = worldOf({ config: { provider: 'openrouter', apiKey: 'k', model: 'm' } });
    expect(tableFor({ world: hosted }).table.practice()).toBe(false);
    const none = worldOf({ config: null });
    expect(tableFor({ world: none }).table.practice()).toBe(true);
  });
});

describe('the readings', () => {
  it('seats only guests the roster knows by their own id', () => {
    expect(Object.keys(personasOf(['liliana', 'nobody-by-this-name', 'jace']))).toEqual(['liliana', 'jace']);
    expect(personasOf(null)).toEqual({});
  });

  it('draws a chip for every rule that can be read, with the rule\'s own numbers beside it', () => {
    let room = roomFor(['liliana']);
    room = roomReducer(room, act.briefSet({ title: 'Cheap', constraints: [{ kind: 'budget', params: { total: 50 }, by: 'brief' }, { kind: 'perCard', params: { max: 1 }, by: 'player' }] }));
    const chips = chipsOf(room);
    expect(chips.map(chip => chip.kind)).toEqual(['budget', 'perCard']);
    expect(chips[0]).toMatchObject({ by: 'brief', params: { total: 50 }, progress: { have: 0, want: 50 } });
    expect(chips[1].label).toBeTruthy();
    expect(chipsOf(null)).toEqual([]);
  });

  it('adds up what the night has turned over', () => {
    let room = roomFor(['liliana']);
    expect(pullOf(room)).toMatchObject({ packs: 0, total: 0, best: null });
    room = roomReducer(room, act.packOpen({
      pack: { id: 'p1', kind: 'brew', label: 'Brew pack', by: null, setCode: null, seed: 1, slots: [{ cardId: MEREN.id, slot: 'legend' }, { cardId: SOL_RING.id, slot: 'ramp' }], revealed: 0 },
      cards: [MEREN, SOL_RING]
    }));
    // Opened is not pulled: a card still face down is worth nothing yet.
    expect(pullOf(room)).toMatchObject({ packs: 1, total: 0, best: null });
    room = roomReducer(room, act.packReveal({ packId: 'p1', count: 1 }));
    expect(pullOf(room).best.cardId).toBe(MEREN.id);
    room = roomReducer(room, act.packReveal({ packId: 'p1' }));
    const pull = pullOf(room);
    expect(pull.packs).toBe(1);
    expect(pull.total).toBeGreaterThan(0);
    expect([MEREN.id, SOL_RING.id]).toContain(pull.best.cardId);
  });
});
