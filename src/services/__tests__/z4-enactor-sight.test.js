// 0.7.12 Z4 — what the LLM rungs can SEE about counters and stats.
//
// Reported live: Brass's Tunnel-Grinder needs three bore counters to transform.
// It got one on each of three separate end steps and the log said "1 total"
// every time. The counter was never lost — ADD_COUNTER accumulates correctly on
// the object map — the enactor could not see it and re-derived 0 + 1 on every
// resolution. From the debug log's own thoughtProcess:
//
//   "Brass's Tunnel-Grinder currently has 0 bore counters, so with 1 bore
//    counter added, it now has 1 bore counter."
//
// One line, duplicated at all three prompt builders:
//
//   if (c.counters && c.counters > 0) desc += ` (${c.counters} +1/+1 counters)`;
//
// `counters` became an object map when normalizeCounters landed; `{bore:2} > 0`
// is NaN > 0. Dead for every named counter since, and surviving only on the
// legacy numeric shape that nothing writes any more. 0.7.7 P1 fixed the WRITE
// side for named counters after Palantír of Orthanc was reported; the READ side
// was never touched, which is why Palantír also repeated "now 1" twice in the
// same game.
//
// Second half, same lines: the builders printed PRINTED power and toughness
// while the engine and the UI both read getStats. The AI was choosing blocks
// against a Walking Ballista's 0/0.

import { describe, it, expect } from 'vitest';
import { compileGameStatePrompt, compileJudgePrompt, compileEnactResolutionPrompt } from '../gemini';

const perm = (over = {}) => ({
  instanceId: 'z4_card', name: 'Brass\'s Tunnel-Grinder', typeLine: 'Legendary Artifact',
  manaCost: '{2}{R}', rulesText: 'At the beginning of your end step...',
  power: null, toughness: null, tapped: false, ...over
});

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'end', activePlayer: 'player',
  turnNumber: 5, hasPlayedLandThisTurn: false,
  ...over
});

const stackItem = (card) => ({ card, controller: 'player', targetCardId: null });

const allThree = (gameState) => [
  compileGameStatePrompt(gameState, {}),
  compileJudgePrompt(gameState, ['a thing happened']),
  compileEnactResolutionPrompt(gameState, stackItem(perm()), 'player')
];

describe('Z4 — named counters are visible to every rung', () => {
  it('prints a bore counter on the battlefield line', () => {
    const grinder = perm({ counters: { bore: 2 } });
    for (const prompt of allThree(state({ playerBattlefield: [grinder] }))) {
      expect(prompt).toMatch(/2 bore/);
    }
  });

  it('prints several counter types at once', () => {
    const ballista = perm({
      name: 'Walking Ballista', typeLine: 'Artifact Creature — Construct',
      power: '0', toughness: '0', counters: { '+1/+1': 4, stun: 1 }
    });
    const prompt = compileGameStatePrompt(state({ aiBattlefield: [ballista] }), {});
    expect(prompt).toMatch(/4 \+1\/\+1/);
    expect(prompt).toMatch(/1 stun/);
  });

  it('still reads the legacy numeric shape', () => {
    const old = perm({
      typeLine: 'Creature — Bear', power: '2', toughness: '2', counters: 3
    });
    expect(compileGameStatePrompt(state({ playerBattlefield: [old] }), {}))
      .toMatch(/3 \+1\/\+1/);
  });

  it('says nothing at all about a permanent with no counters', () => {
    const prompt = compileGameStatePrompt(state({ playerBattlefield: [perm()] }), {});
    expect(prompt).not.toMatch(/Counters:/);
  });
});

describe('Z4 — the stat line stops contradicting the counters beside it', () => {
  it('shows a Walking Ballista\'s real size, not its printed 0/0', () => {
    const ballista = perm({
      name: 'Walking Ballista', typeLine: 'Artifact Creature — Construct',
      power: '0', toughness: '0', counters: { '+1/+1': 4 }
    });
    const prompt = compileGameStatePrompt(state({ aiBattlefield: [ballista] }), {});
    expect(prompt).toMatch(/P\/T: 0\/0 \(currently 4\/4\)/);
  });

  it('folds an until-end-of-turn buff in', () => {
    const bear = perm({
      name: 'Bear', typeLine: 'Creature — Bear',
      power: '2', toughness: '2', tempPower: 2, tempToughness: 2
    });
    expect(compileGameStatePrompt(state({ playerBattlefield: [bear] }), {}))
      .toMatch(/P\/T: 2\/2 \(currently 4\/4\)/);
  });

  it('leaves an unmodified creature\'s line exactly as it was', () => {
    const bear = perm({ name: 'Bear', typeLine: 'Creature — Bear', power: '2', toughness: '2' });
    const prompt = compileGameStatePrompt(state({ playerBattlefield: [bear] }), {});
    expect(prompt).toMatch(/P\/T: 2\/2/);
    // "currently" appears in the prompt's own boilerplate, so anchor on the line.
    expect(prompt).not.toMatch(/P\/T: 2\/2 \(currently/);
  });

  it('does not invent a number for a * power', () => {
    // A `*` has no honest value without a statics record; printed wins.
    const psychosis = perm({
      name: 'Psychosis Crawler', typeLine: 'Artifact Creature — Phyrexian Construct',
      power: '*', toughness: '*'
    });
    const prompt = compileGameStatePrompt(state({ aiBattlefield: [psychosis] }), {});
    expect(prompt).toMatch(/P\/T: \*\/\*/);
  });

  it('omits the stat line entirely for a permanent with no P/T', () => {
    const prompt = compileGameStatePrompt(state({ playerBattlefield: [perm()] }), {});
    expect(prompt).not.toMatch(/P\/T:/);
  });
});
