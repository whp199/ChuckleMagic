// The earlier points of a match are written to the browser's database as they
// are, which copies them (structured clone) and refuses one that holds a
// function. So nothing at the table may put one on a card, and a point that was
// refused is told to the console and counts for nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, settle, table } from '../../engine/__tests__/r3-freeze-table.fixture';
import { bear, twoSeatState } from '../../engine/__tests__/deckd.fixture';
import { viewFor } from '../../engine/mirror';
import aimed from '../../engine/__tests__/fixtures/aim-cards.json';
import effects from '../../engine/__tests__/fixtures/effect-cards.json';
import precons from '../../engine/__tests__/fixtures/included-precons.json';
import { generateDummyActions } from '../dummyAi';
import { createMatchRecovery } from '../matchRecovery';
import { createCheckpointStore } from '../recoveryCheckpoints';

/** As much of IndexedDB as the store uses. Like the real one it copies what it is given at once, and throws at what it cannot copy. */
const database = () => {
  const rows = new Map(), answer = work => { const request = {}; queueMicrotask(() => { request.result = work(); request.onsuccess?.(); }); return request; };
  const db = { transaction: () => {
    const transaction = { objectStore: () => ({
      put: value => { const copy = structuredClone(value); return answer(() => { rows.set(copy.id, copy); }); }, getAll: () => answer(() => [...rows.values()]),
      getAllKeys: () => answer(() => [...rows.keys()]), delete: id => answer(() => rows.delete(id)), clear: () => answer(() => rows.clear())
    }) };
    setTimeout(() => transaction.oncomplete?.(), 0);
    return transaction;
  } };
  return { rows, open: () => answer(() => db) };
};

let said;
beforeEach(() => { said = vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

const LANDS = ['Island', 'Forest', 'Mountain', 'Swamp', 'Plains'].flatMap(name => [name, name, name]);
let seq = 0;
const object = (raw, owner) => ({ keywords: [], colors: [], ...raw, instanceId: `${owner}_p${++seq}`, owner, tapped: false, counters: {}, summoningSickness: false, enteredAt: seq });
const board = spell => table({ ai: { bf: [...LANDS, 'Grizzly Bears'], hand: [spell], gy: ['Polyraptor'], lib: ['Forest', 'Shock', 'Forest', 'Shock'] },
  ai2: { bf: ['Marauding Raptor', 'Oblivion Ring'], gy: ['Shock'], lib: ['Forest'] } });
const all = Object.values({ ...Object.fromEntries([...precons.cards, ...Object.values(aimed), ...Object.values(effects)].map(c => [c.name, c])) }).filter(c => /\b(?:Instant|Sorcery)\b/.test(c.typeLine || ''));

describe('a table on which spells were played', () => {
  it('can be copied whole, whichever spell it was', () => {
    let played = 0;
    const refused = [];
    for (const raw of all) {
      const spell = object(raw, 'ai'), s = board(spell);
      const play = generateDummyActions(viewFor(s, 'ai')).actions.find(a => a.cardId === spell.instanceId) || { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId: s.ai2Battlefield[0].instanceId };
      const cast = act(s, 'ai', play);
      if (!cast) continue;
      played += 1;
      for (const state of [cast, settle(cast)]) try { structuredClone(state); } catch (error) { refused.push(`${raw.name}: ${error.message.slice(0, 80)}`); }
    }
    expect(refused).toEqual([]);
    expect(played).toBeGreaterThan(100);
  }, 30000);
  it('is written as a point after Terminate has destroyed a creature', async () => {
    const idb = database(), store = createCheckpointStore(() => idb), spell = object(precons.cards.find(c => c.name === 'Terminate'), 'ai'), s = board(spell);
    const after = settle(act(s, 'ai', { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId: s.ai2Battlefield[0].instanceId }));
    expect(after.ai2Graveyard.map(c => c.name)).toContain('Marauding Raptor');
    expect(await store.write({ id: 1, state: after }, [])).toBe(true);
    expect((await store.load())[0].state.aiGraveyard.map(c => c.name)).toEqual(['Polyraptor', 'Terminate']);
    expect(said).not.toHaveBeenCalled();
  });
});

describe('a point the database refuses', () => {
  it('is answered with false, told once to the console, and takes no other point with it', async () => {
    const idb = database(), store = createCheckpointStore(() => idb), bad = { cards: [{ note: () => true }] };
    expect(await store.write({ id: 1, state: { turn: 1 } }, [])).toBe(true);
    expect(await store.write({ id: 2, state: bad }, [])).toBe(false);
    expect(await store.write({ id: 3, state: bad }, [])).toBe(false);
    expect(said).toHaveBeenCalledTimes(1);
    expect([...idb.rows.keys()]).toEqual([1]);
    expect(await store.write({ id: 4, state: { turn: 4 } }, [1])).toBe(true);
    expect(await store.write({ id: 5, state: bad }, [])).toBe(false);
    expect(said).toHaveBeenCalledTimes(2);
  });
  it('nothing is said where there is no database at all', async () => {
    expect(await createCheckpointStore(() => undefined).write({ id: 1, state: {} })).toBe(false);
    expect(said).not.toHaveBeenCalled();
  });
  it('is not counted: the points before it stay on disk until one is really written', async () => {
    let clock = 1_000_000;
    const idb = database(), store = createCheckpointStore(() => idb), recovery = createMatchRecovery({ store, now: () => clock });
    const quiet = (turnNumber, over = {}) => twoSeatState({ playerLibrary: [bear('player', 'lib')], turnNumber, ...over });
    const turns = async () => (await store.load()).map(point => point.state.turnNumber);
    recovery.open(null);
    for (const [turn, over] of [[1], [2], [3], [4], [5, { note: () => true }], [6, { note: () => true }], [7]]) {
      clock += 10_000;
      recovery.settle(quiet(turn, over));
      await turns();
      if (turn === 6) expect(await turns()).toEqual([4, 3, 2, 1]);
    }
    expect(await turns()).toEqual([7, 4, 3, 2]);
  });
});
