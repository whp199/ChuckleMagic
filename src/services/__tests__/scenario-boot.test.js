// The scenario-boot tripwire (four-seat series, step 0A; §0.2 graft 11).
//
// Every `scenarios/*.json` is a two-section spec — `player` and `ai` — and
// every one of them must keep loading through `loadScenario` unchanged while
// the engine learns to seat four: a two-seat state IS a four-seat state with
// two seats, and nothing stored moves. This test loads the whole corpus,
// asserts the loaded state is the seatless two-seat game the vocabulary
// defaults to, captures it back with `toScenario` (no `seats` key until a
// state has more than two seats — step 1C), and reloads the capture to the
// same board.
//
// Cards resolve to PLACEHOLDERS here (the Scryfall path is mocked exactly as
// y2-scenario.test.js mocks it): the question is whether every spec boots,
// not what the cards do.

import { describe, it, expect, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

vi.mock('../scryfall', () => ({
  fetchCardDetails: vi.fn(async (name) => ({
    name, typeLine: 'Unknown', rulesText: 'Card details could not be retrieved.', cmc: 0
  })),
  fetchTokenDetails: vi.fn(async () => null)
}));

const { loadScenario, toScenario } = await import('../scenario');
const { seatsOf, liveSeats, allOf } = await import('../../engine/seats');

const DIR = fileURLToPath(new URL('../../../scenarios/', import.meta.url));
const FILES = readdirSync(DIR).filter(f => f.endsWith('.json')).sort();
const names = (cards) => (cards || []).map(c => c.name);

describe('0A — every scenario boots and round-trips as a two-seat game', () => {
  it('finds the corpus (59 specs at the wave-0 base; 1C adds the pod fixtures)', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(59);
  });

  it.each(FILES)('%s', async (file) => {
    const spec = JSON.parse(readFileSync(path.join(DIR, file), 'utf8'));
    const { state } = await loadScenario(spec);

    // Step 1C — a POD spec (one with a `seats` list) is the one shape this
    // corpus holds that is not the two-seat game: it loads with its seating
    // in state and captures with `seats` and `turnOrder`. The two-section
    // assertions below are exactly what every other spec still meets.
    const pod = Array.isArray(spec.seats);
    const expectedSeats = pod
      ? ['player', 'ai', ...spec.seats.map(s => s.id).filter(id => id !== 'player' && id !== 'ai')]
      : ['player', 'ai'];
    const seated = seatsOf(state);

    if (pod) {
      expect(state.turnOrder).toBeDefined();
      expect(state.seats).toBeDefined();
      expect([...seated].sort()).toEqual([...expectedSeats].sort());
    } else {
      // The loaded state is the seatless two-seat game: no turnOrder, no seats.
      expect(state.turnOrder).toBeUndefined();
      expect(state.seats).toBeUndefined();
      expect(seated).toEqual(['player', 'ai']);
      expect(liveSeats(state)).toEqual(['player', 'ai']);
    }
    expect(allOf(state, 'Battlefield')).toEqual(seated.flatMap(s => state[`${s}Battlefield`]));
    expect(seated).toContain(state.activePlayer);

    // The capture has one section per seat and, at N=2, no seats key.
    const captured = toScenario(state, { name: spec.name });
    seated.forEach(s => expect(captured).toHaveProperty(s));
    if (pod) {
      expect(captured.turnOrder).toEqual(seated);
      expect(captured.seats.map(s => s.id)).toEqual(seated);
    } else {
      expect(captured).not.toHaveProperty('seats');
      expect(captured).not.toHaveProperty('turnOrder');
    }

    // Reloading the capture puts the same cards on the same battlefields, in
    // order, for every seat — and, in a pod, the same seating.
    const { state: again } = await loadScenario(captured);
    expect(seatsOf(again)).toEqual(seated);
    seated.forEach(s => {
      expect(names(again[`${s}Battlefield`])).toEqual(names(state[`${s}Battlefield`]));
      expect(names(again[`${s}Hand`])).toEqual(names(state[`${s}Hand`]));
      expect(names(again[`${s}Graveyard`])).toEqual(names(state[`${s}Graveyard`]));
      expect(again[`${s}CommandZone`]?.commander?.name).toBe(state[`${s}CommandZone`]?.commander?.name);
      expect(again[`${s}Life`]).toBe(state[`${s}Life`]);
      // A stamped defender survives the round trip (`attacking: '<seat>'`).
      expect(again[`${s}Battlefield`].map(c => c.attackingPlayer ?? null))
        .toEqual(state[`${s}Battlefield`].map(c => c.attackingPlayer ?? null));
    });
    if (pod) expect(again.seats).toEqual(state.seats);
    expect(again.activePlayer).toBe(state.activePlayer);
    expect(again.currentPhase).toBe(state.currentPhase);
  });
});
