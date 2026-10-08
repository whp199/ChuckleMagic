// 0.7.7 H1-H4 — hideaway's second half, and the gate that was eating the
// hideaway LANDS' triggers along with nine others.
//
// "No hideaway triggers for Cemetery Tampering, nor was I allowed to mill with
// it on my upkeep." W5 fixed the first clause (the enters half). This is the
// second: the upkeep ability compiled to [mill(optional), unparsed], and one
// unparsed atom refuses the whole ability (architecture rule 9) — which is why
// the READABLE mill never happened either. Three things were missing:
//
//   H1  a condition that can count a GRAVEYARD. `evaluateCondition` counted
//       battlefield permanents by type filter and nothing else; there was no
//       graveyard-size reader anywhere in the compiler.
//   H2  an effect for "you may play the exiled card without paying its mana
//       cost", which finds the hidden card by the `hideawayOf` tag W5 stamps
//       rather than guessing which exiled card was meant.
//   H3  the ORDER. The mill's three cards count toward the twenty. One
//       `toMutations` call computes a whole list against one state, so a
//       condition sitting after a mill was judged on the pre-mill graveyard —
//       wrong at exactly the boundary the card is printed for.
//
// H4 is the same report's other half: Mosswort Bridge and Spinerock Knoll are
// hideaway LANDS, and `isLandEntryOwned` swallowed their ETB because they
// enter tapped. Entering tapped performs no ability, so there was never
// anything to double-fire.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleMayGateShape, toMutations, splitAtCondition, evaluateCondition } from '../abilities';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';

const TAMPERING_TEXT = 'Hideaway 5 (When this enchantment enters, look at the top five cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nAt the beginning of your upkeep, you may mill three cards. Then if there are twenty or more cards in your graveyard, you may play the exiled card without paying its mana cost.';

const tampering = {
  instanceId: 'p_ct', owner: 'player', name: 'Cemetery Tampering',
  typeLine: 'Enchantment', manaCost: '{2}{B}', rulesText: TAMPERING_TEXT, counters: {}
};

const upkeepAbility = () => compileAbilities(tampering).find(a => /upkeep/i.test(a.trigger || ''));

const stateWith = (graveCount, libCount = 40) => ({
  playerBattlefield: [tampering], aiBattlefield: [],
  playerGraveyard: Array.from({ length: graveCount }, (_, i) => ({ instanceId: `g${i}`, name: `Grave${i}`, owner: 'player' })),
  aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [{ instanceId: 'x1', name: 'Hidden Bomb', owner: 'player', typeLine: 'Sorcery', hideawayOf: 'p_ct' }],
  aiExile: [],
  playerLibrary: Array.from({ length: libCount }, (_, i) => ({ instanceId: `L${i}`, name: `Card${i}`, owner: 'player' })),
  aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 6
});

describe('H1 — the graveyard threshold is readable', () => {
  it('parses to a graveyardCount condition, not an unparsed atom', () => {
    const effects = upkeepAbility().effects;
    expect(effects.map(e => e.kind)).toEqual(['mill', 'conditional']);
    expect(effects[1].condition).toEqual({ kind: 'graveyardCount', min: 20, who: 'you' });
    expect(effects[1].then.map(e => e.kind)).toEqual(['playHideaway']);
  });

  it('answers the threshold from the live graveyard', () => {
    const cond = { kind: 'graveyardCount', min: 20, who: 'you' };
    expect(evaluateCondition(stateWith(19), cond, 'player', tampering)).toBe(false);
    expect(evaluateCondition(stateWith(20), cond, 'player', tampering)).toBe(true);
    // `who: 'you'` means the CONTROLLER's graveyard, whichever side that is.
    expect(evaluateCondition(stateWith(20), cond, 'ai', tampering)).toBe(false);
  });

  it('reads a FILTERED count as the count it names, never as the plain size', () => {
    // "twenty or more creature cards in your graveyard" is not a plain size,
    // and answering it as if the filter were absent fires a payoff that should
    // not happen — the failure mode with nothing in the log to notice. EDHREC
    // cluster 380 reads it as the creature cards it names, after the mill.
    const filtered = { ...tampering, rulesText: 'At the beginning of your upkeep, you may mill three cards. Then if there are twenty or more creature cards in your graveyard, you may play the exiled card without paying its mana cost.' };
    const ab = compileAbilities(filtered).find(a => /upkeep/i.test(a.trigger || ''));
    expect(ab.effects.some(e => e.kind === 'unparsed')).toBe(false);
    expect(ab.effects.find(e => e.kind === 'conditional')).toMatchObject({ live: true, condition: { kind: 'board', board: 'graveyardCreatures', params: { min: 20 } } });
  });
});

describe('H2 — the whole ability now goes through the may-gate', () => {
  it('is a contiguous optional tail, so the player is asked', () => {
    const shape = soleMayGateShape(upkeepAbility());
    expect(shape).toBeTruthy();
    expect(shape.pre).toEqual([]);
    expect(shape.may.map(e => e.kind)).toEqual(['mill', 'conditional']);
  });

  it('still STACKS rather than resolving inline — a may is the player\'s', () => {
    const res = emitEvent(stateWith(20), { type: 'upkeep', controller: 'player' }, {});
    expect(res.stacked).toContain('Cemetery Tampering');
    expect(res.fired).toEqual([]);
  });

  it('stamps a BOUNDED permission on the hidden card, found by hideawayOf', () => {
    const state = stateWith(20);
    const muts = toMutations({ effects: upkeepAbility().effects },
      { controller: 'player', sourceCard: tampering, state });
    const grant = muts.find(m => m.type === 'GRANT_HIDEAWAY_CAST');
    expect(grant).toBeTruthy();
    // The trap this assertion exists for: `permissionLapsed` treats a
    // non-finite expiry as NEVER lapsing, which would park a free-castable
    // card in the ghost hand for the rest of the game.
    expect(Number.isFinite(grant.expiresAfterTurn)).toBe(true);

    const after = applyMutations(state, [grant], 'player', {});
    const hidden = after.playerExile.find(c => c.instanceId === 'x1');
    expect(hidden.castPermission.free).toBe(true);
    expect(hidden.castPermission.by).toBe('player');
    expect(Number.isFinite(hidden.castPermission.expiresAfterTurn)).toBe(true);
  });

  it('says so out loud when the threshold is not met', () => {
    // A condition KNOWN FALSE must not look the same as text nobody could
    // read — that is the 0.3.3 U4 rule this branch was written for.
    const muts = toMutations({ effects: upkeepAbility().effects },
      { controller: 'player', sourceCard: tampering, state: stateWith(5) });
    expect(muts.some(m => m.type === 'GRANT_HIDEAWAY_CAST')).toBe(false);
    expect(muts.some(m => m.type === 'LOG_MESSAGE' && /condition not met.*graveyard/i.test(m.message))).toBe(true);
  });
});

describe('H3 — the mill counts toward its own threshold', () => {
  it('splits the list at the conditional so the tail sees the milled cards', () => {
    const { head, tail } = splitAtCondition(upkeepAbility().effects);
    expect(head.map(e => e.kind)).toEqual(['mill']);
    expect(tail.map(e => e.kind)).toEqual(['conditional']);
  });

  it('grants at 18 + 3, which one-pass emission would have refused', () => {
    const state = stateWith(18);
    const { head, tail } = splitAtCondition(upkeepAbility().effects);
    const ctx = (s) => ({ controller: 'player', sourceCard: tampering, state: s });

    // One pass, the way it worked before H3: the condition sees 18 and fails.
    expect(toMutations({ effects: [...head, ...tail] }, ctx(state))
      .some(m => m.type === 'GRANT_HIDEAWAY_CAST')).toBe(false);

    // Two passes: mill three, THEN ask. 21 cards, so the payoff fires.
    const afterHead = applyMutations(state, toMutations({ effects: head }, ctx(state)), 'player', {});
    expect(afterHead.playerGraveyard).toHaveLength(21);
    expect(toMutations({ effects: tail }, ctx(afterHead))
      .some(m => m.type === 'GRANT_HIDEAWAY_CAST')).toBe(true);
  });
});

describe('H4 — a land that merely enters tapped keeps its ETB trigger', () => {
  const land = (name, rulesText) => ({
    instanceId: `p_${name}`, owner: 'player', name,
    typeLine: 'Land', rulesText, counters: {}
  });

  const fieldWith = (card) => ({
    playerBattlefield: [card], aiBattlefield: [],
    playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
    playerExile: [], aiExile: [],
    playerLibrary: Array.from({ length: 10 }, (_, i) => ({ instanceId: `L${i}`, name: `C${i}`, owner: 'player' })),
    aiLibrary: [], playerLife: 40, aiLife: 40,
    stack: [], logHistory: [], activePlayer: 'player', turn: 3
  });

  it('stacks Mosswort Bridge\'s hideaway, which was swallowed outright', () => {
    const bridge = land('Mosswort Bridge',
      'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add one mana of any color.');
    const res = emitEvent(fieldWith(bridge), { type: 'etb', controller: 'player', subject: bridge }, {});
    expect(res.stacked.concat(res.fired || [])).toContain('Mosswort Bridge');
  });

  it('stacks a gain-land\'s life, which has never happened', () => {
    const hollow = land('Jungle Hollow', 'This land enters tapped.\nWhen this land enters, you gain 1 life.\n{T}: Add {B} or {G}.');
    const res = emitEvent(fieldWith(hollow), { type: 'etb', controller: 'player', subject: hollow }, {});
    expect(res.stacked.concat(res.fired || [])).toContain('Jungle Hollow');
  });

  it('stacks a single scry-land trigger', () => {
    // Tapped entry and the later triggered ability have separate owners.
    const temple = land('Temple of Malice', 'This land enters tapped.\nWhen this land enters, scry 1.\n{T}: Add {B} or {R}.');
    const res = emitEvent(fieldWith(temple), { type: 'etb', controller: 'player', subject: temple }, {});
    expect(res.stacked).toEqual(['Temple of Malice']);
    expect(res.state.stack).toHaveLength(1);
  });
});
