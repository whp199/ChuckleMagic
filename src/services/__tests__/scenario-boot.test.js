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

    // The loaded state is the seatless two-seat game: no turnOrder, no seats.
    expect(state.turnOrder).toBeUndefined();
    expect(state.seats).toBeUndefined();
    expect(seatsOf(state)).toEqual(['player', 'ai']);
    expect(liveSeats(state)).toEqual(['player', 'ai']);
    expect(allOf(state, 'Battlefield')).toEqual([...state.playerBattlefield, ...state.aiBattlefield]);
    expect(['player', 'ai']).toContain(state.activePlayer);

    // The capture has the two sections and, at N=2, no seats key.
    const captured = toScenario(state, { name: spec.name });
    expect(captured).toHaveProperty('player');
    expect(captured).toHaveProperty('ai');
    expect(captured).not.toHaveProperty('seats');
    expect(captured).not.toHaveProperty('turnOrder');

    // Reloading the capture puts the same cards on the same battlefields, in order.
    const { state: again } = await loadScenario(captured);
    expect(names(again.playerBattlefield)).toEqual(names(state.playerBattlefield));
    expect(names(again.aiBattlefield)).toEqual(names(state.aiBattlefield));
    expect(names(again.playerHand)).toEqual(names(state.playerHand));
    expect(names(again.aiHand)).toEqual(names(state.aiHand));
    expect(names(again.playerGraveyard)).toEqual(names(state.playerGraveyard));
    expect(names(again.aiGraveyard)).toEqual(names(state.aiGraveyard));
    expect(again.playerCommandZone?.commander?.name).toBe(state.playerCommandZone?.commander?.name);
    expect(again.aiCommandZone?.commander?.name).toBe(state.aiCommandZone?.commander?.name);
    expect(again.activePlayer).toBe(state.activePlayer);
    expect(again.currentPhase).toBe(state.currentPhase);
  });
});
