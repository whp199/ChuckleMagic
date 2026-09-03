// 0.3.3 U2 — discard, rummage, and the swallowed-remainder bug.
//
// The headline of this milestone turned out not to be discard. It was that
// most effect templates are anchored at the START of a sentence and not at the
// end, so a template matched a prefix and the rest of the sentence vanished
// with no trace anywhere:
//
//   "Draw two cards, then discard two cards"        -> draw 2.  Discard gone.
//   "you gain 2 life and draw two cards"            -> gain 2.  Draw gone.
//   "Draw two cards and create two Treasure tokens" -> draw 2.  Tokens gone.
//
// Twenty-odd cards across the four measured decks were affected. Cloudblazer
// and Archon of Cruelty were doing half their ETB in real games behind a fully
// green suite. Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, parseEffectAtoms, compiledSpellEffects } from '../abilities';
import { applyMutations } from '../mutations';
import { validateEnactorMutations } from '../../services/aiValidation';

const card = (name, rulesText, over = {}) => ({
  instanceId: 'player_c1', owner: 'player', name, typeLine: 'Sorcery', rulesText, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [],
  ...over
});

const handCard = (id, name, over = {}) => ({
  instanceId: id, owner: id.startsWith('ai') ? 'ai' : 'player',
  name, typeLine: 'Creature — Bear', cmc: 2, counters: {}, ...over
});

describe('the remainder rule — a template may not swallow the rest of a sentence', () => {
  it('reads BOTH halves of "Draw two cards, then discard two cards"', () => {
    const atoms = parseEffectAtoms('Draw two cards, then discard two cards.');
    expect(atoms.map(a => a.kind)).toEqual(['draw', 'discard']);
    expect(atoms[0].amount).toBe(2);
    expect(atoms[1].amount).toBe(2);
  });

  it('reads both halves of "you gain 2 life and draw two cards" (Cloudblazer)', () => {
    const atoms = parseEffectAtoms('you gain 2 life and draw two cards');
    expect(atoms.map(a => a.kind)).toEqual(['life', 'draw']);
  });

  it('Cloudblazer\'s ETB emits the draw it used to drop', () => {
    const cloudblazer = card('Cloudblazer',
      'Flying\nWhen Cloudblazer enters, you gain 2 life and draw two cards.',
      { typeLine: 'Creature — Human Scout' });
    const trigger = compileAbilities(cloudblazer).find(a => a.kind === 'triggered');
    const muts = toMutations(trigger, { controller: 'player', sourceCard: cloudblazer });

    expect(muts.map(m => m.type)).toEqual(['CHANGE_LIFE', 'DRAW_CARDS']);
    expect(muts[1].amount).toBe(2);
  });

  it('refuses the WHOLE sentence when the remainder is unreadable', () => {
    // Half a spell is worse than none: the enactor can read the whole thing,
    // and it cannot know which half we already did.
    const atoms = parseEffectAtoms('Draw two cards, then untangle the metaphysical weave.');
    expect(atoms).toHaveLength(1);
    expect(atoms[0].kind).toBe('unparsed');
    expect(atoms[0].raw).toMatch(/^Draw two cards/);
  });

  it('does not break templates whose regex is only a trigger', () => {
    // parseTokenSpec reads the whole sentence, so "create " is not a prefix
    // with an unconsumed remainder. Talrand regressed on exactly this.
    const atoms = parseEffectAtoms('create a 2/2 blue Drake creature token with flying');
    expect(atoms).toHaveLength(1);
    expect(atoms[0]).toMatchObject({ kind: 'token', subtype: 'Drake', power: 2, toughness: 2 });
  });

  it('keeps fetchland search text readable — the tail belongs to the search', () => {
    const atoms = parseEffectAtoms(
      'Search your library for a Plains or Island card, put it onto the battlefield, then shuffle.');
    expect(atoms).toHaveLength(1);
    expect(atoms[0].kind).toBe('search');
  });

  it('strips reminder text rather than choking on it', () => {
    const atoms = parseEffectAtoms(
      'Draw two cards. (They\'re artifacts with "{T}: Add one mana.")');
    expect(atoms.map(a => a.kind)).toEqual(['draw']);
  });
});

describe('the discard atom', () => {
  it('reads a plain self-discard', () => {
    expect(parseEffectAtoms('Discard two cards')[0])
      .toMatchObject({ kind: 'discard', amount: 2, who: 'you' });
  });

  it('reads "each opponent discards"', () => {
    // 3D — "EACH opponent" is every live opponent: the additive `scope: 'each'`.
    expect(parseEffectAtoms('Each opponent discards a card')[0])
      .toMatchObject({ kind: 'discard', amount: 1, who: 'opponent', scope: 'each' });
  });

  it('reads "each player discards" as symmetrical', () => {
    expect(parseEffectAtoms('Each player discards two cards')[0])
      .toMatchObject({ kind: 'discard', amount: 2, who: 'each' });
  });

  it('emits DISCARD for both sides on the symmetrical form', () => {
    const [ability] = compileAbilities(card('Wheel-ish', 'Each player discards two cards.'));
    const muts = toMutations(ability, { controller: 'player', sourceCard: null });
    expect(muts).toEqual([
      { type: 'DISCARD', controller: 'player', amount: 2 },
      { type: 'DISCARD', controller: 'ai', amount: 2 }
    ]);
  });

  it('aims an opponent discard at the other side', () => {
    const [ability] = compileAbilities(card('Coercion-ish', 'Target opponent discards a card.'));
    const muts = toMutations(ability, { controller: 'ai', sourceCard: null });
    expect(muts).toEqual([{ type: 'DISCARD', controller: 'player', amount: 1 }]);
  });
});

describe('the DISCARD mutation', () => {
  it('makes the AI choose for itself, immediately', () => {
    const state = baseState({
      aiHand: [
        handCard('ai_1', 'Cheap Bear', { cmc: 1 }),
        handCard('ai_2', 'Expensive Dragon', { cmc: 8 }),
        handCard('ai_3', 'Mid Thing', { cmc: 3 })
      ]
    });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});

    expect(res.aiHand).toHaveLength(2);
    // Heuristic: the most expensive spell goes first.
    expect(res.aiGraveyard.map(c => c.name)).toEqual(['Expensive Dragon']);
  });

  it('sheds surplus lands first once the AI has enough in play', () => {
    const land = (id, name) => handCard(id, name, { typeLine: 'Land', cmc: 0 });
    const state = baseState({
      aiBattlefield: Array.from({ length: 5 }, (_, i) => land(`ai_bf${i}`, 'Island')),
      aiHand: [handCard('ai_1', 'Dragon', { cmc: 7 }), land('ai_2', 'Swamp')]
    });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});
    expect(res.aiGraveyard.map(c => c.name)).toEqual(['Swamp']);
  });

  it('does NOT choose for the player when there IS a choice', () => {
    const state = baseState({
      playerHand: [handCard('player_1', 'A'), handCard('player_2', 'B'), handCard('player_3', 'C')]
    });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'player', amount: 2 }], 'player', {});

    expect(res.playerHand).toHaveLength(3);      // nothing taken yet
    expect(res.playerGraveyard).toHaveLength(0);
    expect(res.pendingDiscardRequest).toMatchObject({ side: 'player', count: 2 });
  });

  it('but does NOT ask when the whole hand goes — there is nothing to choose', () => {
    // 0.4.2 Y6. Windfall discards the WHOLE hand; prompting the player to
    // "choose" every card they hold is a click for nothing, and it left a
    // pending request open that the rest of the resolution had to route
    // around — the player's hand ended one card too large.
    const state = baseState({ playerHand: [handCard('player_1', 'A'), handCard('player_2', 'B')] });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'player', amount: 2 }], 'player', {});

    expect(res.playerHand).toHaveLength(0);
    expect(res.playerGraveyard.map(c => c.name)).toEqual(['A', 'B']);
    expect(res.pendingDiscardRequest).toBeUndefined();
  });

  it('clamps to hand size rather than asking for cards that do not exist', () => {
    const state = baseState({ playerHand: [handCard('player_1', 'Only One')] });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'player', amount: 3 }], 'player', {});
    // Asking for 3 of 1 is the whole hand, so it resolves rather than prompts.
    expect(res.playerHand).toHaveLength(0);
    expect(res.playerGraveyard.map(c => c.name)).toEqual(['Only One']);
    expect(res.pendingDiscardRequest).toBeUndefined();
  });

  it('is a no-op with an empty hand', () => {
    const res = applyMutations(baseState(), [{ type: 'DISCARD', controller: 'ai', amount: 2 }], 'ai', {});
    expect(res.pendingDiscardRequest).toBeUndefined();
    expect(res.aiGraveyard).toHaveLength(0);
    expect(res.logHistory.some(l => /no cards to discard/i.test(l))).toBe(true);
  });

  it('sends a discarded card to its OWNER\'s graveyard (0.3.2 T2)', () => {
    const state = baseState({ aiHand: [handCard('player_x', 'Borrowed', { owner: 'player', cmc: 9 })] });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});
    expect(res.playerGraveyard.map(c => c.name)).toEqual(['Borrowed']);
    expect(res.aiGraveyard).toHaveLength(0);
  });

  it('the enactor may request it, bounded, without naming cards', () => {
    const { accepted, rejected } = validateEnactorMutations(baseState(), [
      { type: 'DISCARD', controller: 'player', amount: 2 }
    ]);
    expect(rejected).toHaveLength(0);
    expect(accepted[0]).toMatchObject({ type: 'DISCARD', controller: 'player', amount: 2 });
  });
});

describe('Faithless Looting resolves off its own text', () => {
  const looting = card('Faithless Looting',
    'Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)');

  it('compiles both halves', () => {
    const spellAbilities = compiledSpellEffects(looting);
    expect(spellAbilities).toHaveLength(1);
    expect(spellAbilities[0].effects.map(e => e.kind)).toEqual(['draw', 'discard']);
  });

  it('a Flashback line does not disqualify it from the spell rung', () => {
    // Flashback changes how the spell is CAST, not what it does on resolution,
    // and casting from the graveyard is not implemented — so a hard cast is
    // the only cast that can happen, and it resolves correctly.
    expect(compiledSpellEffects(looting).length).toBeGreaterThan(0);
  });

  it('emits draw-then-discard in that order', () => {
    const muts = compiledSpellEffects(looting)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: looting }));
    expect(muts).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 2 },
      { type: 'DISCARD', controller: 'player', amount: 2 }
    ]);
  });

  it('draws first, THEN asks for the discard — so the drawn cards are pitchable', () => {
    // The player starts holding one card, so after drawing two there are
    // three to choose from and the prompt is a real choice. That is what
    // makes the ORDER observable: if the discard resolved before the draw,
    // only the pre-existing card could be pitched.
    const state = baseState({
      playerHand: [handCard('player_h1', 'Held')],
      playerLibrary: [handCard('player_l1', 'Top'), handCard('player_l2', 'Next'), handCard('player_l3', 'Third')]
    });
    const muts = compiledSpellEffects(looting)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: looting }));
    const res = applyMutations(state, muts, 'player', {});

    expect(res.playerHand.map(c => c.name)).toEqual(['Held', 'Top', 'Next']);
    expect(res.pendingDiscardRequest).toMatchObject({ count: 2 });
  });
});
