// 0.8.3 S15 — the beginning-of-combat event (Helm of the Host), the Enduring
// cycle's return as an enchantment, and clones that enter as a copy
// (Phyrexian Metamorph, Spark Double, Mockingbird, Callidus Assassin).

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, cloneShapeOf } from '../abilities';
import { applyMutations, enterBattlefield, cloneCandidates } from '../mutations';
import { phaseTriggerEventFor } from '../phases';
import { triggerEventOf } from '../abilityTriggers';
import { ownsStaticGrant } from '../statics';

const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false, owner: id.startsWith('ai') ? 'ai' : 'player', summoningSickness: false, ...over });
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, ...over
});

const HELM = "At the beginning of combat on your turn, create a token that's a copy of equipped creature, except the token isn't legendary if equipped creature is legendary. That token gains haste.\nEquip {5}";
const VITALITY = "Vigilance\nCreatures you control have \"{T}: Add one mana of any color.\"\nWhen Enduring Vitality dies, if it was a creature, return it to the battlefield under its owner's control. It's an enchantment. (It's not a creature.)";
const METAMORPH = "You may have Phyrexian Metamorph enter the battlefield as a copy of any artifact or creature on the battlefield, except it's an artifact in addition to its other types.";
const SPARK = "You may have Spark Double enter the battlefield as a copy of a creature or planeswalker you control, except it enters with an additional +1/+1 counter on it if it's a creature, it enters with an additional loyalty counter on it if it's a planeswalker, and it isn't legendary if that permanent is legendary.";
const MOCKINGBIRD = "Flying\nYou may have this creature enter as a copy of any creature on the battlefield with flying, except it's a Bird in addition to its other types.";
const CALLIDUS = "Polymorphine — You may have this creature enter tapped as a copy of another creature, except it's an Assassin in addition to its other types.";

describe('S15 — beginning of combat and Helm of the Host', () => {
  it('is a phase event the trigger map knows', () => {
    expect(phaseTriggerEventFor('beginCombat')).toBe('beginCombat');
    expect(triggerEventOf('At the beginning of combat on your turn')).toBe('beginCombat');
  });
  it('mints a non-legendary copy of the equipped creature with haste', () => {
    const helm = card('p_helm', 'Helm of the Host', 'Legendary Artifact — Equipment', HELM, { attachedTo: 'p_cmd' });
    const cmd = card('p_cmd', 'Lathril, Blade of the Elves', 'Legendary Creature — Elf Noble', 'Menace', { power: '2', toughness: '5' });
    const trig = compileAbilities(helm).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['tokenCopyOfHost', 'lastTokenKeywords']);
    expect(trig.confidence).toBe('parsed');
    const muts = toMutations(trig, { controller: 'player', sourceCard: helm, state: base({ playerBattlefield: [cmd, helm] }) });
    expect(muts).toEqual([expect.objectContaining({ type: 'CREATE_TOKEN', name: 'Lathril, Blade of the Elves', typeLine: 'Token Creature — Elf Noble' })]);
    expect(muts[0].grantedKeywords).toContain('haste');
    expect(muts[0].rulesText).not.toMatch(/Haste/);
  });
});

describe('S15 — the Enduring cycle', () => {
  it('returns as an enchantment once, and not again', () => {
    const vit = card('p_vit', 'Enduring Vitality', 'Enchantment Creature — Elk Glimmer', VITALITY, { power: '3', toughness: '3', manaCost: '{2}{G}', cmc: 3 });
    const trig = compileAbilities(vit).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['returnSelfAsEnchantment', 'noteEnchantment']);
    expect(trig.confidence).toBe('parsed');
    const s = base({ playerGraveyard: [vit] });
    const muts = toMutations(trig, { controller: 'player', sourceCard: vit, subject: vit, state: s });
    expect(muts).toEqual([expect.objectContaining({ type: 'RETURN_AS_ENCHANTMENT', cardId: 'p_vit', controller: 'player' })]);
    const after = applyMutations(s, muts, 'player', { tokensData: [] });
    expect(after.playerGraveyard).toEqual([]);
    const back = after.playerBattlefield.find(c => c.instanceId === 'p_vit');
    expect(back.typeLine).toBe('Enchantment'); // Glimmer is a creature type (CR 205.1a, 205.3m)
    // dying as an enchantment: "if it was a creature" fails, nothing returns
    expect(toMutations(trig, { controller: 'player', sourceCard: back, subject: back, state: base({ playerGraveyard: [back] }) })).toEqual([]);
  });
});

describe('S15 — clones', () => {
  it('reads the four printings and refuses the until-end-of-turn mirror', () => {
    expect(cloneShapeOf({ name: 'Phyrexian Metamorph', rulesText: METAMORPH })).toMatchObject({ filter: 'artifact or creature', scope: 'any', addTypes: ['Artifact'], nonLegendary: false });
    expect(cloneShapeOf({ name: 'Spark Double', rulesText: SPARK })).toMatchObject({ scope: 'own', extraCounter: '+1/+1', nonLegendary: true });
    expect(cloneShapeOf({ name: 'Mockingbird', rulesText: MOCKINGBIRD })).toMatchObject({ flyingOnly: true, addTypes: ['Bird'] });
    expect(cloneShapeOf({ name: 'Callidus Assassin', rulesText: CALLIDUS })).toMatchObject({ tapped: true, another: true, addTypes: ['Assassin'] });
    // 0.8.4 S16 taught the vocabulary the until-end-of-turn form (Cursed
    // Mirror), so the refusal this line pinned at 0.8.3 is now a shape; the
    // shape itself is pinned in zz-s16-next-end-step.test.js.
    expect(cloneShapeOf({ name: 'Cursed Mirror', rulesText: 'As this artifact enters, you may have it become a copy of any creature on the battlefield until end of turn, except it has haste.' })).toMatchObject({ untilEndOfTurn: true, keywords: ['haste'] });
    expect(ownsStaticGrant({ name: 'Phyrexian Metamorph', typeLine: 'Artifact Creature — Shapeshifter', rulesText: METAMORPH })).toBe(true);
    expect(compileAbilities({ name: 'Phyrexian Metamorph', typeLine: 'Artifact Creature — Shapeshifter', rulesText: METAMORPH })[0]).toMatchObject({ kind: 'static', confidence: 'exact' });
  });
  it('the AI enters as a copy of the best candidate, an artifact in addition', () => {
    const meta = card('ai_meta', 'Phyrexian Metamorph', 'Artifact Creature — Shapeshifter', METAMORPH, { power: '0', toughness: '0', manaCost: '{3}{U/P}', cmc: 4 });
    const s = base({ playerBattlefield: [card('p_titan', 'Grave Titan', 'Creature — Giant', 'Deathtouch', { power: '6', toughness: '6', cmc: 6, manaCost: '{4}{B}{B}' })], aiBattlefield: [card('ai_bear', 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 })] });
    expect(cloneCandidates(s, meta, 'ai', cloneShapeOf(meta)).map(c => c.name)).toEqual(['Grave Titan', 'Bear']);
    const after = enterBattlefield(s, meta, 'ai', { tokensData: [] });
    const entered = after.aiBattlefield.find(c => c.instanceId === 'ai_meta');
    expect(entered).toMatchObject({ name: 'Grave Titan', typeLine: 'Artifact Creature — Giant', power: '6', toughness: '6', rulesText: 'Deathtouch', cloneOf: 'Grave Titan' });
    expect(after.pendingCardPick).toBeFalsy();
  });
  it('the player is asked first; the pick or the cancel enters the card', () => {
    const meta = card('p_meta', 'Phyrexian Metamorph', 'Artifact Creature — Shapeshifter', METAMORPH, { power: '0', toughness: '0' });
    const s = base({ aiBattlefield: [card('ai_bear', 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 })] });
    const parked = enterBattlefield(s, meta, 'player', { tokensData: [] });
    expect(parked.playerBattlefield).toEqual([]);
    expect(parked.pendingCardPick).toMatchObject({ action: 'enterAsCopy', candidateIds: ['ai_bear'], min: 0 });
    const copied = applyMutations({ ...parked, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...parked.pendingCardPick.rider, copyOfId: 'ai_bear' }], 'player', { tokensData: [] });
    expect(copied.playerBattlefield.find(c => c.instanceId === 'p_meta')).toMatchObject({ name: 'Bear', typeLine: 'Artifact Creature — Bear' });
    // Cancel: it enters as itself — a 0/0, which the state-based actions
    // then bury, exactly as the printed card would be.
    const itself = applyMutations({ ...parked, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...parked.pendingCardPick.rider, copyOfId: null }], 'player', { tokensData: [] });
    expect(itself.logHistory.some(l => /enters as itself/.test(l))).toBe(true);
    expect(itself.playerGraveyard.find(c => c.instanceId === 'p_meta')).toMatchObject({ name: 'Phyrexian Metamorph' });
  });
  it('Spark Double is not legendary and carries the extra counter; Callidus enters tapped as an Assassin', () => {
    const spark = card('ai_spark', 'Spark Double', 'Creature — Illusion', SPARK, { power: '0', toughness: '0' });
    const s = base({ aiBattlefield: [card('ai_cmd', 'Lathril, Blade of the Elves', 'Legendary Creature — Elf Noble', 'Menace', { power: '2', toughness: '5', cmc: 4 })], playerBattlefield: [card('p_titan', 'Grave Titan', 'Creature — Giant', '', { power: '6', toughness: '6', cmc: 6 })] });
    const after = enterBattlefield(s, spark, 'ai', { tokensData: [] });
    const entered = after.aiBattlefield.find(c => c.instanceId === 'ai_spark');
    expect(entered).toMatchObject({ name: 'Lathril, Blade of the Elves', typeLine: 'Creature — Elf Noble' });
    expect(entered.counters['+1/+1']).toBe(1);
    const callidus = card('ai_cal', 'Callidus Assassin', 'Creature — Astartes Warrior', CALLIDUS, { power: '2', toughness: '2' });
    const s2 = base({ aiBattlefield: [card('ai_bear', 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 })] });
    const cal = enterBattlefield(s2, callidus, 'ai', { tokensData: [] }).aiBattlefield.find(c => c.instanceId === 'ai_cal');
    expect(cal).toMatchObject({ name: 'Bear', typeLine: 'Creature — Bear Assassin', tapped: true });
  });
});
