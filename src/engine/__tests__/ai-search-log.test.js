// 6A (the four-seat series, wave 6) — a pre-existing defect the wave-6 pod
// probe found in a game log: an AI-resolved search that puts its pick ONTO
// THE BATTLEFIELD (Farseek, Rampant Growth, Cultivate, the AI's fetch)
// appended a second copy of the ENTIRE game log — the rung copied
// `logHistory` into `logs`, then handed `enterBattlefield` a state still
// carrying that whole history and pushed the funnel's result wholesale. For
// a chair an AI plays the copy came back RELABELLED through `chairUpdate`
// (`AI keeps its starting hand` under `PLAYER keeps…`), which is how it was
// noticed: 400 lines of "Turn 1" in the middle of turn 5. The tutor-to-hand
// path never doubled (no funnel call), which is why the wave-1 tests that
// pin the search rung did not see it.
//
// Every assertion is on APPLIED STATE; the two-seat case is the regression,
// the pod case the one the probe hit (a third seat's search, and the chair's).

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'];
const pool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const HISTORY = ['Game Started!', 'PLAYER keeps its starting hand after 0 mulligans (Lands: 3).', 'AI keeps its starting hand after 0 mulligans (Lands: 4).', 'AI entering MAIN1 Phase.'];

const twoSeatState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [], playerManaPool: pool(), aiManaPool: pool(),
  playerLife: 40, aiLife: 40, stack: [], logHistory: [...HISTORY], currentPhase: 'main1', activePlayer: 'ai', turnNumber: 3,
  ...over
});

const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'ai', personaId: 'nissa' },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [...HISTORY], currentPhase: 'main1', activePlayer: 'ai2', turnNumber: 3
  };
  for (const seat of SEATS) {
    for (const zone of ZONES) s[`${seat}${zone}`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = pool();
  }
  return { ...s, ...over };
};

// Farseek, as printed — the card the probe's chair cast. It takes the
// COMPILED search rung (`searchLibraryForAi`, the one that funnels its pick
// through `enterBattlefield`); Rampant Growth is a registry effect and never
// reached the defect.
const FARSEEK = 'Search your library for a basic Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.';
const farseek = (owner) => ({
  instanceId: `${owner}_farseek`, owner, name: 'Farseek', typeLine: 'Sorcery', rulesText: FARSEEK, counters: 0, tapped: false, cmc: 2
});
const swamp = (owner, i = 0) => ({
  instanceId: `${owner}_swamp${i}`, owner, name: 'Swamp', typeLine: 'Basic Land — Swamp', rulesText: '({T}: Add {B}.)', counters: 0, tapped: false, cmc: 0
});
const spellItem = (c, controller) => ({ instanceId: `${c.instanceId}_item`, card: c, controller, targetCardId: null, countered: false });

const dupes = (log) => log.filter((line, i) => log.indexOf(line) !== i);

describe('6A — an AI search to the battlefield appends the entry once; the game log is never doubled', () => {
  it('two seats: the AI\'s Farseek keeps the history it found and adds only its own lines', () => {
    const state = twoSeatState({ aiLibrary: [swamp('ai'), swamp('ai', 1)] });
    const res = resolveScriptedItem(state, spellItem(farseek('ai'), 'ai'), { tokensData: {}, skipTargeting: true });
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    const log = res.state.logHistory;
    expect(log.slice(0, HISTORY.length)).toEqual(HISTORY);
    expect(dupes(log)).toEqual([]);                                     // the whole history used to follow itself here
    expect(log.filter(l => l === 'Game Started!').length).toBe(1);
    expect(log, log.join('\n')).toContain('AI searches their library and puts "Swamp" onto the battlefield tapped.');
    expect(log[log.length - 1]).toMatch(/^"Farseek" resolves/);
    // …and the search itself is what it always was
    expect(res.state.aiBattlefield.map(c => [c.name, c.tapped])).toEqual([['Swamp', true]]);
    expect(res.state.aiLibrary.length).toBe(1);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Farseek']);
  });

  it('a pod: a third seat\'s search, and the chair\'s (the case the probe hit), both add their lines once', () => {
    for (const seat of ['ai2', 'player']) {
      const state = fourSeatState({ [`${seat}Library`]: [swamp(seat)] });
      const res = resolveScriptedItem(state, spellItem(farseek(seat), seat), { tokensData: {}, skipTargeting: true });
      expect(res.handled, seat).toBe(true);
      const log = res.state.logHistory;
      expect(log.slice(0, HISTORY.length), seat).toEqual(HISTORY);
      expect(dupes(log), seat).toEqual([]);
      expect(log.length, seat).toBeLessThan(HISTORY.length + 8);
      expect(log, seat).toContain(`${seat.toUpperCase()} searches their library and puts "Swamp" onto the battlefield tapped.`);
      expect(res.state[`${seat}Battlefield`].map(c => c.name), seat).toEqual(['Swamp']);
    }
  });

  it('a search to hand never doubled and still does not (the regression beside the fix)', () => {
    const tutor = { instanceId: 'ai_tutor', owner: 'ai', name: 'Demonic Tutor', typeLine: 'Sorcery', rulesText: 'Search your library for a card, put that card into your hand, then shuffle.', counters: 0, tapped: false, cmc: 2 };
    const state = twoSeatState({ aiLibrary: [swamp('ai')] });
    const res = resolveScriptedItem(state, spellItem(tutor, 'ai'), { tokensData: {}, skipTargeting: true });
    expect(res.handled).toBe(true);
    expect(dupes(res.state.logHistory)).toEqual([]);
    expect(res.state.logHistory.slice(0, HISTORY.length)).toEqual(HISTORY);
  });
});
