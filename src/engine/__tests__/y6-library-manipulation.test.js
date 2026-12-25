// 0.4.2 Y6 — library manipulation.
//
// Frantic Search and Windfall both fell to the enactor, for opposite reasons:
// Frantic Search compiled ALMOST completely (draw three, discard two, and one
// unreadable clause), and all-or-nothing correctly sank the whole card over
// "Untap up to three lands"; Windfall compiled not at all, because its redraw
// count is not in the text — it is the largest hand pitched, read off the
// board at resolution.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, toMutations } from '../abilities';

const spell = (name, rulesText, typeLine = 'Instant', manaCost = '{2}{U}') =>
  ({ name, typeLine, manaCost, rulesText, instanceId: `s_${name}` });

const franticSearch = spell('Frantic Search',
  'Draw three cards, then discard two cards. Untap up to three lands.');
const windfall = spell('Windfall',
  'Each player discards their hand, then draws cards equal to the greatest number of cards a player discarded this way.',
  'Sorcery');

const land = (id, name, tapped) =>
  ({ instanceId: id, name, typeLine: `Basic Land — ${name}`, tapped });

const muts = (card, state, controller = 'player') =>
  compiledSpellEffects(card).flatMap(a =>
    toMutations(a, { controller, sourceCard: card, state }));

describe('Y6 — Frantic Search', () => {
  const state = (side = 'player') => ({
    [`${side}Battlefield`]: [
      land('l1', 'Island', true), land('l2', 'Island', true),
      land('l3', 'Forest', true), land('l4', 'Mountain', true),
      { instanceId: 'c1', name: 'Bear', typeLine: 'Creature — Bear', tapped: true }
    ]
  });

  it('reaches the spell rung at all now', () => {
    expect(compiledSpellEffects(franticSearch).length).toBeGreaterThan(0);
  });

  it('draws three and discards two', () => {
    const m = muts(franticSearch, state());
    expect(m).toContainEqual({ type: 'DRAW_CARDS', controller: 'player', amount: 3 });
    expect(m).toContainEqual({ type: 'DISCARD', controller: 'player', amount: 2 });
  });

  it('untaps exactly three lands, and never a creature', () => {
    const untaps = muts(franticSearch, state('ai'), 'ai').filter(m => m.type === 'TAP_UNTAP_CARD');
    expect(untaps).toHaveLength(3);
    expect(untaps.every(m => m.tapped === false)).toBe(true);
    expect(untaps.map(m => m.cardId)).not.toContain('c1');
  });

  it('asks a person which three of the four tapped lands', () => {
    expect(muts(franticSearch, state()).filter(m => /UNTAP/.test(m.type))).toMatchObject([{ type: 'UNTAP_CHOSEN', controller: 'player', upToLands: 3 }]);
  });

  it('prefers distinct lands, so the computer keeps the widest colour range', () => {
    // Two Islands are tapped; taking both would leave {U}{U} where {U}{G}{R}
    // was available. Not the rule, but the choice a person would make.
    const ids = muts(franticSearch, state('ai'), 'ai').filter(m => m.type === 'TAP_UNTAP_CARD').map(m => m.cardId);
    expect(ids).toEqual(['l1', 'l3', 'l4']);
  });

  it('untaps only what is actually tapped', () => {
    const m = muts(franticSearch, {
      playerBattlefield: [land('l1', 'Island', true), land('l2', 'Forest', false)]
    });
    const untaps = m.filter(x => x.type === 'TAP_UNTAP_CARD');
    expect(untaps).toHaveLength(1);
    expect(untaps[0].cardId).toBe('l1');
  });

  it('emits nothing for the untap when there is no board to read', () => {
    // Silence is the safe answer: no state means no idea which lands exist.
    const m = muts(franticSearch, undefined);
    expect(m.filter(x => x.type === 'TAP_UNTAP_CARD')).toHaveLength(0);
  });
});

describe('Y6 — Windfall', () => {
  it('pitches both hands and redraws BOTH to the largest', () => {
    const m = muts(windfall, { playerHand: [1, 2], aiHand: [1, 2, 3, 4, 5] });
    expect(m).toContainEqual({ type: 'DISCARD', controller: 'player', amount: 2 });
    expect(m).toContainEqual({ type: 'DISCARD', controller: 'ai', amount: 5 });
    expect(m).toContainEqual({ type: 'DRAW_CARDS', controller: 'player', amount: 5 });
    expect(m).toContainEqual({ type: 'DRAW_CARDS', controller: 'ai', amount: 5 });
  });

  it('reads the count from the board, not the text — the other side can be larger', () => {
    const m = muts(windfall, { playerHand: [1, 2, 3, 4, 5, 6, 7], aiHand: [1] });
    expect(m.filter(x => x.type === 'DRAW_CARDS').every(x => x.amount === 7)).toBe(true);
  });

  it('discards before it draws, or the redraw is discarded too', () => {
    const m = muts(windfall, { playerHand: [1, 2], aiHand: [1] });
    const firstDraw = m.findIndex(x => x.type === 'DRAW_CARDS');
    const lastDiscard = m.map(x => x.type).lastIndexOf('DISCARD');
    expect(lastDiscard).toBeLessThan(firstDraw);
  });

  it('does nothing at all with both hands empty', () => {
    expect(muts(windfall, { playerHand: [], aiHand: [] })).toEqual([]);
  });
});
