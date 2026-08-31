// 0.2.2 Q2 — Statics layer (anthems/lords) + state-based actions.

import { describe, it, expect } from 'vitest';
import { computeStatics, staticsFor, hasKeywordWithStatics } from '../statics';
import { runStateBasedActions } from '../sba';
import { applyMutations } from '../mutations';
import { getStats } from '../../services/rules';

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
  summoningSickness: false,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

describe('computeStatics — lords & anthems', () => {
  it('a subtype lord buffs matching OTHER creatures, not itself', () => {
    const dwynen = card('Dwynen, Gilt-Leaf Daen', {
      instanceId: 'd1',
      typeLine: 'Legendary Creature — Elf Warrior',
      power: '3', toughness: '4',
      rulesText: 'Reach. Other Elf creatures you control get +1/+1.'
    });
    const elf = card('Llanowar Elves', { instanceId: 'e1', power: '1', toughness: '1' });
    const goblin = card('Goblin Guide', {
      instanceId: 'g1', typeLine: 'Creature — Goblin Scout', power: '2', toughness: '2'
    });
    const state = baseState({ playerBattlefield: [dwynen, elf, goblin] });
    const statics = computeStatics(state);
    // The lord itself is unaffected (other-only)
    expect(staticsFor(statics, dwynen)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    // The elf gets +1/+1
    expect(staticsFor(statics, elf)).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
    // The goblin does not match the subtype
    expect(staticsFor(statics, goblin)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    // getStats composes
    expect(getStats(elf, staticsFor(statics, elf))).toEqual({ power: 2, toughness: 2 });
    expect(getStats(dwynen, staticsFor(statics, dwynen))).toEqual({ power: 3, toughness: 4 });
  });

  it('a plain anthem (no subtype) buffs all your creatures including itself', () => {
    const anthem = card('Glorious Anthem', {
      instanceId: 'a1', typeLine: 'Enchantment', power: null, toughness: null,
      rulesText: 'Creatures you control get +1/+1.'
    });
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const state = baseState({ playerBattlefield: [anthem, bear] });
    const statics = computeStatics(state);
    expect(staticsFor(statics, bear)).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
  });

  // Regression (found 0.3.0 R1): LORD_RE required the literal word
  // "creatures", so it matched Dwynen but granted NOTHING for the three lords
  // actually in the preset Elf deck. The suite missed it because the test
  // above uses Dwynen's phrasing rather than the preset cards' own text.
  it.each([
    ['Elvish Archdruid', 'Other Elves you control get +1/+1.'],
    ['Imperious Perfect', 'Other Elves you control get +1/+1.'],
    ['Canopy Tactician', 'Other Elves you control get +1/+1.']
  ])('%s buffs other Elves via the bare-plural subtype form', (lordName, rulesText) => {
    const lord = card(lordName, {
      instanceId: 'l1', typeLine: 'Creature — Elf Druid', power: '2', toughness: '2', rulesText
    });
    const elf = card('Llanowar Elves', {
      instanceId: 'e2', typeLine: 'Creature — Elf Druid', power: '1', toughness: '1',
      rulesText: '{T}: Add {G}.'
    });
    const goblin = card('Goblin Guide', {
      instanceId: 'g2', typeLine: 'Creature — Goblin Scout', power: '2', toughness: '2'
    });
    const statics = computeStatics(baseState({ playerBattlefield: [lord, elf, goblin] }));
    expect(staticsFor(statics, elf)).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
    // "Other" still excludes the lord itself, and the subtype still gates
    expect(staticsFor(statics, lord)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    expect(staticsFor(statics, goblin)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
  });

  it('grants keywords from "and have <keyword>" clauses', () => {
    const lord = card('Squirrel Sovereign', {
      instanceId: 's1', typeLine: 'Creature — Squirrel Noble',
      power: '2', toughness: '2',
      rulesText: 'Other Squirrel creatures you control get +1/+1 and have trample.'
    });
    const squirrel = card('Squirrel Token', {
      instanceId: 'sq1', typeLine: 'Token Creature — Squirrel', power: '1', toughness: '1'
    });
    const state = baseState({ playerBattlefield: [lord, squirrel] });
    const statics = computeStatics(state);
    expect(staticsFor(statics, squirrel).grantedKeywords).toContain('trample');
    expect(hasKeywordWithStatics(squirrel, 'trample', statics)).toBe(true);
    expect(hasKeywordWithStatics(squirrel, 'flying', statics)).toBe(false);
  });

  it('aura grants ride statics ("enchanted creature gets +X/+Y")', () => {
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const rancor = card('Rancor', {
      instanceId: 'r1', typeLine: 'Enchantment — Aura', power: null, toughness: null,
      rulesText: 'Enchant creature. Enchanted creature gets +2/+0 and has trample.',
      attachedTo: 'b1'
    });
    const state = baseState({ playerBattlefield: [bear, rancor] });
    const statics = computeStatics(state);
    expect(staticsFor(statics, bear)).toMatchObject({ powerDelta: 2, toughnessDelta: 0 });
    expect(staticsFor(statics, bear).grantedKeywords).toContain('trample');
  });

  it('near-miss statics are ignored (opponent-side, wrong subtype)', () => {
    const dwynen = card('Dwynen, Gilt-Leaf Daen', {
      instanceId: 'd1', typeLine: 'Legendary Creature — Elf Warrior',
      rulesText: 'Other Elf creatures you control get +1/+1.'
    });
    // Dwynen on the AI side must not buff the player's elves
    const elf = card('Llanowar Elves', { instanceId: 'e1' });
    const state = baseState({ playerBattlefield: [elf], aiBattlefield: [dwynen] });
    const statics = computeStatics(state);
    expect(staticsFor(statics, elf)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
  });
});

describe('runStateBasedActions', () => {
  it('a creature at 0 toughness from -1/-1 counters dies; dies fires', () => {
    const bear = card('Grizzly Bears', {
      instanceId: 'b1', power: '2', toughness: '2', counters: { '-1/-1': 2 }
    });
    const artist = card('Blood Artist', {
      instanceId: 'ba1', power: '0', toughness: '1',
      rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.'
    });
    const state = baseState({ playerBattlefield: [bear, artist] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield.find(c => c.instanceId === 'b1')).toBeUndefined();
    expect(next.playerGraveyard.some(c => c.instanceId === 'b1')).toBe(true);
    // Blood Artist (registry) drained: opponent -1, controller +1
    expect(next.aiLife).toBe(39);
    expect(next.playerLife).toBe(41);
  });

  it('tokens that would die to 0 toughness cease to exist (no graveyard)', () => {
    const token = card('Squirrel Token', {
      instanceId: 't1', typeLine: 'Token Creature — Squirrel',
      power: '1', toughness: '1', counters: { '-1/-1': 1 }, isToken: true
    });
    const state = baseState({ playerBattlefield: [token] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield).toHaveLength(0);
    expect(next.playerGraveyard).toHaveLength(0);
    expect(next.logHistory.some(l => /ceases to exist/i.test(l))).toBe(true);
  });

  it('ADD_COUNTER driving toughness to 0 kills via applyMutations', () => {
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const state = baseState({ playerBattlefield: [bear] });
    const next = applyMutations(state, [
      { type: 'ADD_COUNTER', cardId: 'b1', counterType: '-1/-1', amount: 2 }
    ], 'player', {});
    expect(next.playerBattlefield).toHaveLength(0);
    expect(next.playerGraveyard.some(c => c.instanceId === 'b1')).toBe(true);
  });

  it('a healthy creature is untouched', () => {
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const state = baseState({ playerBattlefield: [bear] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield).toHaveLength(1);
    expect(next.logHistory.some(l => /\[SBA\]/.test(l))).toBe(false);
  });

  it('non-creature permanents are unaffected by 0 toughness', () => {
    const artifact = card('Ornithopter', {
      instanceId: 'o1', typeLine: 'Artifact Creature — Thopter',
      power: '0', toughness: '2', counters: { '-1/-1': 2 }
    });
    // It IS a creature so it dies; contrast with a pure artifact:
    const pureArt = card('Sol Ring', {
      instanceId: 'sr1', typeLine: 'Artifact', power: null, toughness: null
    });
    const state = baseState({ playerBattlefield: [artifact, pureArt] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield.find(c => c.instanceId === 'o1')).toBeUndefined();
    expect(next.playerBattlefield.find(c => c.instanceId === 'sr1')).toBeDefined();
  });
});
