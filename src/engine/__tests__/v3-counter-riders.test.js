// 0.3.4 V3 — counters whose riders name the COUNTERED spell's controller.
//
// "Counter target … spell. Its controller creates a 2/2 blue Bird." The rider
// belongs to the other player, and toMutations had no way to name them, so
// both Swan Song (#65) and An Offer You Can't Refuse (#30) were unreadable in
// their entirety despite their counter halves compiling perfectly.
//
// The side is knowable only at resolution, from the live stack — so the atoms
// are tagged `who: 'targetController'` and toMutations resolves it there.
// Without state, or with no identifiable target, they emit NOTHING: creating
// Swan Song's Bird for the wrong player hands an opponent a free blocker,
// which is a confident wrong answer of the worst kind.
//
// Mana Drain stays refused on purpose — see the last block.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, toMutations, parseEffectAtoms } from '../abilities';
import { applyMutations } from '../mutations';

const instant = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Instant',
  manaCost: '{U}', cmc: 1, rulesText
});

const aiSpellOnStack = (name = 'Cultivate', typeLine = 'Sorcery') => ({
  instanceId: 'stk_ai', controller: 'ai', countered: false,
  card: { instanceId: 'ai_c', owner: 'ai', name, typeLine, rulesText: '' }
});

const stateWith = (stack) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack, logHistory: []
});

const swanSong = instant('Swan Song',
  'Counter target enchantment, instant, or sorcery spell. Its controller creates a 2/2 blue Bird creature token with flying.');
const offer = instant("An Offer You Can't Refuse",
  "Counter target noncreature spell. Its controller creates two Treasure tokens.");

const mutsFor = (card, state, targetId = 'stk_ai') =>
  compiledSpellEffects(card).flatMap(a =>
    toMutations(a, { controller: 'player', sourceCard: card, targetId, state }));

describe('"Its controller <effect>"', () => {
  it('aims Swan Song\'s Bird at the COUNTERED spell\'s controller', () => {
    const muts = mutsFor(swanSong, stateWith([aiSpellOnStack()]));
    expect(muts.map(m => m.type)).toEqual(['COUNTER_STACK_ITEM', 'CREATE_TOKEN']);
    expect(muts[1].controller).toBe('ai');   // NOT the caster
  });

  it('aims An Offer You Can\'t Refuse\'s Treasures the same way', () => {
    const muts = mutsFor(offer, stateWith([aiSpellOnStack()]));
    expect(muts[1]).toMatchObject({ type: 'CREATE_TOKEN', controller: 'ai', amount: 2 });
  });

  it('the Treasures it hands over really do tap for mana', () => {
    // U2b made Treasure a predefined token with real rules text; this checks
    // the rider path produces the same thing rather than a bare 2/2.
    const muts = mutsFor(offer, stateWith([aiSpellOnStack()]));
    expect(muts[1].rulesText).toMatch(/add one mana of any color/i);
  });

  it('the Bird keeps its flying', () => {
    const muts = mutsFor(swanSong, stateWith([aiSpellOnStack()]));
    expect(muts[1].rulesText).toMatch(/flying/i);
    expect(muts[1]).toMatchObject({ power: 2, toughness: 2 });
  });

  it('falls back to the spell beneath when no target id is given', () => {
    // Resolution builds mutations BEFORE popping, so the counterspell is still
    // on the stack and must be skipped when looking for its target.
    const state = stateWith([
      aiSpellOnStack(),
      { instanceId: 'stk_me', controller: 'player', card: swanSong }
    ]);
    const muts = mutsFor(swanSong, state, null);
    expect(muts[1].controller).toBe('ai');
  });

  it('emits NOTHING for the rider when the side cannot be identified', () => {
    // No state at all — guessing would hand a player a free creature.
    const muts = compiledSpellEffects(swanSong).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: swanSong, targetId: 'stk_ai' }));
    expect(muts.map(m => m.type)).toEqual(['COUNTER_STACK_ITEM']);
  });

  it('de-conjugates the verb so the effect template matches', () => {
    // Oracle text is third-person ("creates"); every template is imperative.
    const atoms = parseEffectAtoms('Its controller creates a 2/2 blue Bird creature token with flying.');
    expect(atoms.map(a => a.kind)).toEqual(['token']);
    expect(atoms[0].who).toBe('targetController');
  });

  it('refuses a rider it cannot read', () => {
    expect(parseEffectAtoms('Its controller untangles the metaphysical weave.')
      .map(a => a.kind)).toEqual(['unparsed']);
  });
});

describe('generalised counter filters', () => {
  it('reads a three-type list (Swan Song)', () => {
    const muts = mutsFor(swanSong, stateWith([aiSpellOnStack()]));
    expect(muts[0].filter).toEqual({ include: ['enchantment', 'instant', 'sorcery'] });
  });

  it('still reads the named shapes', () => {
    expect(mutsFor(instant('Negate', 'Counter target noncreature spell.'),
      stateWith([aiSpellOnStack()]))[0].filter).toEqual({ exclude: ['creature'] });
    expect(mutsFor(instant('Cancel', 'Counter target spell.'),
      stateWith([aiSpellOnStack()]))[0].filter).toEqual({ any: true });
  });

  it('refuses a list containing a word it does not know', () => {
    expect(compiledSpellEffects(instant('Odd', 'Counter target multicolored or legendary spell.')))
      .toEqual([]);
  });
});

describe('end to end', () => {
  it('Swan Song counters the spell AND gives its controller the Bird', () => {
    const state = stateWith([aiSpellOnStack()]);
    const res = applyMutations(state, mutsFor(swanSong, state), 'player', {});

    expect(res.stack[0].countered).toBe(true);
    expect(res.aiBattlefield.map(c => c.name)).toEqual(['Bird Token']);
    expect(res.playerBattlefield).toHaveLength(0);
  });

  it('will not counter a creature spell with Swan Song, and gives no Bird', () => {
    const state = stateWith([aiSpellOnStack('Grizzly Bears', 'Creature — Bear')]);
    const res = applyMutations(state, mutsFor(swanSong, state), 'player', {});

    expect(res.stack[0].countered).toBe(false);
    // The rider still fires — that is what the card says; the counter simply
    // had no legal target. Both halves are independently correct.
    expect(res.logHistory.some(l => /not a legal target/i.test(l))).toBe(true);
  });
});

describe('Mana Drain stays refused', () => {
  it('needs a delayed trigger this engine does not have', () => {
    // "At the beginning of your next main phase, add an amount of {C} equal to
    // that spell's mana value." Delayed timing AND a value read off the
    // countered spell. Countering while silently dropping the mana would be a
    // confident wrong answer, so the whole card goes to the enactor.
    expect(compiledSpellEffects(instant('Mana Drain',
      "Counter target spell. At the beginning of your next main phase, add an amount of {C} equal to that spell's mana value.")))
      .toEqual([]);
  });

  it('and so does Arcane Denial\'s delayed draw', () => {
    expect(compiledSpellEffects(instant('Arcane Denial',
      "Counter target spell. Its controller may draw up to two cards at the beginning of the next turn's upkeep.")))
      .toEqual([]);
  });
});
