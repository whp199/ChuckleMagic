// src/components/hangout/brewTable.js — one Brew Night table: the room, the
// controller that runs it, and what the screen is told while it runs (0.96.0).
//
// THE PROBLEM THIS SOLVES. The night's controller is handed the room by two
// functions and tells the screen things by three callbacks. Keep the room in
// a component's reducer and the controller reads a room one draw old; keep
// "who is thinking" in component state and the callbacks have nowhere to
// write until the component has mounted — and in development React mounts
// everything twice, so a controller made in an effect is thrown away with a
// guest half-way through a sentence.
//
// So a table is made OUTSIDE React, once, and React only watches it:
//
//   * `store` holds the room and applies an action the moment it is sent
//     (`roomReducer`), so the controller never reads a stale room.
//   * `signals` holds what is only happening NOW — who is thinking, every
//     guest's look at the last thing that happened, a brief dealt and not
//     yet shaken on, the last big pull — none of which a save keeps.
//   * `controller` is the night, with the same `supportOf` the screen draws
//     its engine marks from, so a tile and the gate cannot disagree.
//   * the room is SAVED a moment after it last changed (`SAVE_AFTER_MS`),
//     and at once when the screen lets go of the table (`release`). Every
//     change is stamped by the controller, so "changed" is `updatedAt`.
//
// Both `store` and `signals` have the `subscribe` / `get` shape
// `useSyncExternalStore` wants; `useHangoutRoom.js` is the hook that reads them.
//
// A table can be released and held again (`hold`): releasing saves and calls
// off a turn in flight, and nothing else — which is what a development double
// mount needs. Leaving the room for good is `retire`: one last save, and then
// the table changes and writes nothing more, whatever was still in the air.
// Without that, a pack that lands after the player has gone would save the
// room again — over the copy a resumed night is working on, or back into
// existence after the player deleted it.

import { createHangoutController, defaultHangoutDeps } from '../../services/hangoutController';
import { loadSupportIndex, supportOf as supportFromIndex } from '../../services/engineSupport';
import { roomReducer } from '../../services/hangoutRoom';

/** How long the room is left alone, after its last change, before it is saved. */
export const SAVE_AFTER_MS = 800;

/** What the screen is told that no save keeps, before anything has happened. */
export const QUIET = Object.freeze({
  turn: null,            // { guestId, phase: 'dealing' | 'thinking', role: 'lead' | 'aside' } while a guest is answering
  presence: Object.freeze({}),   // { [guestId]: { feeling, mood, cardId, kind, stamp } } — each guest's look at the last beat
  bigPull: null,         // { cardId, usd, stamp } — the last card turned that stopped the table
  pendingBrief: null,    // the brief dealt and not yet shaken on
  supportReady: false,   // whether the engine index has loaded
  beats: 0               // counts every look, so the same reaction twice is still news
});

/** A value with subscribers: `get`, `set(patch | fn)`, `subscribe(listener)`. */
export const createSignal = (initial) => {
  let value = initial;
  const listeners = new Set();
  return {
    get: () => value,
    set: (patch) => {
      const next = typeof patch === 'function' ? patch(value) : { ...value, ...patch };
      if (next === value) return;
      value = next;
      [...listeners].forEach(listener => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};

/** The room, and the one way it changes. A change is applied before `dispatch` returns. */
export const createRoomStore = (initial) => {
  let room = initial;
  const listeners = new Set();
  return {
    getRoom: () => room,
    dispatch: (action) => {
      const next = roomReducer(room, action);
      if (next === room) return;
      room = next;
      [...listeners].forEach(listener => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};

// Every guest's look at a beat, folded into what the screen already knows.
// Each look carries a stamp that only ever goes up, so a seat can restart its
// nod when the same guest feels the same way about the next card.
const looked = (state, reactions, info) => {
  const list = Array.isArray(reactions) ? reactions.filter(one => one && typeof one.guestId === 'string') : [];
  const pull = info?.bigPull && typeof info.bigPull.cardId === 'string' ? info.bigPull : null;
  if (!list.length && !pull) return state;
  const beats = state.beats + 1;
  const presence = { ...state.presence };
  list.forEach(one => {
    presence[one.guestId] = {
      feeling: one.feeling ?? null, mood: one.mood ?? 'idle', cardId: one.cardId ?? null, kind: info?.kind ?? '', stamp: beats
    };
  });
  return { ...state, beats, presence, ...(pull ? { bigPull: { cardId: pull.cardId, usd: pull.usd ?? null, stamp: beats } } : {}) };
};

/**
 * A table for a room. `deps` are laid over the real ones (`defaultHangoutDeps`)
 * — a test, or the development hook, hands in a catalogue of its own. `timers`
 * is `{ set, clear }` and defaults to the real clock.
 *
 * `{ store, signals, controller, supportOf, practice, hold, release, retire, saveNow }`.
 */
export const createBrewTable = ({ room, deps = {}, timers } = {}) => {
  const clock = timers || { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) };
  const store = createRoomStore(room);
  const signals = createSignal(QUIET);

  // The engine index, once it has loaded. Until then every card is "not
  // measured" — never a guess — and the screen is told when that changes.
  let index = null;
  const supportOf = typeof deps.supportOf === 'function'
    ? deps.supportOf
    : (card) => supportFromIndex(card, index);
  if (typeof deps.supportOf === 'function') {
    signals.set({ supportReady: true });
  } else {
    loadSupportIndex().then((loaded) => {
      index = loaded;
      signals.set({ supportReady: true });
    }).catch(() => { /* every card stays "not measured" */ });
  }

  const wired = { ...defaultHangoutDeps(), ...deps, supportOf };
  const controller = createHangoutController({
    getRoom: store.getRoom,
    dispatch: store.dispatch,
    deps: wired,
    onTurn: ({ guestId, phase, role }) => signals.set((state) => {
      if (phase === 'done') return state.turn && state.turn.guestId === guestId ? { ...state, turn: null } : state;
      return { ...state, turn: { guestId, phase, role } };
    }),
    onPresence: (reactions, info) => signals.set(state => looked(state, reactions, info)),
    onBrief: (brief) => signals.set({ pendingBrief: brief || null })
  });

  // ── Saving ──
  let timer = null;
  // The stamp of the last save that LANDED. A save that failed has saved
  // nothing: the room is still owed one, and the next change — or the screen
  // letting go — tries again, and says so if it fails again.
  let savedAt = store.getRoom()?.updatedAt;
  // A table the player has walked away from. Its room is somebody else's now
  // (the lobby may resume it into a new table, or delete it), so it writes
  // nothing more — whatever was still in the air when the player left.
  let retired = false;

  const saveNow = () => {
    if (timer !== null) {
      clock.clear(timer);
      timer = null;
    }
    const now = store.getRoom();
    if (retired || !now || now.updatedAt === savedAt) return Promise.resolve({ ok: true, saved: false });
    const stamp = now.updatedAt;
    return controller.persist().then((done) => {
      if (done.ok === true) savedAt = stamp;
      return { ...done, saved: done.ok === true };
    });
  };

  store.subscribe(() => {
    if (retired || store.getRoom()?.updatedAt === savedAt) return;
    if (timer !== null) clock.clear(timer);
    timer = clock.set(() => {
      timer = null;
      saveNow();
    }, SAVE_AFTER_MS);
  });

  return {
    store,
    signals,
    controller,
    supportOf,
    saveNow,
    /**
     * Whether the script is the table's own choice — Practice Mode, or no
     * provider at all — rather than a model that has gone quiet for now. The
     * screen words the two differently.
     */
    practice: () => {
      try {
        const config = typeof wired.getConfig === 'function' ? wired.getConfig() : null;
        return !config?.provider || config.provider === 'practice';
      } catch {
        return true;
      }
    },
    /** The screen has the table. Nothing to do: it was never put away. */
    hold: () => {},
    /** The screen is letting go: the turn in flight is called off and the room is saved as it stands. */
    release: () => {
      controller.cancel();
      signals.set({ turn: null });
      return saveNow();
    },
    /**
     * The player has LEFT the room — for the lobby, for home, for a match.
     * The room is saved as it stands, and then this table is done: nothing
     * still in the air (a pack being collated, a brief being probed, a list
     * being seated) may change the room or write it again. Unlike `release`
     * there is no coming back; a night resumed is a new table.
     */
    retire: () => {
      controller.cancel();
      signals.set({ turn: null });
      // The save reads the room as it stands now and is on its way before
      // the controller is told to stop; nothing after it gets through.
      const last = saveNow();
      controller.dispose();
      retired = true;
      return last;
    }
  };
};
