// 0.7.9 X6 — casting from the graveyard, one card's worth.
//
// Reported live: "Faithless looting in graveyard with no indication it can be
// cast from there" — by a player holding ZERO cards, with a card that says
// "You may cast this card from your graveyard for its flashback cost" sitting
// right there.
//
// The parser was never the gap. `compileAbilities` has yielded
// {kind:'activated', keyword:'flashback', confidence:'exact'} with a parsed
// cost for a long time. The gap is that the ghost hand was a view over one
// permission MECHANISM (`castPermission`, stamped by impulse exile) rather
// than over the question "can this be cast from where it is".
//
// THE SCOPE IS A LOOP GUARD. Flashback exiles the card on resolution (CR
// 702.34a); miss that and the card returns to the graveyard castable again,
// forever. Disposal happens at several sites in this codebase and only the
// compiled-spell path is patched here, so the option is offered only for a
// card whose disposal provably goes through it — `compiledSpellEffects().length
// > 0`. Measured over the corpus that admits exactly Faithless Looting; the
// second describe block is the proof, and it is the most important part of
// this file.

import { describe, it, expect } from 'vitest';
import { graveyardCastOption, ghostHandEntries } from '../abilities';
import { applyMutations } from '../mutations';
import { realCard } from './real-cards';

const mk = (key, id, owner = 'player') => realCard(key, { instanceId: id, owner });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 5, ...over
});

describe('X6 — Faithless Looting is visibly castable from the graveyard', () => {
  it('reads its flashback cost off the printed line', () => {
    const opt = graveyardCastOption(mk('faithless looting', 'fl'));
    expect(opt).toBeTruthy();
    expect(opt.keyword).toBe('flashback');
    expect(opt.cost.generic).toBe(2);
    expect(opt.cost.pips.R).toBe(1);
    expect(opt.exileOnResolve).toBe(true);
  });

  it('appears in the ghost hand, tagged with the graveyard', () => {
    const s = state({ playerGraveyard: [mk('faithless looting', 'fl')] });
    const ghosts = ghostHandEntries(s, 'player');
    expect(ghosts.map(g => g.card.name)).toContain('Faithless Looting');
    expect(ghosts.find(g => g.card.name === 'Faithless Looting').zone).toBe('graveyard');
  });

  it('reads only the CONTROLLER\'s graveyard — flashback says "your"', () => {
    // Owner is stamped and never inferred (architecture rule 8), so
    // `playerGraveyard` holds only that player's cards; the two-pile scan the
    // exile arm needs would be wrong here, not merely redundant.
    const s = state({ aiGraveyard: [mk('faithless looting', 'fl', 'ai')] });
    expect(ghostHandEntries(s, 'player')).toEqual([]);
    expect(ghostHandEntries(s, 'ai').map(g => g.card.name)).toContain('Faithless Looting');
  });
});

describe('X6 — THE LOOP GUARD: which cards are deliberately refused, and why', () => {
  // Each of these has printed flashback and is EXCLUDED, because its disposal
  // does not go through the patched path. Shipping any of them without first
  // patching its own disposal site is an unbounded re-cast.
  it('refuses Unburial Rites — a registry entry owns its disposal', () => {
    // `reanimate` returns a REQUEST, so applyMutations never sees the
    // resolving card and the UI handler pushes it to the graveyard
    // unconditionally. Flashback here is unbounded {3}{W} reanimation, on a
    // card in the user's own deck.
    expect(graveyardCastOption(mk('unburial rites', 'ur'))).toBeNull();
  });

  it('refuses Momentary Blink — same shape, different registry entry', () => {
    expect(graveyardCastOption(mk('momentary blink', 'mb'))).toBeNull();
  });

  // 0.7.19 — WAS "refuses Ignite the Future — it falls to the LLM enactor".
  // The refusal was never about this card; it was the X6 gate stated exactly
  // once — the option is offered only for a card whose disposal PROVABLY goes
  // through the compiled-spell path, `compiledSpellEffects(card).length > 0`.
  // Ignite the Future failed that gate because its graveyard rider was
  // unreadable. The impulse cluster taught the compiler that rider, so the card
  // now passes the SAME gate, unchanged, and the offer follows automatically.
  //
  // That is the shape this milestone wanted: the flashback option is a
  // consequence of the card compiling, not a second decision to get wrong.
  it('now OFFERS Ignite the Future, whose disposal goes through the compiled path', () => {
    const option = graveyardCastOption(mk('ignite the future', 'itf'));
    expect(option).toMatchObject({ keyword: 'flashback', exileOnResolve: true });
  });

  it('and the two registry-owned cards still do not reach the ghost hand', () => {
    const s = state({
      playerGraveyard: [mk('unburial rites', 'ur'), mk('momentary blink', 'mb')]
    });
    expect(ghostHandEntries(s, 'player')).toEqual([]);
  });

  it('refuses a card with no flashback at all', () => {
    expect(graveyardCastOption(mk('grizzly bears', 'gb'))).toBeNull();
    expect(graveyardCastOption(mk('sol ring', 'sr'))).toBeNull();
  });
});

describe('X6 — CR 702.34a: it is EXILED on resolution, not put in the graveyard', () => {
  it('a flashback resolution exiles the card', () => {
    const fl = mk('faithless looting', 'fl');
    const s = applyMutations(state(), [{ type: 'DRAW_CARDS', controller: 'player', amount: 0 }],
      'player', { resolvingCard: fl, exileOnResolve: true });
    expect(s.playerExile.map(c => c.instanceId)).toContain('fl');
    expect(s.playerGraveyard.map(c => c.instanceId)).not.toContain('fl');
    expect(s.logHistory.join('\n')).toMatch(/is exiled by its casting permission/);
  });

  it('and WITHOUT the marker it still goes to the graveyard', () => {
    const fl = mk('faithless looting', 'fl');
    const s = applyMutations(state(), [{ type: 'DRAW_CARDS', controller: 'player', amount: 0 }],
      'player', { resolvingCard: fl });
    expect(s.playerGraveyard.map(c => c.instanceId)).toContain('fl');
    expect(s.playerExile.map(c => c.instanceId)).not.toContain('fl');
  });

  it('exile is owner-keyed — CR 400.3', () => {
    const fl = mk('faithless looting', 'fl', 'ai');
    const s = applyMutations(state(), [{ type: 'DRAW_CARDS', controller: 'ai', amount: 0 }],
      'ai', { resolvingCard: fl, exileOnResolve: true });
    expect(s.aiExile.map(c => c.instanceId)).toContain('fl');
  });
});
