// 0.7.20 ZG — two decisions a SPELL could not reach.
//
// Lightning Bolt (rank 154 in the play-rate corpus) parsed to `damage 3 →
// any target` and emitted nothing, because "any target" is a choice between a
// face and a permanent and only the decision channel is that shape — which
// the activated rung (Shivan Hellkite, 0.6.4 J3) and the trigger rung had
// used since 0.6.x. Sign in Blood (rank 227) refused over the word "two".
// Both now escape compiledSpellEffects for the spell block in resolution.js,
// which raises the same chooseOne request and applies the same AI policy.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, soleAnyTargetDamage, soleTargetPlayerDrawLose } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const BOLT = { instanceId: 'zg_bolt', owner: 'player', name: 'Lightning Bolt', typeLine: 'Instant', manaCost: '{R}',
  rulesText: 'Lightning Bolt deals 3 damage to any target.' };
const SIGN = { instanceId: 'zg_sign', owner: 'player', name: 'Sign in Blood', typeLine: 'Sorcery', manaCost: '{B}{B}',
  rulesText: 'Target player draws two cards and loses 2 life.' };
const bear = (id, side) => ({ instanceId: `${side}_${id}`, owner: side, name: `Bear ${id}`, typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2', counters: 0 });
const lib = (side, n) => Array.from({ length: n }, (_, i) => ({ instanceId: `${side}_lib${i}`, owner: side, name: `Card ${i}`, typeLine: 'Instant', rulesText: '' }));
const onStack = (card, controller) => ({ instanceId: `${card.instanceId}_item`, card, controller, targetCardId: null });
const state = (item, over = {}) => ({
  playerBattlefield: [], aiBattlefield: [bear('a', 'ai')], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: lib('player', 4), aiLibrary: lib('ai', 4), playerLife: 40, aiLife: 40,
  stack: [item], logHistory: [], turnNumber: 5, activePlayer: item.controller, ...over
});

describe('ZG — the shapes', () => {
  it('Lightning Bolt is a compiled spell again, on the any-target escape', () => {
    const spells = compiledSpellEffects(BOLT);
    expect(spells).toHaveLength(1);
    expect(soleAnyTargetDamage(spells[0])).toEqual({ amount: 3 });
  });
  it('Sign in Blood reads "two" and is the draw-lose shape', () => {
    const spells = compiledSpellEffects(SIGN);
    expect(spells).toHaveLength(1);
    expect(soleTargetPlayerDrawLose(spells[0])).toMatchObject({ draw: 2, lose: 2 });
  });
  // EDHREC cluster 266 — the spell's own X is read off the cast now (Blaze,
  // Electrodominance); an item that recorded no X is still refused.
  it('an X-sized any-target spell reads its X from the cast, and with none recorded the rung refuses it', () => {
    const x = { ...BOLT, name: 'Crater\'s Claws', rulesText: 'Crater\'s Claws deals X damage to any target.' };
    const spells = compiledSpellEffects(x);
    expect(spells).toHaveLength(1);
    expect(soleAnyTargetDamage(spells[0])).toEqual({ spellX: true });
    const item = onStack(x, 'player');
    expect(resolveScriptedItem(state(item), item, {}).handled).toBe(false);
  });
});

describe('ZG — resolution', () => {
  it('the PLAYER\'s Bolt asks: the face, then every creature and walker it may target', () => {
    const item = onStack(BOLT, 'player');
    const res = resolveScriptedItem(state(item), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests[0];
    expect(req.type).toBe('chooseOne');
    expect(req.labels).toEqual(['Deal 3 to the AI', 'Deal 3 to "Bear a"', 'Deal 3 to yourself']);
    // Wave-1 1E (§0.4 M6): the life target is the lowercase seat id now.
    expect(req.optionMutations[0][0]).toMatchObject({ type: 'CHANGE_LIFE', target: 'ai', amount: -3, isDamage: true });
    expect(req.optionMutations[1][0]).toMatchObject({ type: 'DAMAGE_CREATURE', cardId: 'ai_a', amount: 3 });
  });

  it('the AI\'s Bolt goes face, and the spell is binned', () => {
    const item = onStack({ ...BOLT, owner: 'ai' }, 'ai');
    const res = resolveScriptedItem(state(item), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerLife).toBe(37);
    expect(res.state.stack).toEqual([]);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Lightning Bolt']);
  });

  it('the PLAYER\'s Sign in Blood asks who; the AI\'s targets itself', () => {
    const mine = onStack(SIGN, 'player');
    const asked = resolveScriptedItem(state(mine), mine, {});
    expect(asked.requests[0].labels).toEqual(['You draw 2 and lose 2 life', 'The AI draws 2 and loses 2 life']);
    const theirs = onStack({ ...SIGN, owner: 'ai' }, 'ai');
    const done = resolveScriptedItem(state(theirs), theirs, {});
    expect(done.state.aiHand).toHaveLength(2);
    expect(done.state.aiLife).toBe(38);
    expect(done.state.aiGraveyard.map(c => c.name)).toEqual(['Sign in Blood']);
  });
});
