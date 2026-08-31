// 0.6.0 E7 — triggers that TARGET. A compiled trigger with a targeted atom
// cannot resolve inline (nothing there can ask), so it stacks; the resolution
// rung aims it — the player through the existing click flow (targetCardId on
// the item), the AI by picking the first legal target on the opponent's side.
// "Up to one" / "you may" make declining a real answer.
//
// Player-targets and subject-power amounts (Bloodgift Demon, Terror of the
// Peaks, Flayer of the Hatebound) are E7b — declared, not silently dropped.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, parseTokenSpec, triggerTargetSpec, hasTargetedEffect } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

const NOXIOUS_TEXT = 'Menace\nWhen this creature enters, you may destroy another target creature. If a creature is destroyed this way, you gain life equal to its toughness.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e7_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const noxiousItem = (controller, over = {}) => {
  const original = card('Noxious Gearhulk', 'Artifact Creature — Construct', NOXIOUS_TEXT,
    { power: 5, toughness: 4, owner: controller });
  return {
    instanceId: 'e7_trig1',
    card: {
      name: 'Noxious Gearhulk Trigger', typeLine: 'Triggered Ability',
      rulesText: NOXIOUS_TEXT, instanceId: 'e7_trig1_c', isTrigger: true,
      originalCard: original
    },
    controller,
    targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType: 'etb', subjectName: original.name, payload: null },
    ...over
  };
};

describe('E7 — the compiled shape', () => {
  it('Noxious compiles fully: an optional targeted destroy plus the toughness rider', () => {
    const abilities = compileAbilities(card('Noxious Gearhulk', 'Artifact Creature — Construct', NOXIOUS_TEXT));
    const trig = abilities.find(a => a.kind === 'triggered');
    expect(trig).toBeTruthy();
    expect((trig.effects || []).some(e => e.kind === 'unparsed')).toBe(false);
    expect(hasTargetedEffect(trig)).toBe(true);
    const spec = triggerTargetSpec(trig);
    expect(spec).toBeTruthy();
    expect(spec.optional).toBe(true);
  });

  it('a targeted trigger never emits INLINE (it must stack and be aimed)', () => {
    const nox = card('Noxious Gearhulk', 'Artifact Creature — Construct', NOXIOUS_TEXT);
    const muts = compiledTriggerMutations(nox, 'etb', {
      controller: 'player', subjectController: 'player', subject: nox, state: baseState()
    });
    expect(muts).toEqual([]);
  });
});

describe('E7 — resolution with a target', () => {
  it('destroys the chosen creature and gains its toughness', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2, owner: 'ai', instanceId: 'e7_bear1' });
    const item = noxiousItem('player', { targetCardId: 'e7_bear1' });
    const state = baseState({ aiBattlefield: [bear], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield).toHaveLength(0);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(res.state.playerLife).toBe(42);   // +2, the Bear's toughness
  });

  it('the AI aims its own trigger at the player\'s creature unprompted', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2, owner: 'player', instanceId: 'e7_bear2' });
    const item = noxiousItem('ai');
    const state = baseState({ playerBattlefield: [bear], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield).toHaveLength(0);
    expect(res.state.aiLife).toBe(42);
  });

  it('an Esc-declined optional target resolves as "declined", not as enactor fall-through', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2, owner: 'ai', instanceId: 'e7_bear3' });
    const item = noxiousItem('player');
    const state = baseState({ aiBattlefield: [bear], stack: [item] });
    const res = resolveScriptedItem(state, item, { skipTargeting: true });
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield).toHaveLength(1);   // nothing destroyed
    expect(res.state.playerLife).toBe(40);             // no gain
    expect(res.state.logHistory.join('\n')).toMatch(/declined/);
  });

  it('a player item without a target defers to the ask-flow (handled: false)', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai', instanceId: 'e7_bear4' });
    const item = noxiousItem('player');
    const state = baseState({ aiBattlefield: [bear], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(false);
  });
});

describe('E7 — the tapped Powerstone (Cityscape Leveler\'s rider vocabulary)', () => {
  it('parses "create a tapped Powerstone token"', () => {
    expect(parseTokenSpec('create a tapped Powerstone token')).toMatchObject({
      subtype: 'Powerstone', tapped: true
    });
  });

  it('the Hero of Bladehold rider form still refuses', () => {
    expect(parseTokenSpec('create two 1/1 white Soldier creature tokens that are tapped and attacking')).toBeNull();
  });

  it('the token enters tapped and its mana is restricted text the B3 parser reads', () => {
    const spec = parseTokenSpec('create a tapped Powerstone token');
    const next = applyMutations(baseState(), [{
      type: 'CREATE_TOKEN', controller: 'player', tapped: spec.tapped,
      name: `${spec.subtype} Token`, typeLine: spec.typeLine, rulesText: spec.rulesText,
      power: spec.power, toughness: spec.toughness, amount: 1, custom: true
    }], 'player', {});
    const token = next.playerBattlefield[0];
    expect(token.tapped).toBe(true);
    expect(token.rulesText).toMatch(/can't be spent to cast a nonartifact spell/);
  });
});
