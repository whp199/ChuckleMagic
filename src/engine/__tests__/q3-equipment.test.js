// 0.2.2 Q3 — Equipment: equip ability, attachment, detach-vs-die fork,
// statics grants, AI heuristic.

import { describe, it, expect } from 'vitest';
import {
  isEquipment, canEquip, attachEquipment,
  sweepOrphanedEquipment, equipForAi
} from '../equipment';
import { activatableAbilities, manaCostOf } from '../abilities';
import { computeStatics, staticsFor } from '../statics';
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

const sword = (over = {}) => card('Sword of Testing', {
  instanceId: 'eq1',
  typeLine: 'Artifact — Equipment',
  power: null, toughness: null,
  rulesText: 'Equipped creature gets +3/+3 and has trample. Equip {2}.',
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

describe('equipment identity & equip cost', () => {
  it('recognizes equipment from typeLine', () => {
    expect(isEquipment(sword())).toBe(true);
    expect(isEquipment(card('Bear'))).toBe(false);
  });

  // 0.3.0 R2: equip is an ordinary compiled ability now, not a bespoke parse.
  it('exposes Equip {N} through the ability compiler', () => {
    const [equip] = activatableAbilities(sword());
    expect(equip.keyword).toBe('equip');
    expect(manaCostOf(equip).generic).toBe(2);
    expect(equip.timing).toBe('sorcery');
    expect(activatableAbilities(card('Bear')).some(a => a.keyword === 'equip')).toBe(false);
  });

  it('canEquip requires an own creature', () => {
    const eq = sword();
    const bear = card('Bear', { instanceId: 'b1' });
    expect(canEquip(eq, bear, 'player', 'player')).toBe(true);
    expect(canEquip(eq, bear, 'player', 'ai')).toBe(false);
    expect(canEquip(eq, card('Sol Ring', { typeLine: 'Artifact' }), 'player', 'player')).toBe(false);
  });
});

describe('attach / detach / orphan sweep', () => {
  it('attachEquipment stamps host data', () => {
    const bear = card('Bear', { instanceId: 'b1' });
    const eq = attachEquipment(sword(), bear);
    expect(eq.attachedTo).toBe('b1');
    expect(eq.attachedToName).toBe('Bear');
  });

  it('equipment whose host died DETACHES and stays (unlike auras)', () => {
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const eq = attachEquipment(sword(), bear);
    const state = baseState({ playerBattlefield: [bear, eq] });
    // Kill the bear via -1/-1 counters (SBA). Five, not two: the SBA reads
    // stats THROUGH the statics layer now (CR 704.5f), so the sword's +3/+3
    // counts and an equipped 2/2 with two counters is a living 3/3 — this
    // test used to pass only because the old SBA ignored the equipment.
    const next = applyMutations(state, [
      { type: 'ADD_COUNTER', cardId: 'b1', counterType: '-1/-1', amount: 5 }
    ], 'player', {});
    // Bear is dead
    expect(next.playerBattlefield.find(c => c.instanceId === 'b1')).toBeUndefined();
    expect(next.playerGraveyard.some(c => c.instanceId === 'b1')).toBe(true);
    // Equipment survives, detached
    const survivor = next.playerBattlefield.find(c => c.instanceId === 'eq1');
    expect(survivor).toBeDefined();
    expect(survivor.attachedTo).toBeUndefined();
    expect(next.logHistory.some(l => /detaches/i.test(l))).toBe(true);
  });

  it('aura on the same dying host goes to the graveyard (fork preserved)', () => {
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const aura = card('Rancor', {
      instanceId: 'au1', typeLine: 'Enchantment — Aura', power: null, toughness: null,
      rulesText: 'Enchant creature. Enchanted creature gets +2/+0.',
      attachedTo: 'b1'
    });
    const state = baseState({ playerBattlefield: [bear, aura] });
    const next = applyMutations(state, [
      { type: 'ADD_COUNTER', cardId: 'b1', counterType: '-1/-1', amount: 2 }
    ], 'player', {});
    expect(next.playerBattlefield.find(c => c.instanceId === 'au1')).toBeUndefined();
    expect(next.playerGraveyard.some(c => c.instanceId === 'au1')).toBe(true);
  });

  it('sweepOrphanedEquipment returns the same state when hosts are intact', () => {
    const bear = card('Bear', { instanceId: 'b1' });
    const eq = attachEquipment(sword(), bear);
    const state = baseState({ playerBattlefield: [bear, eq] });
    const next = sweepOrphanedEquipment(state);
    expect(next).toBe(state);
  });
});

describe('equipment grants ride statics', () => {
  it('"Equipped creature gets +3/+3 and has trample" flows through computeStatics', () => {
    const bear = card('Grizzly Bears', { instanceId: 'b1', power: '2', toughness: '2' });
    const eq = attachEquipment(sword(), bear);
    const state = baseState({ playerBattlefield: [bear, eq] });
    const statics = computeStatics(state);
    const rec = staticsFor(statics, bear);
    expect(rec).toMatchObject({ powerDelta: 3, toughnessDelta: 3 });
    expect(rec.grantedKeywords).toContain('trample');
    expect(getStats(bear, rec)).toEqual({ power: 5, toughness: 5 });
  });

  it('an unattached equipment grants nothing', () => {
    const bear = card('Bear', { instanceId: 'b1' });
    const state = baseState({ playerBattlefield: [bear, sword()] });
    const statics = computeStatics(state);
    expect(staticsFor(statics, bear)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
  });
});

describe('equipForAi heuristic', () => {
  it('attaches the AI\'s unattached equipment to its highest-power creature', () => {
    const small = card('Llanowar Elves', { instanceId: 's1', power: '1', toughness: '1' });
    const big = card('Rumbling Baloth', { instanceId: 'b2', power: '4', toughness: '4' });
    const state = baseState({ aiBattlefield: [small, big, sword()] });
    const res = equipForAi(state);
    expect(res.equipped.host.instanceId).toBe('b2');
    const eq = res.state.aiBattlefield.find(c => c.instanceId === 'eq1');
    expect(eq.attachedTo).toBe('b2');
    expect(res.state.logHistory.some(l => /equips/i.test(l))).toBe(true);
  });

  it('no-ops without equipment or creatures', () => {
    const state = baseState({ aiBattlefield: [card('Bear', { instanceId: 'b1' })] });
    expect(equipForAi(state).equipped).toBeNull();
    const state2 = baseState({ aiBattlefield: [sword()] });
    expect(equipForAi(state2).equipped).toBeNull();
  });
});
