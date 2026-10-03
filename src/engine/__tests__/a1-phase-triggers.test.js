// 0.4.4 A1 — which steps owe a trigger-bus event on the way out.
//
// From a reported game with a debug log: "my Cemetery Tampering did not do my
// upkeep trigger". The card parses correctly and correctly wants to go on the
// stack; it was never asked. There were TWO paths out of the upkeep step and
// only one of them fired anything:
//
//   passive-phase automation (Tabletop.jsx)  — an 800ms timer — fired them
//   the priority loop's ADVANCE_STEP         — called progressPhase directly
//
// The log shows the loop winning at ~525ms, so whether the trigger existed
// came down to which timer landed first. Live since 0.4.0 introduced the loop.
//
// The `end` step was worse than a race: its triggers were only ever fired on
// the branch that handles the AI's turn, so a PLAYER's own end-step trigger
// never fired at all.
//
// The fix is one funnel, and this is the rule it funnels on. It lives here
// rather than as two string comparisons in the component because getting the
// list wrong is invisible — a step that owes an event and is not asked simply
// produces a game where those triggers do not happen.

import { describe, it, expect } from 'vitest';
import { phaseTriggerEventFor, STEPS } from '../phases';
import { emitEvent } from '../events';

describe('phaseTriggerEventFor', () => {
  it('names the two steps that owe an event', () => {
    expect(phaseTriggerEventFor('upkeep')).toBe('upkeep');
    expect(phaseTriggerEventFor('end')).toBe('endStep');
  });

  it('is null for every other step, including the middle combat steps', () => {
    // 0.8.0 S7 added the draw step (Mana Vault's "at the beginning of your
    // draw step"); the combat steps still owe nothing.
    // 0.8.3 S15 added the beginning of combat (Helm of the Host).
    // EDHREC cluster 131 added the end of combat (the Ring's blocker sacrifice).
    // EDHREC cluster 290 added the postcombat main phase (Frontier Siege).
    const owed = STEPS.filter(s => phaseTriggerEventFor(s));
    expect(owed.sort()).toEqual(['beginCombat', 'draw', 'end', 'endCombat', 'main1', 'main2', 'upkeep']);
  });

  it('accepts the legacy combat step name without throwing', () => {
    expect(phaseTriggerEventFor('combat')).toBeNull();
  });

  it('is null for junk rather than guessing', () => {
    expect(phaseTriggerEventFor(undefined)).toBeNull();
    expect(phaseTriggerEventFor('nonsense')).toBeNull();
  });
});

// The parser half of the same report: the card was always readable, so the
// bug could never have been in here — worth pinning so a future change cannot
// quietly make the report true again for a different reason.
describe('the reported card was never the problem', () => {
  const tampering = {
    instanceId: 'p1', owner: 'player', name: 'Cemetery Tampering',
    typeLine: 'Enchantment', manaCost: '{2}{B}', counters: {},
    rulesText: 'Hideaway 5 (When this enchantment enters, look at the top five cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nAt the beginning of your upkeep, you may mill three cards. Then if there are twenty or more cards in your graveyard, you may play the exiled card without paying its mana cost.'
  };

  const state = () => ({
    playerBattlefield: [tampering], aiBattlefield: [],
    playerGraveyard: [], aiGraveyard: [],
    playerHand: [], aiHand: [],
    playerExile: [], aiExile: [],
    playerLibrary: Array.from({ length: 20 }, (_, i) => ({ instanceId: `L${i}`, name: `Card${i}`, owner: 'player' })),
    aiLibrary: [], playerLife: 40, aiLife: 40,
    stack: [], logHistory: [], activePlayer: 'player'
  });

  it('pushes the upkeep trigger onto the stack when the event is emitted', () => {
    const res = emitEvent(state(), { type: 'upkeep', controller: 'player' }, {});
    expect(res.stacked).toContain('Cemetery Tampering');
    expect(res.state.stack).toHaveLength(1);
  });

  it('does NOT resolve it inline — both halves are the player\'s to answer', () => {
    // The REASON changed in 0.7.7 H1/H2 and the assertion did not, which is
    // the useful thing about it. It used to hold because "Then if there are
    // twenty or more cards in your graveyard, you may play the exiled card…"
    // was beyond the compiler, and milling three while silently dropping the
    // rest would have been the Ruinous Ultimatum failure. Both halves now
    // parse — but the whole ability is a "you may", so it is DECISION-served:
    // it still goes to the stack whole and the may-gate rung asks. An inline
    // resolution here would mean the funnel had started taking mays for the
    // player, which is the 0.7.3 S7 violation.
    const res = emitEvent(state(), { type: 'upkeep', controller: 'player' }, {});
    expect(res.fired).toEqual([]);
    expect(res.state.playerGraveyard).toHaveLength(0);
  });
});
