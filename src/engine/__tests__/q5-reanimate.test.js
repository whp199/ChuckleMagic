// 0.2.2 Q5 — Zone casting + reanimation (registry + oracle patterns).

import { describe, it, expect } from 'vitest';
import { matchEffect } from '../effects';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Sorcery',
  manaCost: over.manaCost ?? '{B}',
  cmc: over.cmc ?? 1,
  power: over.power ?? null,
  toughness: over.toughness ?? null,
  rulesText: over.rulesText ?? '',
  ...over
});

const creature = (name, over = {}) => card(name, {
  typeLine: 'Creature — Zombie',
  power: '2', toughness: '2',
  cmc: over.cmc ?? 2,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

describe('reanimate effect — match', () => {
  it('matches "return target creature card from your graveyard to the battlefield"', () => {
    const reanimate = card('Reanimate', {
      rulesText: 'Put target creature card from your graveyard onto the battlefield under your control. You lose life equal to its mana value.'
    });
    const canonical = card('Rise Again', {
      rulesText: 'Return target creature card from your graveyard to the battlefield.'
    });
    expect(matchEffect(canonical)?.id).toBe('reanimate');
    expect(matchEffect(reanimate)?.id).toBe('reanimate');
  });

  it('does not match unrelated spells', () => {
    expect(matchEffect(card('Lightning Bolt', { rulesText: 'Deal 3 damage to any target.' }))).toBeNull();
    expect(matchEffect(card('Rampant Growth', {
      rulesText: 'Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'
    }))?.id).not.toBe('reanimate');
  });
});

describe('reanimate effect — resolve', () => {
  const reanimate = card('Reanimate', {
    instanceId: 'r1',
    rulesText: 'Return target creature card from your graveyard to the battlefield. You lose life equal to its mana value.'
  });
  const stackItem = { instanceId: 'stk1', card: reanimate, controller: 'ai', targetCardId: null, countered: false };

  it('AI reanimates its highest-MV creature and pays the life cost', () => {
    const small = creature('Zombie', { instanceId: 'z1', cmc: 2 });
    const big = creature('Grave Titan', { instanceId: 'g1', cmc: 6 });
    const state = baseState({ aiGraveyard: [small, big] });
    const entry = matchEffect(reanimate);
    const result = entry.resolve({ state, item: stackItem, controller: 'ai' });
    const move = result.mutations.find(m => m.type === 'MOVE_CARD');
    expect(move.cardId).toBe('g1');
    expect(move.to).toBe('battlefield');
    const life = result.mutations.find(m => m.type === 'CHANGE_LIFE');
    expect(life.amount).toBe(-6);
  });

  it('player gets a graveyardPick request with graveyard candidates', () => {
    const z = creature('Zombie', { instanceId: 'z1' });
    const nonCreature = card('Lightning Bolt', { instanceId: 'lb1', typeLine: 'Instant' });
    const state = baseState({ playerGraveyard: [z, nonCreature] });
    const entry = matchEffect(reanimate);
    const result = entry.resolve({ state, item: { ...stackItem, controller: 'player' }, controller: 'player' });
    expect(result.requests).toHaveLength(1);
    const req = result.requests[0];
    // 0.3.1 S3 generalised this request to carry a destination, so the same
    // plumbing serves reanimation and Regrowth-class to-hand recursion.
    expect(req.type).toBe('graveyardPick');
    expect(req.destination).toBe('battlefield');
    expect(req.lifePerMv).toBe(true);
    expect(req.candidates.map(c => c.instanceId)).toEqual(['z1']);
  });

  it('empty graveyard → log-only mutation, no request', () => {
    const state = baseState({ playerGraveyard: [] });
    const entry = matchEffect(reanimate);
    const result = entry.resolve({ state, item: { ...stackItem, controller: 'player' }, controller: 'player' });
    expect(result.requests).toBeUndefined();
    expect(result.mutations[0].type).toBe('LOG_MESSAGE');
  });

  it('a reanimation spell without a life-cost clause does not charge life', () => {
    const rise = card('Rise Again', {
      rulesText: 'Return target creature card from your graveyard to the battlefield.'
    });
    const z = creature('Zombie', { instanceId: 'z1', cmc: 5 });
    const state = baseState({ aiGraveyard: [z] });
    const entry = matchEffect(rise);
    const result = entry.resolve({ state, item: { ...stackItem, card: rise, controller: 'ai' }, controller: 'ai' });
    expect(result.mutations.find(m => m.type === 'CHANGE_LIFE')).toBeUndefined();
  });
});
