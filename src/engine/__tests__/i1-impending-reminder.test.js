// 0.7.7 I1/I2 — Impending, and the two gates that read reminder text raw.
//
// The user cast Overlord of the Balemurk for its full printed price and it
// arrived "as a creature with 5 time counters". Nothing in the engine knows
// the word impending; grep says so. What put the counters there was
// `seedEnterCounters`, which reads the RAW oracle string and matched the
// IMPENDING REMINDER — "If you cast this spell for its impending cost, it
// enters with five time counters". Then `EVENT_CATALOG.endStep`, scanning the
// same raw string, matched the same reminder's "At the beginning of your end
// step, remove a time counter from it" and put a real REMOVE_COUNTER on the
// stack three times across one logged game.
//
// Both gates read reminders ON PURPOSE — Vanishing and Fading state their
// counter counts nowhere else — so the fix is not "strip reminders". It is
// architecture rule 9 applied to a condition neither gate can evaluate: how
// the spell was cast. Refuse the clause; keep the unconditional ones.
//
// These tests pin BOTH directions. Deleting the guard breaks the Overlord
// cases; over-correcting to stripReminder() breaks the Vanishing cases.

import { describe, it, expect } from 'vitest';
import { seedEnterCounters, enterBattlefield } from '../mutations';
import { emitEvent } from '../events';

// Byte-for-byte from .scryfall-cache. The first cut of this fixture was TYPED
// rather than taken — it dropped "you may" from the return, and gave the card
// the wrong type line and toughness. The 0.7.7 review caught it. A fixture
// written from memory reproduces the assumption, not the card (PROJECT_STATE
// §6), and this file and o1-overlord-recursion.test.js disagreed about one
// card as a result.
const OVERLORD_ORACLE = 'Impending 5—{1}{B} (If you cast this spell for its impending cost, it enters with five time counters and isn\'t a creature until the last is removed. At the beginning of your end step, remove a time counter from it.)\nWhenever this permanent enters or attacks, mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.';

const VANISHING_ORACLE = 'Flying\nVanishing 3 (This permanent enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)';

const overlord = (extra = {}) => ({
  instanceId: 'p_ov', owner: 'player', name: 'Overlord of the Balemurk',
  typeLine: 'Enchantment Creature — Avatar Horror', manaCost: '{3}{B}{B}', power: 5, toughness: 5,
  rulesText: OVERLORD_ORACLE, counters: {}, ...extra
});

describe('I1 — seedEnterCounters refuses a CONDITIONAL entry clause', () => {
  it('gives a normally-cast Overlord no time counters', () => {
    expect(seedEnterCounters(overlord()).counters).toEqual({});
  });

  it('still seeds Vanishing, whose count lives only in reminder text', () => {
    const vanisher = { name: 'Aven Riftwatcher', rulesText: VANISHING_ORACLE, counters: {} };
    expect(seedEnterCounters(vanisher).counters).toEqual({ time: 3 });
  });

  it('holds through a real entry, not just the helper', () => {
    const state = {
      playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
      playerHand: [], aiHand: [], playerExile: [], aiExile: [],
      playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
      stack: [], logHistory: [], activePlayer: 'player'
    };
    const after = enterBattlefield(state, overlord(), 'player', {});
    expect(after.playerBattlefield[0].counters).toEqual({});
  });
});

describe('I2 — the end-step scan does not fire off that same reminder', () => {
  const withField = (cards) => ({
    playerBattlefield: cards, aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
    playerHand: [], aiHand: [], playerExile: [], aiExile: [],
    playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
    stack: [], logHistory: [], activePlayer: 'player'
  });

  it('stays silent for an Overlord that never paid an impending cost', () => {
    const res = emitEvent(withField([overlord()]), { type: 'endStep', controller: 'player' }, {});
    expect(res.stacked).toEqual([]);
    expect(res.state.stack).toHaveLength(0);
  });

  it('counts the permanent down as a tier-1 step once it carries the counter — no stacked trigger (impending, deck D)', () => {
    // Impending came through the door: the countdown is the end step's preScan,
    // like vanishing's upkeep one, so the reminder must not ALSO stack a trigger
    // for an enactor to remove a second counter.
    const res = emitEvent(withField([overlord({ counters: { time: 5 } })]), { type: 'endStep', controller: 'player' }, {});
    expect(res.stacked).not.toContain('Overlord of the Balemurk');
    expect(res.state.playerBattlefield[0].counters.time).toBe(4);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Impending\] Removed a time counter from "Overlord of the Balemurk" \(4 left\)\./);
  });

  it('never touched Palantír of Orthanc, the other reported end-step card', () => {
    // Reported in the same message as the Overlord. Its trigger is PRINTED,
    // not reminder text, so the I2 gate must let it through unchanged — the
    // card's problem was always the enactor's vocabulary (0.7.7 W0/P1), never
    // whether the trigger reached the stack.
    const palantir = {
      instanceId: 'p_pal', owner: 'player', name: 'Palantír of Orthanc',
      typeLine: 'Legendary Artifact', counters: {},
      rulesText: 'At the beginning of your end step, put an influence counter on Palantír of Orthanc and scry 2. Then target opponent may have you draw a card. If that player doesn\'t, you mill X cards, where X is the number of influence counters on Palantír of Orthanc, and that player loses life equal to the total mana value of those cards.'
    };
    const res = emitEvent(withField([palantir]), { type: 'endStep', controller: 'player' }, {});
    expect(res.stacked).toContain('Palantír of Orthanc');
  });

  it('never touched a printed end-step trigger', () => {
    const marchesa = {
      instanceId: 'p_m', owner: 'player', name: 'Marchesa, the Black Rose',
      typeLine: 'Legendary Creature — Human Wizard', counters: {},
      rulesText: 'At the beginning of your end step, put a +1/+1 counter on each creature you control that dealt damage this turn.'
    };
    const res = emitEvent(withField([marchesa]), { type: 'endStep', controller: 'player' }, {});
    expect(res.stacked).toContain('Marchesa, the Black Rose');
  });
});
