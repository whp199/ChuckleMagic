// 0.101 — services/matchRecovery.js: which state the table goes back to when
// something throws, what is blamed, and what is kept for a table that
// crashed or a page that was reloaded.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FAULTS_PER_TURN, createMatchRecovery, sameMatch, withPoint } from '../matchRecovery';
import { setDebugCapture, snapshot } from '../debugLog';
import { answerFault } from '../../engine/recovery';
import { bear, fourSeatState, murder, spellItem, twoSeatState } from '../../engine/__tests__/deckd.fixture';

const memoryStore = (held = []) => {
  const store = { held, load: async () => [...store.held], write: vi.fn(async (point, keep) => { store.held = [point, ...store.held.filter(entry => keep.includes(entry.id))]; }), clear: vi.fn(async () => { store.held = []; }) };
  return store;
};
/** The same, answering later and in the order it was asked, as recoveryCheckpoints.js does. */
const slowStore = (held) => {
  const store = memoryStore(held);
  let last = Promise.resolve();
  const inTurn = (work) => (...args) => { last = last.then(() => work(...args)); return last; };
  return Object.assign(store, { load: inTurn(store.load), write: inTurn(store.write), clear: inTurn(store.clear) });
};
let clock, store, recovery, table;
/** A table: one state, set through the guard as Tabletop sets it, settled like a commit whose effects ran. */
const seat = (state) => {
  table = { state };
  table.setRaw = next => { table.state = typeof next === 'function' ? next(table.state) : next; };
  table.set = next => table.setRaw(recovery.guard(next));
  table.settle = (more) => recovery.settle(table.state, more);
  recovery.listen(table.setRaw, () => table.state);
  table.settle();
};
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  clock = 1_000_000;
  store = memoryStore();
  recovery = createMatchRecovery({ store, now: () => clock });
  recovery.open(null);
});
afterEach(() => vi.unstubAllGlobals());

const base = (over = {}) => twoSeatState({ playerLibrary: [bear('player', 'lib')], logHistory: ['start'], ...over });
const item = spellItem(murder('player'), 'player');
const boom = () => { throw new TypeError('boom'); };

describe('a throwing update', () => {
  it('leaves the last settled board with the fault on it, and blames the step', () => {
    seat(base());
    table.set(prev => ({ ...prev, playerLife: 1 }));   // applied, never settled: nothing has vouched for it
    table.set(boom);
    expect(table.state.playerLife).toBe(40);
    expect(table.state.engineFault).toMatchObject({ item: null, seat: 'ai', step: 'main1', tries: 1, exhausted: false });
    expect(table.state.logHistory.at(-1)).toBe("System: AI's Main 1 step ran into a program error. The table was put back to just before it.");
  });
  it('takes no further functional update until the fault is answered; a plain value replaces the table', () => {
    seat(base());
    table.set(boom);
    const held = table.state;
    table.set(prev => ({ ...prev, playerLife: 1 }));
    expect(table.state).toBe(held);
    table.set(base({ playerLife: 7 }));
    expect(table.state.playerLife).toBe(7);
  });
  it('run twice, as React may, is one failure and one state', () => {
    seat(base());
    const update = recovery.guard(boom), before = table.state;
    expect(update(before)).toBe(update(before));
    expect(update(before).engineFault.tries).toBe(1);
  });
  it('while an item resolves goes back to where it started, however far it got, and names the item', () => {
    seat(base({ stack: [item] }));
    const started = table.state;
    recovery.begin(started, item);
    table.settle({ pending: true });
    table.set(prev => ({ ...prev, stack: [], pendingCardPick: { who: 'player' } }));
    table.settle({ pending: true });
    table.set(boom);
    expect(table.state.stack).toEqual([item]);
    expect(table.state.pendingCardPick).toBeUndefined();
    expect(table.state.engineFault.item).toMatchObject({ id: item.instanceId, name: '"Murder"' });
    expect(started.engineFault).toBeUndefined();
  });
  it('the item is still blamed when the pass that led to it settles after it began', () => {
    seat(base({ stack: [item] }));
    recovery.begin(table.state, item);
    table.set(prev => ({ ...prev, passedInSuccession: 0 }));
    table.settle();
    table.set(boom);
    expect(table.state.engineFault.item?.id).toBe(item.instanceId);
  });
  it('a finished resolution is not blamed for the next failure', () => {
    seat(base({ stack: [item] }));
    recovery.begin(table.state, item);
    table.set(prev => ({ ...prev, stack: [] }));
    table.settle();
    table.set(boom);
    expect(table.state.engineFault.item).toBe(null);
  });
  it('while the player works the effect out by hand goes back to their last change, and blames no item', () => {
    seat(base({ stack: [item] }));
    recovery.begin(table.state, item);
    table.set(prev => ({ ...prev, stack: [], byHand: { id: item.instanceId, name: 'Murder', text: '' } }));
    table.settle({ pending: true });
    table.set(prev => ({ ...prev, aiLife: 35 }));
    table.settle({ pending: true });
    table.set(boom);
    expect(table.state).toMatchObject({ stack: [], aiLife: 35, byHand: { id: item.instanceId }, engineFault: { item: null } });
  });
  it('an item is still blamed while work on another one is open', () => {
    seat(base({ stack: [item], byHand: { id: 'another', name: 'Other', text: '' } }));
    recovery.begin(table.state, item);
    table.set(prev => ({ ...prev, stack: [], pendingCardPick: { who: 'player' } }));
    table.settle({ pending: true });
    table.set(boom);
    expect(table.state.engineFault.item?.id).toBe(item.instanceId);
  });
  it('counts a repeat of the same item, and starts again on a new turn', () => {
    seat(base({ stack: [item] }));
    for (const tries of [1, 2]) {
      recovery.begin(table.state, item);
      table.set(boom);
      expect(table.state.engineFault.tries).toBe(tries);
      table.settle();
      table.setRaw(prev => answerFault(prev, 'carry'));
      table.settle();
    }
    table.set(prev => ({ ...prev, turnNumber: prev.turnNumber + 1 }));
    table.settle();
    recovery.begin(table.state, item);
    table.set(boom);
    expect(table.state.engineFault.tries).toBe(1);
  });
  it('says when it happens often, and when it happens too often', () => {
    seat(base());
    const marks = [];
    for (let i = 0; i <= FAULTS_PER_TURN; i += 1) {
      table.set(boom);
      marks.push([table.state.engineFault.often, table.state.engineFault.exhausted]);
      table.settle();
      table.setRaw(prev => answerFault(prev, 'carry'));
      table.settle();
    }
    expect(marks[0]).toEqual([false, false]);
    expect(marks[4]).toEqual([true, false]);
    expect(marks.at(-1)).toEqual([true, true]);
  });
});

describe('a failure outside an update', () => {
  it('becomes the same fault, before the state it belongs to could count as good', async () => {
    seat(base());
    table.set(prev => ({ ...prev, playerLife: 1 }));
    expect(recovery.report(new TypeError('an effect'))).toBe(true);
    table.settle();
    expect(table.state).toMatchObject({ playerLife: 40, engineFault: { tries: 1 } });
    await recovery.watch(Promise.reject(new TypeError('late')));
    expect(table.state.engineFault.tries).toBe(1);
  });
  it('is the caller\'s own when there is no match on the table', () => {
    recovery.listen(() => {}, () => null);
    expect(recovery.report(new TypeError('setup'))).toBe(false);
  });
  it('and still so when the match before it was left with a fault open', () => {
    seat(base());
    table.set(boom);
    expect(recovery.report(new TypeError('the old match, again'))).toBe(true);
    recovery.listen(() => {}, () => null)();   // its table is gone
    expect(recovery.report(new TypeError('setting up the next'))).toBe(false);
    recovery.listen(() => {}, () => null);
    expect(recovery.report(new TypeError('setting up the next'))).toBe(false);
  });
  it('an AI player whose step failed stands down for that step, and only that one', () => {
    seat(fourSeatState());
    recovery.report(new TypeError('its action'));
    expect(recovery.standsDown(table.state, 'ai2')).toBe(true);
    expect(recovery.standsDown(table.state, 'ai3')).toBe(false);
    expect(recovery.standsDown({ ...table.state, currentPhase: 'main2' }, 'ai2')).toBe(false);
  });
  it('a failed response changes nothing on the table and says nothing of the card', () => {
    const state = base();
    const refused = recovery.refusal(state, new TypeError('Murder is broken'));
    expect(refused.state).toBe(state);
    expect(refused.toasts).toEqual([]);
    expect(JSON.stringify([refused.notes, refused.toasts])).not.toContain('Murder');
  });
});

describe('the words', () => {
  it('go to the debug capture once and in full, to the log and the diagnostics without a hidden name', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    setDebugCapture(true);
    seat(base({ aiHand: [murder('ai')] }));
    recovery.report(new TypeError('no such thing as Murder'));
    const fault = table.state.engineFault;
    recovery.log(fault);
    recovery.log(fault);
    const kept = snapshot().entries.filter(entry => entry.kind === 'engine-error');
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ where: 'step main1', seat: 'ai', tries: 1, message: 'no such thing as Murder' });
    expect(table.state.logHistory.join()).not.toContain('Murder');
    const copied = recovery.diagnostics(fault, table.state);
    expect(copied).toContain('no such thing as a hidden card');
    expect(copied).toContain("During AI's Main 1 step");
    expect(copied).not.toContain('Murder');
    setDebugCapture(false);
  });
});

describe('earlier points', () => {
  const at = (turnNumber, currentPhase, activePlayer = 'ai') => ({ id: turnNumber * 100 + currentPhase.length, state: base({ turnNumber, currentPhase, activePlayer }) });
  it('are the latest of this step, of the step before, then one a turn', () => {
    let list = [];
    for (const point of [at(1, 'main1'), at(1, 'end'), at(2, 'draw'), at(2, 'main1'), at(2, 'main1'), at(3, 'draw'), at(3, 'main1'), at(3, 'end')]) list = withPoint(list, point);
    expect(list.map(point => `${point.state.turnNumber}/${point.state.currentPhase}`)).toEqual(['3/end', '3/main1', '2/main1', '1/end']);
  });
  it('are quiet boards only: no stack, no question, no fault, no finished game', () => {
    seat(base());
    for (const over of [{ stack: [item] }, { pendingCardPick: { who: 'ai' } }, { gameOver: { winner: 'ai' } }]) { clock += 10_000; recovery.settle(base({ turnNumber: 9, ...over })); }
    table.set(boom); clock += 10_000; table.settle();
    expect(store.held.map(point => point.state.turnNumber)).toEqual([5]);
  });
  it('are not written more often than the disk needs', () => {
    seat(base());
    for (let i = 0; i < 5; i += 1) { clock += 100; recovery.settle(base({ turnNumber: 6 + i })); }
    expect(store.write).toHaveBeenCalledTimes(1);
    clock += 5000;
    recovery.settle(base({ turnNumber: 20 }));
    expect(store.write).toHaveBeenCalledTimes(2);
  });
  it('give a resumed match somewhere to step back to, with another match\'s left out', async () => {
    const other = { id: 2, state: { ...base(), playerLibrary: [bear('player', 'elsewhere')] } };
    store = memoryStore([other, { id: 1, state: base() }]);
    recovery = createMatchRecovery({ store, now: () => clock });
    const saved = base({ stack: [item], logHistory: ['start', 'cast'] });
    recovery.open(saved);
    await recovery.ready();
    seat(saved);
    recovery.begin(table.state, item);
    table.set(boom);
    const back = recovery.stepBack(table.state, []);
    expect(back.target.stack).toEqual([]);
    expect(back.target.logHistory).toEqual(['start', 'System: The table went back to an earlier point.']);
    expect(sameMatch(other.state, saved)).toBe(false);
  });
  it('stay on disk when the resumed board settles before they have been read', async () => {
    // Written by a clock that ran ahead: the newest is still the highest.
    store = slowStore([4, 3, 2, 1].map(turnNumber => ({ id: 5_000_000 + turnNumber, state: base({ turnNumber }) })));
    recovery = createMatchRecovery({ store, now: () => clock });
    const saved = base({ turnNumber: 5 });
    const turns = async () => (await store.load()).sort((a, b) => b.id - a.id).map(point => point.state.turnNumber);
    recovery.open(saved);
    seat(saved);
    expect(await turns()).toEqual([4, 3, 2, 1]);
    await recovery.ready();
    expect(await turns()).toEqual([5, 4, 3, 2]);
    clock += 10_000;
    table.setRaw(base({ turnNumber: 6 }));
    table.settle();
    expect(await turns()).toEqual([6, 5, 4, 3]);
    // The table steps back over the same points without the disk.
    table.setRaw(prev => ({ ...prev, engineFault: { logAt: 9 } }));
    expect(recovery.stepBack(table.state, []).target.turnNumber).toBe(6);
  });
  it('of a match that was left before they were read do not turn up in the next', async () => {
    store = slowStore([{ id: 1, state: base() }]);
    recovery = createMatchRecovery({ store, now: () => clock });
    recovery.open(base());
    recovery.close();
    await store.load();
    expect(recovery.stepBack({ ...base(), engineFault: { logAt: 9 } }, [])).toBe(null);
  });
  it('step back prefers the undo history, and leaves what is behind it', () => {
    seat(base({ stack: [item], logHistory: ['start', 'cast'] }));
    recovery.begin(table.state, item);
    table.set(boom);
    const undo = [base({ playerLife: 39 }), base({ playerLife: 38 }), base({ stack: [item], logHistory: ['start', 'cast'] })];
    const back = recovery.stepBack(table.state, undo);
    expect([back.target.playerLife, back.remaining.length]).toEqual([38, 1]);
  });
  it('step back goes further each time when the point it went to fails as well', async () => {
    const played = Array.from({ length: 5 }, (_, i) => `turn ${i + 1}`);
    const onTurn = (turnNumber) => base({ turnNumber, logHistory: played.slice(0, turnNumber) });
    store = memoryStore([4, 3, 2].map(turnNumber => ({ id: turnNumber, state: onTurn(turnNumber) })));
    recovery = createMatchRecovery({ store, now: () => clock });
    recovery.open(onTurn(5));
    await recovery.ready();
    let state = onTurn(5);
    const turns = [];
    for (let i = 0; i < 6; i += 1) {
      const back = recovery.stepBack({ ...state, logHistory: [...state.logHistory, 'System: an error.'], engineFault: { logAt: state.logHistory.length } }, []);
      if (!back) break;
      turns.push(back.target.turnNumber);
      state = back.target;
    }
    expect(turns).toEqual([4, 3, 2]);
  });
  it('a new match clears the old one\'s, and so does the end of a match', async () => {
    store = memoryStore([{ id: 1, state: base() }]);
    recovery = createMatchRecovery({ store, now: () => clock });
    recovery.open(null);
    await recovery.ready();
    expect(store.held).toEqual([]);
    seat(base());
    expect(store.held).toHaveLength(1);
    recovery.close();
    expect(store.held).toEqual([]);
    expect(recovery.stepBack({ ...base(), engineFault: { logAt: 9 } }, [])).toBe(null);
  });
});

describe('a table that could not be drawn', () => {
  it('goes back to where the item started, blames it, and keeps its undo history', () => {
    const undo = [base()];
    seat(base({ stack: [item] }));
    recovery.begin(table.state, item);
    table.settle({ pending: true, undo });
    const error = new TypeError('render');
    const point = recovery.crash(error);
    expect(point.engineFault.item.id).toBe(item.instanceId);
    expect(recovery.crash(error)).toBe(point);
    recovery.open(point);
    expect(recovery.historyFor(point)).toBe(undo);
    expect(recovery.historyFor(base())).toEqual([]);
  });
  it('a point that crashes too is never given twice, and there is an end to it', () => {
    seat(base({ turnNumber: 4 }));
    table.setRaw(base({ turnNumber: 5 })); table.settle();
    table.setRaw(base({ turnNumber: 6 })); table.settle();
    const given = [];
    for (let i = 0; i < 10; i += 1) {
      const point = recovery.crash(new TypeError(`render ${i}`));
      if (!point) break;
      given.push(point.turnNumber);
      recovery.open(point);
    }
    expect(given).toEqual([6, 5, 4]);
  });
  it('a resumed save that crashes at once has the points on disk', async () => {
    store = memoryStore([{ id: 1, state: base() }]);
    recovery = createMatchRecovery({ store, now: () => clock });
    recovery.open(base({ logHistory: ['start', 'more'] }));
    const error = new TypeError('render');
    expect(recovery.crash(error)).toBe(null);
    await recovery.ready();
    expect(recovery.crash(error)?.logHistory[0]).toBe('start');
  });
});

describe('a state that failed on the table', () => {
  it('is known, so the autosave leaves it out, and the next one is not', () => {
    seat(base());
    const failing = { ...table.state, playerLife: 7 };
    table.setRaw(failing);
    expect(recovery.failedOn(failing)).toBe(false);
    recovery.report(new TypeError('an effect'));
    expect(recovery.failedOn(failing)).toBe(true);
    expect(recovery.failedOn({ ...failing })).toBe(false);
    expect(recovery.failedOn(null)).toBe(false);
  });
});
