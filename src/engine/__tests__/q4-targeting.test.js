// 0.2.2 Q4 — Targeting rules (ward/protection/shroud) + fizzle on resolution.

import { describe, it, expect } from 'vitest';
import { wardCost, protectionFrom, cardColors, canTarget, hasShroud, legalTargets } from '../targeting';
import { resolveScriptedItem } from '../resolution';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Creature — Elf',
  manaCost: over.manaCost ?? '{G}',
  cmc: over.cmc ?? 1,
  power: over.power ?? '1',
  toughness: over.toughness ?? '1',
  rulesText: over.rulesText ?? '',
  counters: over.counters ?? {},
  tapped: false,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

describe('ward / protection / shroud parsing', () => {
  it('wardCost parses Ward {N}', () => {
    expect(wardCost(card('Saryth', { rulesText: 'Ward {2}. Other permanents you control have hexproof.' }))).toBe(2);
    expect(wardCost(card('Bear'))).toBe(0);
  });

  it('protectionFrom lists colors', () => {
    expect(protectionFrom(card('Knight', { rulesText: 'Protection from black and from red.' })))
      .toEqual(['black', 'red']);
    expect(protectionFrom(card('Bear'))).toEqual([]);
  });

  it('hasShroud via keyword text', () => {
    expect(hasShroud(card('Blastoderm', { rulesText: 'Shroud. Fading 4.' }))).toBe(true);
    expect(hasShroud(card('Bear'))).toBe(false);
  });

  it('cardColors from mana cost pips', () => {
    expect(cardColors(card('Terminate', { manaCost: '{B}{R}' }))).toEqual(new Set(['black', 'red']));
    expect(cardColors(card('Llanowar Elves', { manaCost: '{G}' }))).toEqual(new Set(['green']));
  });
});

describe('canTarget', () => {
  const bolt = card('Lightning Bolt', { typeLine: 'Instant', manaCost: '{R}' });

  it('shroud blocks ALL targeting, even its own controller', () => {
    const blasto = card('Blastoderm', { instanceId: 'b1', rulesText: 'Shroud.' });
    expect(canTarget(bolt, 'player', blasto, 'player')).toBe(false);
    expect(canTarget(bolt, 'ai', blasto, 'player')).toBe(false);
  });

  it('hexproof blocks the opponent but not the controller', () => {
    const hex = card('Slippery Bogle', { instanceId: 'b1', rulesText: 'Hexproof.' });
    expect(canTarget(bolt, 'ai', hex, 'player')).toBe(false);
    expect(canTarget(bolt, 'player', hex, 'player')).toBe(true);
  });

  it('protection from <color> blocks sources of that color', () => {
    const knight = card('White Knight', { instanceId: 'k1', rulesText: 'Protection from black.' });
    const doom = card('Doom Blade', { typeLine: 'Instant', manaCost: '{1}{B}' });
    expect(canTarget(doom, 'ai', knight, 'player')).toBe(false);
    expect(canTarget(bolt, 'ai', knight, 'player')).toBe(true); // red, not black
  });
});

describe('legalTargets', () => {
  it('filters by spec AND ward/protection/shroud', () => {
    const bolt = card('Lightning Bolt', { typeLine: 'Instant', manaCost: '{R}' });
    const spec = { legal: (c) => (c.typeLine || '').toLowerCase().includes('creature'), hint: 'creature' };
    const shrouded = card('Blastoderm', { instanceId: 's1', rulesText: 'Shroud.' });
    const normal = card('Bear', { instanceId: 'b1' });
    const warded = card('Saryth', { instanceId: 'w1', rulesText: 'Ward {2}.' });
    const res = legalTargets({
      spec, source: bolt, sourceController: 'player',
      playerField: [shrouded], aiField: [normal, warded]
    });
    expect(res.legalIds.has('s1')).toBe(false); // shroud
    expect(res.legalIds.has('b1')).toBe(true);
    expect(res.legalIds.has('w1')).toBe(true);  // legal but warded
    expect(res.wardBy.get('w1')).toBe(2);
    expect(res.wardBy.get('b1')).toBe(0);
  });
});

describe('fizzle on resolution', () => {
  it('a removal spell whose target died fizzles to the graveyard with a log', () => {
    const doom = card('Doom Blade', { typeLine: 'Instant', manaCost: '{1}{B}' });
    const state = baseState({
      stack: [{ instanceId: 'stk1', card: doom, controller: 'player', targetCardId: 'ghost', countered: false }]
    });
    const res = resolveScriptedItem(state, state.stack[0]);
    expect(res.handled).toBe(true);
    expect(res.state.stack).toHaveLength(0);
    expect(res.state.playerGraveyard.some(c => c.name === 'Doom Blade')).toBe(true);
    expect(res.state.logHistory.some(l => /no legal targets/i.test(l))).toBe(true);
  });

  it('multi-target (targetCardIds) fizzles only when ALL targets are gone', () => {
    const decay = card('Decimate', { typeLine: 'Sorcery', manaCost: '{2}{R}{G}' });
    const live = card('Bear', { instanceId: 'b1' });
    const state = baseState({
      aiBattlefield: [live],
      stack: [{
        instanceId: 'stk1', card: decay, controller: 'player',
        targetCardIds: ['ghost1', 'b1'], countered: false
      }]
    });
    const res = resolveScriptedItem(state, state.stack[0]);
    // One target still live → does NOT fizzle. Decimate isn't scripted so
    // it falls through to the enactor ({handled:false}); the important thing
    // is the fizzle rule didn't fire.
    if (res.handled) {
      expect(res.state.logHistory.some(l => /no legal targets/i.test(l))).toBe(false);
    } else {
      expect(res.handled).toBe(false);
    }
  });

  it('a target that gained shroud since the cast makes the spell fizzle', () => {
    const doom = card('Doom Blade', { typeLine: 'Instant', manaCost: '{1}{B}' });
    const shrouded = card('Blastoderm', { instanceId: 'b1', rulesText: 'Shroud.' });
    const state = baseState({
      aiBattlefield: [shrouded],
      stack: [{ instanceId: 'stk1', card: doom, controller: 'player', targetCardId: 'b1', countered: false }]
    });
    const res = resolveScriptedItem(state, state.stack[0]);
    expect(res.state.logHistory.some(l => /no legal targets/i.test(l))).toBe(true);
    expect(res.state.playerGraveyard.some(c => c.name === 'Doom Blade')).toBe(true);
  });

  it('counterspell targets resolve through the stack, not the battlefield', () => {
    const counter = card('Counterspell', { typeLine: 'Instant', manaCost: '{U}{U}' });
    const spell = card('Grizzly Bears', { instanceId: 'b1' });
    const state = baseState({
      stack: [
        { instanceId: 'stk_spell', card: spell, controller: 'ai', targetCardId: null, countered: false },
        { instanceId: 'stk_counter', card: counter, controller: 'player', targetCardId: 'stk_spell', countered: false }
      ]
    });
    const res = resolveScriptedItem(state, state.stack[1]);
    // Should counter the spell, not fizzle (stack targets are valid)
    expect(res.state.logHistory.some(l => /no legal targets/i.test(l))).toBe(false);
    expect(res.state.stack.find(s => s.instanceId === 'stk_spell')).toBeUndefined();
    expect(res.state.aiGraveyard).toHaveLength(1);
  });
});
