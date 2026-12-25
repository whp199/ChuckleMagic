// 0.7.1 Q8 — a mill aimed at PLAYERS, and the cycling lines that were refusing
// the cards carrying it.
//
// Reported live: "I played a Fractured Sanity and nothing got milled."
//
// Three separate things had to be true for that card to do nothing, and all
// three were:
//   1. The mill template is anchored `^mill N cards` — the "you mill" form. Its
//      actual text is "Each opponent mills fourteen cards", which matched
//      nothing and compiled unparsed.
//   2. `NUMBER_WORDS` stopped at twelve, so even a perfect template could not
//      have read FOURTEEN.
//   3. Its `Cycling {1}{U}` line and the "When you cycle this card" trigger are
//      `kind: 'activated'` and `kind: 'triggered'`, and `compiledSpellEffects`
//      requires EVERY ability to be a spell clause — so the card was refused
//      whole for two lines that have nothing to do with what the spell does.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, toMutations, toCount } from '../abilities';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `q8_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const lib = (side, n) => Array.from({ length: n }, (_, i) =>
  card(`${side} ${i}`, 'Instant', '', { instanceId: `q8_${side}${i}`, owner: side }));

const board = (n = 20) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: lib('player', n), aiLibrary: lib('ai', n),
  playerLife: 40, aiLife: 40, stack: [], logHistory: []
});

const FRACTURED = card('Fractured Sanity', 'Sorcery',
  'Each opponent mills fourteen cards.\nCycling {1}{U} ({1}{U}, Discard this card: Draw a card.)\nWhen you cycle this card, each opponent mills four cards.',
  { manaCost: '{U}{U}{U}' });

describe('Q8 — the number words that stopped at twelve', () => {
  it('reads the teens and twenty', () => {
    expect(toCount('fourteen')).toBe(14);
    expect(toCount('thirteen')).toBe(13);
    expect(toCount('twenty')).toBe(20);
  });

  it('still reads everything it always did', () => {
    expect(toCount('a')).toBe(1);
    expect(toCount('three')).toBe(3);
    expect(toCount('12')).toBe(12);
    expect(toCount('X')).toBe('X');
    expect(toCount('several')).toBeNull();
  });
});

describe('Q8 — Fractured Sanity, the reported card', () => {
  it('its clause compiles instead of falling to the enactor', () => {
    const compiled = compiledSpellEffects(FRACTURED);
    expect(compiled).toHaveLength(1);
    expect(compiled[0].effects.map(e => e.kind)).toEqual(['millPlayers']);
  });

  it('mills the OPPONENT fourteen, and leaves the caster alone', () => {
    const [ability] = compiledSpellEffects(FRACTURED);
    const state = board(20);
    const muts = toMutations(ability, { controller: 'player', sourceCard: FRACTURED, state });
    expect(muts).toEqual([{ type: 'MILL', controller: 'ai', amount: 14 }]);
    const after = applyMutations(state, muts, 'player', {});
    expect(after.aiLibrary).toHaveLength(6);
    expect(after.aiGraveyard).toHaveLength(14);
    expect(after.playerLibrary).toHaveLength(20);
  });

  it('cast by the AI it mills the player, not itself', () => {
    const [ability] = compiledSpellEffects(FRACTURED);
    const state = board(20);
    const after = applyMutations(state,
      toMutations(ability, { controller: 'ai', sourceCard: FRACTURED, state }), 'ai', {});
    expect(after.playerLibrary).toHaveLength(6);
    expect(after.aiLibrary).toHaveLength(20);
  });
});

describe('Q8 — "each player" includes the caster, and that is the difference', () => {
  it('Extract from Darkness-style wording mills BOTH', () => {
    const each = card('Probe Mill', 'Sorcery', 'Each player mills two cards.');
    const [ability] = compiledSpellEffects(each);
    const state = board(20);
    const after = applyMutations(state,
      toMutations(ability, { controller: 'player', sourceCard: each, state }), 'player', {});
    expect(after.playerLibrary).toHaveLength(18);
    expect(after.aiLibrary).toHaveLength(18);
  });

  it('"defending player" is the seat the attack is aimed at — the one opponent at two seats', () => {
    // 3D (plan §9.2, §0.4 R10) — the atom is `scope: 'defending'`: the
    // stamped defender, else the seat the attacking creature is aimed at
    // (the sole opponent at two seats). It used to fold into "the opponent"
    // whether or not anything was attacking.
    const nemesis = card('Nemesis of Reason', 'Creature — Leviathan Horror',
      'Whenever this creature attacks, defending player mills ten cards.',
      { power: '3', toughness: '3', instanceId: 'q8_nemesis' });
    const trig = compileAbilities(nemesis).find(a => a.kind === 'triggered');
    const attacking = board();
    attacking.playerBattlefield = [{ ...nemesis, attacking: true }];
    expect(toMutations(trig, { controller: 'player', sourceCard: nemesis, state: attacking }))
      .toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
    expect(toMutations(trig, { controller: 'player', sourceCard: nemesis, state: board(), defender: 'ai' }))
      .toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
    // Outside combat there is no defending player: refused out loud, never
    // defaulted (CR 802.3a names one specific defending player).
    expect(toMutations(trig, { controller: 'player', sourceCard: nemesis, state: board() }))
      .toEqual([{ type: 'LOG_MESSAGE', message: 'Nemesis of Reason: there is no defending player — no effect.' }]);
  });
});

describe('Q8 — the cycling lines stop refusing the card', () => {
  it('a Cycling keyword line no longer blocks the spell clause', () => {
    // Cycling is the safest member of CASTING_MODIFIER_KEYWORDS: unlike
    // flashback it does not CAST the card at all — it discards it and draws —
    // so there is no resolution path for this rung to get wrong.
    expect(compiledSpellEffects(FRACTURED)).toHaveLength(1);
  });

  it('nor does its companion "when you cycle this card" trigger', () => {
    const trig = compileAbilities(FRACTURED)
      .find(a => a.kind === 'triggered' && /cycle this card/i.test(a.trigger || ''));
    expect(trig).toBeTruthy();
    expect(compiledSpellEffects(FRACTURED)).toHaveLength(1);
  });

  it('a DELAYED trigger is still part of the spell: read with it, or refusing it', () => {
    // The narrowing that makes the above safe. "Exile target creature. At the
    // beginning of the next end step, return it" must NOT reach the spell rung
    // with the return skipped — it would exile permanently, which is the
    // half-resolution the all-or-nothing rule exists to prevent. 0.102 reads
    // the two sentences as one instruction; a return it does not know refuses.
    const delayed = card('Probe Flicker', 'Instant',
      'Exile target creature. At the beginning of the next end step, return that card to the battlefield under its owner\'s control.');
    expect(compiledSpellEffects(delayed).flatMap(a => a.effects.map(e => [e.kind, e.at]))).toEqual([['blinkTarget', 'nextEndStep']]);
    const later = card('Probe Flicker', 'Instant',
      'Exile target creature. At the beginning of your next upkeep, return that card to the battlefield under its owner\'s control.');
    expect(compiledSpellEffects(later)).toEqual([]);
  });

  it('Decree of Savagery, freed by the same fix', () => {
    // Not in the report, found by measuring: same shape, same three lines, and
    // its one real clause had been refused for the other two all along.
    const decree = card('Decree of Savagery', 'Instant',
      'Put four +1/+1 counters on each creature you control.\nCycling {4}{G}{G} ({4}{G}{G}, Discard this card: Draw a card.)\nWhen you cycle this card, you may put four +1/+1 counters on target creature.');
    expect(compiledSpellEffects(decree)).toHaveLength(1);
  });
});
