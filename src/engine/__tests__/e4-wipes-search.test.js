// 0.6.0 E4 — wipe exclusions (notTypes), the wipe-count life rider, and
// multi-card library search. Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';

const sorcery = (name, rulesText, over = {}) => ({
  instanceId: `e4_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine: 'Sorcery', rulesText, ...over
});
const perm = (id, name, typeLine, over = {}) => ({
  instanceId: id, owner: 'ai', name, typeLine, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const mutationsOf = (card, state = null) =>
  compiledSpellEffects(card).flatMap(a =>
    toMutations(a, { controller: 'player', sourceCard: card, targetId: null, state }));

describe('E4 — type exclusions in wipes', () => {
  it('Their Name Is Death spares artifacts', () => {
    const card = sorcery('Their Name Is Death', 'Destroy all nonartifact creatures.');
    const muts = mutationsOf(card);
    const wipe = muts.find(m => m.type === 'DESTROY_ALL');
    expect(wipe.filter).toMatchObject({ types: ['creature'], notTypes: ['artifact'] });

    const state = baseState({
      aiBattlefield: [
        perm('a1', 'Grizzly Bears', 'Creature — Bear'),
        perm('a2', 'Myr Battlesphere', 'Artifact Creature — Myr Construct')
      ]
    });
    const next = applyMutations(state, [wipe], 'player', {});
    expect(next.aiBattlefield.map(c => c.name)).toEqual(['Myr Battlesphere']);
    expect(next.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('Ruinous Ultimatum destroys only opponent nonland permanents', () => {
    const card = sorcery('Ruinous Ultimatum', 'Destroy all nonland permanents your opponents control.');
    const wipe = mutationsOf(card).find(m => m.type === 'DESTROY_ALL');
    const state = baseState({
      playerBattlefield: [perm('p1', 'My Bear', 'Creature — Bear', { owner: 'player' })],
      aiBattlefield: [
        perm('a1', 'Their Bear', 'Creature — Bear'),
        perm('a2', 'Their Sphere', 'Artifact'),
        perm('a3', 'Island', 'Basic Land — Island')
      ]
    });
    const next = applyMutations(state, [wipe], 'player', {});
    expect(next.playerBattlefield.map(c => c.name)).toEqual(['My Bear']);
    expect(next.aiBattlefield.map(c => c.name)).toEqual(['Island']);
    expect(next.aiGraveyard.map(c => c.name).sort()).toEqual(['Their Bear', 'Their Sphere']);
  });

  it('"non-Human" is a creature SUBTYPE exclusion now (deck D, Liliana\'s −7), read by the applier with the board\'s statics', () => {
    const card = sorcery('Readable', 'Destroy all non-Human creatures.');
    expect(mutationsOf(card).find(m => m.type === 'DESTROY_ALL')?.filter).toMatchObject({ types: ['creature'], notSubtypes: ['human'] });
    // A subtype exclusion needs a creature head noun; a colour or a keyword still refuses.
    expect(mutationsOf(sorcery('Unreadable', 'Destroy all non-Human permanents.')).find(m => m.type === 'DESTROY_ALL')).toBeUndefined();
  });
});

describe('E4 — Deadly Tempest: life loss counted by the applier', () => {
  it('each player loses life equal to their own destroyed creatures', () => {
    const card = sorcery('Deadly Tempest',
      'Destroy all creatures. Each player loses life equal to the number of creatures they controlled that were destroyed this way.');
    const muts = mutationsOf(card);
    const wipe = muts.find(m => m.type === 'DESTROY_ALL');
    expect(wipe.lifePerDestroyed).toBe(true);

    const state = baseState({
      playerBattlefield: [perm('p1', 'My Bear', 'Creature — Bear', { owner: 'player' })],
      aiBattlefield: [
        perm('a1', 'Their Bear', 'Creature — Bear'),
        perm('a2', 'Their Wolf', 'Creature — Wolf')
      ]
    });
    const next = applyMutations(state, [wipe], 'player', {});
    expect(next.playerLife).toBe(39);
    expect(next.aiLife).toBe(38);
  });
});

describe('E4 — multi-card search (Buried Alive)', () => {
  const BURIED = 'Search your library for up to three creature cards, put them into your graveyard, then shuffle.';

  it('compiles with amount 3 and a graveyard destination', () => {
    const search = compiledSpellEffects(sorcery('Buried Alive', BURIED))
      .flatMap(a => a.effects || [])
      .find(e => e.kind === 'search');
    expect(search).toMatchObject({ destination: 'graveyard', amount: 3 });
  });

  it('the AI resolution puts three creatures into its graveyard', () => {
    const buried = sorcery('Buried Alive', BURIED, { owner: 'ai' });
    const item = { instanceId: 'e4_s1', card: buried, controller: 'ai', targetCardId: null, countered: false };
    const state = baseState({
      aiLibrary: [
        perm('l1', 'Big Dragon', 'Creature — Dragon', { cmc: 6 }),
        perm('l2', 'Island', 'Basic Land — Island'),
        perm('l3', 'Small Bear', 'Creature — Bear', { cmc: 2 }),
        perm('l4', 'Mid Wolf', 'Creature — Wolf', { cmc: 4 })
      ],
      stack: []
    });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiGraveyard.map(c => c.name).sort())
      .toEqual(['Big Dragon', 'Buried Alive', 'Mid Wolf', 'Small Bear']);
    expect(res.state.aiLibrary.map(c => c.name)).toEqual(['Island']);
  });

  it('a Cultivate-style split across destinations still refuses', () => {
    const card = sorcery('Cultivate',
      'Search your library for up to two basic land cards, reveal those cards, and put one onto the battlefield tapped and the other into your hand, then shuffle.');
    const search = compiledSpellEffects(card)
      .flatMap(a => a.effects || [])
      .find(e => e.kind === 'search');
    expect(search).toBeFalsy();
  });
});
