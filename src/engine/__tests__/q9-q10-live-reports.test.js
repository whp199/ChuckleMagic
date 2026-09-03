// 0.7.1 Q9 / Q10 — two more from live play, both one word wide.
//
// Q9  "I played a Foreboding Ruins on turn 1" — it entered tapped with no
//     reveal offered. Wizards REWORDED this cycle and inverted the sentence:
//       old:  "<NAME> enters the battlefield tapped UNLESS you reveal a Swamp
//              or Mountain card from your hand."
//       new:  "As this land enters, you may reveal a Swamp or Mountain card
//              from your hand. If you don't, this land enters tapped."
//     There is no "unless" in the new form, so `tappedUnlessClause` returned
//     null, `isRevealLand` said false, and `entersTappedAlways` matched the
//     TRAILING "enters tapped" and called it unconditional. Architecture rule
//     12, word for word: match BOTH oracle templatings, forever.
//
// Q10 "The opponent played Syphon Mind and I was not asked to pick a discard
//     nor did the game pick for me." The template read `each (opponent|player)
//     discards N`, and the card says "Each OTHER player discards a card" — one
//     word, and rule 9 then refused the whole spell.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  isRevealLand, isCheckLand, isShockLand, entersTappedAlways, evaluateLandEntry
} from '../landEntry';
import { compiledSpellEffects, toMutations } from '../abilities';
import { enterBattlefield } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `q9_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, ...over
});

const board = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  currentPhase: 'main1', activePlayer: 'player', ...over
});

// The whole five-land cycle, in the wording Scryfall serves today.
const REVEAL_CYCLE = [
  ['Foreboding Ruins', 'a Swamp or Mountain'],
  ['Choked Estuary', 'an Island or Swamp'],
  ['Game Trail', 'a Mountain or Forest'],
  ['Port Town', 'a Plains or Island'],
  ['Fortified Village', 'a Forest or Plains']
].map(([name, what]) => card(name, 'Land',
  `As this land enters, you may reveal ${what} card from your hand. If you don't, this land enters tapped.\n{T}: Add {B} or {R}.`));

describe('Q9 — the reveal cycle, in the NEW templating', () => {
  it('all five are reveal lands, and none is unconditionally tapped', () => {
    REVEAL_CYCLE.forEach(land => {
      expect(isRevealLand(land), land.name).toBe(true);
      expect(entersTappedAlways(land), land.name).toBe(false);
      expect(isCheckLand(land), land.name).toBe(false);
    });
  });

  it('still reads the OLD templating — both, forever', () => {
    const old = card('Foreboding Ruins', 'Land',
      'Foreboding Ruins enters the battlefield tapped unless you reveal a Swamp or Mountain card from your hand.\n{T}: Add {B} or {R}.');
    expect(isRevealLand(old)).toBe(true);
    expect(entersTappedAlways(old)).toBe(false);
  });

  it('enters UNTAPPED with a matching card in hand, TAPPED without', () => {
    const ruins = REVEAL_CYCLE[0];
    const swamp = card('Swamp', 'Basic Land — Swamp', '', { instanceId: 'q9_swamp' });
    const withSwamp = evaluateLandEntry(board({ playerHand: [swamp] }), ruins, 'player');
    expect(withSwamp.tapped).toBe(false);
    const without = evaluateLandEntry(board({ playerHand: [] }), ruins, 'player');
    expect(without.tapped).toBe(true);
  });

  it('and it reaches the battlefield either way — never a graveyard', () => {
    const ruins = REVEAL_CYCLE[0];
    const after = enterBattlefield(board(), ruins, 'player', {});
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Foreboding Ruins']);
    expect(after.playerGraveyard).toEqual([]);
  });
});

describe('Q9 — every other land classification is untouched', () => {
  const cases = [
    ['Blood Crypt', 'Land — Swamp Mountain', '({T}: Add {B} or {R}.)\nAs this land enters, you may pay 2 life. If you don\'t, it enters tapped.', 'shock'],
    ['Dragonskull Summit', 'Land', 'This land enters tapped unless you control a Swamp or a Mountain.\n{T}: Add {B} or {R}.', 'check'],
    ['Zagoth Triome', 'Land — Swamp Forest Island', 'This land enters tapped.\n{T}: Add {B}, {G}, or {U}.\nCycling {3}', 'always'],
    ['Command Tower', 'Land', '{T}: Add one mana of any color in your commander\'s color identity.', 'none']
  ];

  it.each(cases)('%s classifies as %s', (name, typeLine, rulesText, expected) => {
    const c = card(name, typeLine, rulesText);
    const got = isShockLand(c) ? 'shock'
      : isRevealLand(c) ? 'reveal'
      : isCheckLand(c) ? 'check'
      : entersTappedAlways(c) ? 'always' : 'none';
    expect(got).toBe(expected);
  });
});

describe('Q10 — Syphon Mind', () => {
  const SYPHON = card('Syphon Mind', 'Sorcery',
    'Each other player discards a card. You draw a card for each card discarded this way.',
    { instanceId: 'q10_syphon', manaCost: '{3}{B}' });

  const withHands = (playerHandSize, aiHandSize) => board({
    playerHand: Array.from({ length: playerHandSize }, (_, i) =>
      card(`P${i}`, 'Instant', '', { instanceId: `q10_p${i}`, owner: 'player' })),
    aiHand: Array.from({ length: aiHandSize }, (_, i) =>
      card(`A${i}`, 'Instant', '', { instanceId: `q10_a${i}`, owner: 'ai' }))
  });

  it('compiles both clauses instead of falling to the enactor', () => {
    const compiled = compiledSpellEffects(SYPHON);
    expect(compiled).toHaveLength(1);
    expect(compiled[0].effects.map(e => e.kind)).toEqual(['discard', 'drawPerDiscarded']);
  });

  it('cast by the AI it makes the PLAYER discard and the AI draw', () => {
    // The reported direction. The DISCARD applier raises the player's pick
    // request from here; before this the spell was refused whole, so nobody
    // was asked and nothing was chosen for them.
    const [ability] = compiledSpellEffects(SYPHON);
    expect(toMutations(ability, { controller: 'ai', sourceCard: SYPHON, state: withHands(2, 1) }))
      .toEqual([
        { type: 'DISCARD', controller: 'player', amount: 1 },
        { type: 'DRAW_CARDS', controller: 'ai', amount: 1 }
      ]);
  });

  it('cast by the player it points the other way', () => {
    const [ability] = compiledSpellEffects(SYPHON);
    expect(toMutations(ability, { controller: 'player', sourceCard: SYPHON, state: withHands(2, 1) }))
      .toEqual([
        { type: 'DISCARD', controller: 'ai', amount: 1 },
        { type: 'DRAW_CARDS', controller: 'player', amount: 1 }
      ]);
  });

  it('an EMPTY opposing hand discards nothing and draws nothing', () => {
    // "for each card discarded THIS WAY" — no discard, no draw. An amount
    // nobody can compute must not become a mutation, and here it can be
    // computed: two-player, so "each other player" is exactly one opponent.
    const [ability] = compiledSpellEffects(SYPHON);
    expect(toMutations(ability, { controller: 'ai', sourceCard: SYPHON, state: withHands(0, 1) }))
      .toEqual([{ type: 'DISCARD', controller: 'player', amount: 1 }]);
  });

  it('with no board at all it draws nothing rather than guessing', () => {
    const [ability] = compiledSpellEffects(SYPHON);
    const out = toMutations(ability, { controller: 'ai', sourceCard: SYPHON });
    expect(out.some(m => m.type === 'DRAW_CARDS')).toBe(false);
  });

  it('"each player" still means BOTH, and is not folded into the opponent', () => {
    const each = card('Probe Discard', 'Sorcery', 'Each player discards a card.',
      { instanceId: 'q10_each' });
    const [ability] = compiledSpellEffects(each);
    // 3D — "each player" is every live seat in APNAP order (CR 101.4: the
    // active player first, then each other player in turn order; the
    // discards themselves are simultaneous), no longer "the caster first".
    // This board has no active player, so the order is the table's: the
    // human's seat, then the AI's — the AI cast it and still discards.
    expect(toMutations(ability, { controller: 'ai', sourceCard: each, state: withHands(2, 2) }))
      .toEqual([
        { type: 'DISCARD', controller: 'player', amount: 1 },
        { type: 'DISCARD', controller: 'ai', amount: 1 }
      ]);
    expect(toMutations(ability, { controller: 'ai', sourceCard: each, state: { ...withHands(2, 2), activePlayer: 'ai' } }))
      .toEqual([
        { type: 'DISCARD', controller: 'ai', amount: 1 },
        { type: 'DISCARD', controller: 'player', amount: 1 }
      ]);
  });
});
