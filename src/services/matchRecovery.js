// The match's safety net (0.101): what the table goes back to when the
// program itself fails, and who decides what failed.
//
// Every state the table settles on is remembered here, in memory and a few
// steps back; earlier points go to disk (services/recoveryCheckpoints.js).
// Tabletop runs every functional update through `guard`. When one throws,
// the table gets the last good state back with an `engineFault` on it
// (engine/recovery.js), and that state answers no further update until the
// fault is answered: by the player in EngineFaultDialog, or by
// useMatchRecovery when nobody is at the table.
//
// WHICH STATE IS GOOD. While an item resolves, the state it started from:
// a resolution can stop halfway to ask something, with the item already off
// the stack, and only the start of it can be stood on again. Otherwise the
// last state that rendered AND got through its effects — not the `prev` the
// failing update was handed, which nothing has vouched for.
//
// WHAT FAILED. The item being resolved, if there is one; else the step. A
// repeat is counted against that same item or step (`tries`), which is what
// stops the table from offering, or an AI-only table from making, the same
// failing attempt for ever. `strikes` counts every fault of one turn: past
// `OFTEN` the player is also offered to end the turn or go home (`often`),
// and past `FAULTS_PER_TURN` an AI-only table ends the turn (`exhausted`).
//
// One match is played at a time, so one recorder serves the app. It outlives
// the Tabletop component on purpose: the crash screen, which replaces the
// table, takes its way back from here.

import { labelFor, seatIsAi, seatsOf, zoneKey } from '../engine/seats';
import { labelOf } from '../engine/phases';
import { faultItemOf, hasQuestion, isWayBack, redactHidden, stepKeyOf, turnKeyOf } from '../engine/recovery';
import { record } from './debugLog';
import { checkpointStore } from './recoveryCheckpoints';

export const FAULTS_PER_TURN = 12;
const OFTEN = 3;
const MAX_POINTS = 4;
const WRITE_EVERY_MS = 4000;
const LOAD_PATIENCE_MS = 1500;

const capitalised = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** The table's log line for a fault: public, so it names nothing that is not in plain sight. */
const faultLine = (fault) => `System: ${fault.item
  ? `${capitalised(fault.item.name)} could not finish because of a program error.`
  : `${fault.step === 'mulligan' ? 'The opening hands' : `${labelFor(fault.seat)}'s ${labelOf(fault.step)} step`} ran into a program error.`} The table was put back to just before it.`;

/** Do these two states belong to the same match? Card ids are minted once per match. */
export const sameMatch = (a, b) => {
  const ids = (state) => seatsOf(state).flatMap(seat => ['Library', 'Hand', 'Graveyard', 'Exile', 'Battlefield', 'CommandZone']
    .flatMap(zone => [state?.[zoneKey(seat, zone)]].flat()).map(card => card?.instanceId || card?.card?.instanceId)).filter(Boolean);
  if (!a || !b) return false;
  const known = new Set(ids(a));
  return ids(b).some(id => known.has(id));
};

/** `points` (newest first) with one more: the latest of this step, the latest of the step before, then one per earlier turn. */
export const withPoint = (points, point) => {
  const [head, ...older] = points;
  const list = head && stepKeyOf(head.state) === stepKeyOf(point.state) ? [point, ...older] : [point, ...points];
  return list.filter((entry, i) => i < 2 || turnKeyOf(entry.state) !== turnKeyOf(list[i - 1].state)).slice(0, MAX_POINTS);
};

export const createMatchRecovery = ({ store = checkpointStore, now = () => Date.now() } = {}) => {
  let trail, points, disk, reading, held, lastWrite, resolving, history, tries, strikes, turn, faults, noted, faulted, restored, unfit, crashed, opened;
  let ready = Promise.resolve();
  let sink = null;
  let serial = 0;

  const forget = () => {
    trail = [];          // the last two settled states, newest first
    points = [];         // earlier quiet states, newest first: [{ id, state }]
    disk = [];           // …the ones on disk
    reading = null;      // the read of a resumed match's points, until it has answered
    held = null;         // the newest point kept meanwhile: writing it would drop all those not read yet
    lastWrite = 0;
    resolving = null;    // { item, state }: the item being resolved and the state it started from
    history = [];        // the table's undo snapshots, for a table that crashed
    tries = new Map();   // fault key -> how often it has failed this turn
    strikes = 0;
    turn = null;
    faults = new Map();  // fault id -> { state, error }
    noted = new Set();
    faulted = false;     // the table is showing a fault
    restored = null;     // the point the crash screen last sent the match back to, until it settles
    unfit = new WeakSet();
    crashed = null;
    opened = null;       // the state the table opened on, if it was not a new match
  };
  forget();

  const newId = () => `${now().toString(36)}-${(serial += 1)}`;
  const blameKey = (item, state) => (item ? `item:${item.instanceId}` : `step:${stepKeyOf(state)}`);

  // The state to go back to, with the fault on it. Built once per id: React
  // may run an updater twice, and both runs must give the same state and
  // count one failure.
  const raise = (id, error, good, item = null) => {
    if (faults.has(id)) return faults.get(id).state;
    if (!good) return good;
    const key = blameKey(item, good);
    tries.set(key, (tries.get(key) || 0) + 1);
    strikes += 1;
    turn = turnKeyOf(good);
    const fault = {
      id,
      item: faultItemOf(item),
      seat: item?.controller || good.activePlayer,
      step: good.mulliganPhase ? 'mulligan' : good.currentPhase,
      tries: tries.get(key),
      often: strikes > OFTEN,
      exhausted: strikes > FAULTS_PER_TURN,
      logAt: (good.logHistory || []).length
    };
    const state = { ...good, engineFault: fault, logHistory: [...(good.logHistory || []), faultLine(fault)] };
    faults.set(id, { state, error });
    faulted = true;
    return state;
  };

  const raiseHere = (id, error, prev) => raise(id, error, resolving?.state || trail[0] || prev, resolving?.item);

  const keep = (state) => {
    if (points[0]?.state === state) return;
    const point = { id: Math.max(now(), (points[0]?.id || 0) + 1, (disk[0]?.id || 0) + 1), state };
    points = withPoint(points, point);
    if (reading) { held = point; return; }
    if (now() - lastWrite >= WRITE_EVERY_MS) writeDown(point);
  };

  // `disk` is what is really there. A point that was refused is taken off it
  // again, and what it would have replaced is kept by the next write.
  const writeDown = (point) => {
    lastWrite = now();
    const before = disk, list = disk = withPoint(disk, point);
    Promise.resolve(store.write(point, list.map(entry => entry.id))).then(written => {
      if (written === false) disk = disk === list ? before : disk.filter(entry => entry !== point);
    });
  };

  let failedAt = null;
  const self = {
    /** A table has opened: on a new match (`null`), a resumed one, or the point the crash screen chose. */
    open: (state = null) => {
      if (state?.engineFault && restored && faults.get(state.engineFault.id)?.state === state) return;
      forget();
      opened = state;
      if (!state) { ready = store.clear(); return; }
      const read = reading = store.load();
      ready = read.then(found => {
        if (reading !== read) return;   // that match has been left since
        reading = null;
        disk = found.filter(point => sameMatch(point.state, state));
        points = points.reduceRight((list, point) => withPoint(list, point), disk);
        if (held) writeDown({ ...held, id: Math.max(held.id, (disk[0]?.id || 0) + 1) });
        held = null;
      });
    },
    /** Resolves once the points on disk have been read (or are taking too long). */
    ready: () => Promise.race([ready, new Promise(resolve => setTimeout(resolve, LOAD_PATIENCE_MS))]),
    /** The match is over or discarded: nothing of it is kept. */
    close: () => { forget(); return store.clear(); },
    /** The table faults are shown on: its raw state setter, and what it shows now. Returns the way to stop. */
    listen: (setRaw, showing) => {
      const table = { setRaw, showing };
      sink = table;
      return () => { if (sink === table) sink = null; };
    },

    /**
     * A state setter's argument, made safe. A throwing update becomes the
     * last good state with the fault on it; a table with an unanswered fault
     * takes no update at all. A plain value replaces the table, as always.
     */
    guard: (next) => {
      if (typeof next !== 'function') return next;
      const id = newId();
      return prev => {
        if (prev?.engineFault) return prev;
        try { return next(prev); } catch (error) { return raiseHere(id, error, prev); }
      };
    },
    /** Did something fail while this state was on the table? */
    failedOn: (state) => !!state && state === failedAt,
    /** `item` starts resolving on `state`. */
    begin: (state, item) => { if (item && !state?.engineFault) resolving = { item, state }; },
    /**
     * A failure outside a state update: a timer, an effect, an answer given
     * for an AI player. False when there is no match on the table to put
     * back, so it is still the caller's.
     */
    report: (error) => {
      if (!sink?.showing()) { self.note(error, 'no match on the table'); return false; }
      if (faulted) { self.note(error, 'while a fault was open'); return true; }
      failedAt = sink.showing();
      const id = newId();
      // Now, not when the update runs: a failing EFFECT is caught before the
      // state it belongs to would be counted as settled.
      if (resolving || trail[0]) raiseHere(id, error, null);
      sink.setRaw(prev => (!prev || prev.engineFault ? prev : raiseHere(id, error, prev)));
      return true;
    },
    /** `report`, for the promise of an async handler. */
    watch: (promise) => Promise.resolve(promise).catch(self.report),

    /**
     * `state` rendered and its effects ran. `pending`: something is still
     * open around it (a question, a picker, an answer on its way).
     */
    settle: (state, { pending = false, undo = [] } = {}) => {
      history = undo;
      if (!state) return;
      restored = null;
      faulted = !!state.engineFault;
      if (faulted) { resolving = null; return; }
      // The resolution is over once its item is gone and nothing is left to
      // ask, or only the player's own work on it by hand is left: that is done
      // on a table that stands. While the item is still on top it is only about
      // to happen: the passes that led to it can commit after it began.
      const onTop = !!resolving && (state.stack || []).at(-1)?.instanceId === resolving.item.instanceId;
      const byHand = !!resolving && state.byHand?.id === resolving.item.instanceId;
      if (resolving && !onTop && (!pending || byHand)) resolving = null;
      // A picker's own flag cannot be stood on: the picker is not in the state.
      if (state.isSearchingLibrary || state.isBrainstorming) return;
      if (onTop) resolving = { ...resolving, state };
      if (state !== trail[0]) trail = [state, ...trail].slice(0, 2);
      if (turn && turnKeyOf(state) !== turn) { turn = null; strikes = 0; tries.clear(); }
      if (!state.gameOver && !(state.stack || []).length && !hasQuestion(state)) keep(state);
    },

    /**
     * The table itself could not be drawn. The point to put the match back
     * to, with the fault on it, or null when there is none (ask again after
     * `ready`). A point that then crashes as well is not given twice.
     */
    crash: (error) => {
      if (crashed?.error === error) return crashed.state;
      if (restored) unfit.add(restored);
      const good = [resolving?.state, ...trail, ...points.map(point => point.state)].find(state => state && !unfit.has(state));
      if (!good) return null;
      const state = raise(newId(), error, good, good === resolving?.state ? resolving.item : null);
      restored = good;
      crashed = { error, state };
      return state;
    },
    /** The undo snapshots a table opening on `state` starts with: the crashed table's own, else none. */
    historyFor: (state) => (state?.engineFault && restored ? history : []),

    /** Where "Step back" goes from this faulted state: `{ target, remaining }`, or null. */
    stepBack: (state, undo = []) => {
      const line = 'System: The table went back to an earlier point.';
      const to = (point, remaining) => ({ target: { ...point, logHistory: [...(point.logHistory || []), line] }, remaining });
      for (let i = undo.length - 1; i >= 0; i -= 1) if (isWayBack(undo[i], state)) return to(undo[i], undo.slice(0, i));
      // Not to a board this one only repeats: all that came since is that line.
      const repeats = ({ logHistory = [] }) => {
        const since = (state?.logHistory || []).slice(logHistory.length, state?.engineFault?.logAt);
        return since.length > 0 && since.every(said => said === line);
      };
      const point = points.find(entry => isWayBack(entry.state, state) && !repeats(entry.state));
      return point ? to(point.state, []) : null;
    },
    /**
     * Has this step already failed on this AI player's own turn? Then it is
     * not asked again: it would try the same thing. It passes the step.
     */
    standsDown: (state, seat) => state?.activePlayer === seat && seatIsAi(state, seat) && (tries.get(blameKey(null, state)) || 0) > 0,

    /** The fault, once, to the console and the debug capture — the only two places the error's own words go in full. */
    log: (fault) => {
      if (!fault || noted.has(fault.id)) return;
      noted.add(fault.id);
      self.note(faults.get(fault.id)?.error, fault.item ? `resolving ${fault.item.name}` : `step ${fault.step}`, { seat: fault.seat, tries: fault.tries });
    },
    /** A response the program failed on, in the shape of one the executor refused: nothing happened, and only the seat hears it. */
    refusal: (state, error) => {
      self.note(error, 'an AI response');
      return { state, toasts: [], notes: ['That response could not be made.'], shouldPause: false };
    },
    /** Any other failure worth keeping, to the same two places. */
    note: (error, where, more = {}) => {
      console.error(`Engine error (${where})`, error);
      record('engine-error', { where, ...more, message: String(error?.message || error), stack: String(error?.stack || '').split('\n').slice(0, 8).join('\n') });
    },
    /** Text for "Copy diagnostics": the error and where it came from, without the names of hidden cards. */
    diagnostics: (fault, state, error = faults.get(fault?.id)?.error) => redactHidden([
      `ChuckleMagic ${typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}`.trim(),
      ...(fault ? [fault.item ? `While resolving ${fault.item.name}` : `During ${labelFor(fault.seat)}'s ${labelOf(fault.step)} step`,
        `Turn ${state?.turnNumber ?? '?'}, attempt ${fault.tries}`] : []),
      String(error?.stack || error || 'No error details are left.')
    ].join('\n'), state || opened)
  };
  return self;
};

export const matchRecovery = createMatchRecovery();
