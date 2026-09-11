// EDHREC top-1000 — the counter-unless-pay TAX: "Counter target <spell>
// unless its controller pays {N}" (Spell Pierce, Flusterstorm's counter, Mana
// Leak), plus two counter vocabulary gaps beside it: "spell with mana value
// 1" (Mental Misstep) and Force of Negation's "exile it instead" rider.
//
// The tax is a decision of the TARGET's controller: a human is asked through
// the pay-gate (pay from their own pool and lands, or let the spell be
// countered); an AI seat pays when its untapped sources can and lets the
// counter land when they cannot. Every oracle string below is real Scryfall
// text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, toMutations } from '../abilities';
import { matchesCounterFilter, counterTargetSpec } from '../counterTargets';
import { soleCounterUnlessPay } from '../counterTax';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import '../abilityTriggers';
import {
  twoSeatState, fourSeatState, human, bear, spellItem, triggerItem, accursedMarauder,
  spellPierce, flusterstorm, mentalMisstep, forceOfNegation, manaLeak, murder, giantGrowth, rhythm, islandLand
} from './deckd.fixture';

const names = (cards) => (cards || []).map(c => c.name).sort();
const onStack = (s, name) => (s.stack || []).some(i => i.card.name === name);
const pool = (u = 0, c = 0) => ({ W: 0, U: u, B: 0, R: 0, G: 0, C: c });

describe('the compiler', () => {
  it('reads the tax as a rung-only atom with its filter and cost, and the plain counter beside it', () => {
    const pierce = compiledSpellEffects(spellPierce('player'));
    expect(pierce).toHaveLength(1);
    expect(pierce[0].effects).toMatchObject([{ kind: 'counterUnlessPay', filter: { exclude: ['creature'] }, filterText: 'noncreature spell', manaCost: '{2}' }]);
    expect(soleCounterUnlessPay(pierce)).toMatchObject({ manaCost: '{2}' });
    expect(soleCounterUnlessPay(compiledSpellEffects(manaLeak('player')))).toMatchObject({ filter: { any: true }, manaCost: '{3}' });
    // Flusterstorm's counter row reads; its storm line is another shape and refuses the card whole for now.
    expect(soleCounterUnlessPay(compiledSpellEffects(flusterstorm('player')))?.manaCost ?? null).toBe(compiledSpellEffects(flusterstorm('player')).length === 1 ? '{1}' : null);
    // The tax never emits a counter inline: the target's controller decides.
    expect(toMutations(pierce[0], { controller: 'player', sourceCard: spellPierce('player'), state: twoSeatState(), targetId: 'x' })).toEqual([]);
  });

  it("reads Mental Misstep's mana-value filter and Force of Negation's exile rider as one counter each", () => {
    const misstep = compiledSpellEffects(mentalMisstep('player'));
    expect(misstep[0].effects).toMatchObject([{ kind: 'counterSpell', filter: { any: true, mvExact: 1 } }]);
    const fon = compiledSpellEffects(forceOfNegation('player'));
    expect(fon).toHaveLength(1);
    expect(fon[0].effects).toMatchObject([{ kind: 'counterSpell', filter: { exclude: ['creature'] }, exileInstead: true }]);
    expect(counterTargetSpec(fon[0])).toMatchObject({ zone: 'stack' });
  });

  it('the tax aims at the stack like a counterspell, through the same filter', () => {
    // The cast path composes a counter's stack spec through counterTargetSpec.
    const spec = counterTargetSpec(compiledSpellEffects(spellPierce('player'))[0]);
    expect(spec).toMatchObject({ zone: 'stack', hint: 'noncreature spell', counterFilter: { exclude: ['creature'] } });
    const s = twoSeatState();
    expect(spec.legal(spellItem(giantGrowth('ai'), 'ai'), null, s)).toBe(true);
    expect(spec.legal(spellItem(bear('ai', 'cast'), 'ai'), null, s)).toBe(false);
    const one = spellItem(giantGrowth('ai'), 'ai'), three = spellItem(murder('ai'), 'ai');
    expect(matchesCounterFilter(one, { any: true, mvExact: 1 })).toBe(true);
    expect(matchesCounterFilter(three, { any: true, mvExact: 1 })).toBe(false);
  });
});

describe('the rung, an AI payer', () => {
  it('pays when its untapped sources can, tapping them, and the spell stays', () => {
    const growth = spellItem(giantGrowth('ai'), 'ai', { targetCardId: 'ai_a1' });
    const pierce = spellItem(spellPierce('player'), 'player', { targetCardId: growth.instanceId });
    const s = twoSeatState({ aiBattlefield: [bear('ai', 'a1'), islandLand('ai', 'i1'), islandLand('ai', 'i2')], stack: [growth, pierce] });
    const res = resolveScriptedItem(s, pierce, {});
    expect(res.handled).toBe(true);
    expect(onStack(res.state, 'Giant Growth')).toBe(true);
    expect(res.state.aiBattlefield.filter(c => c.name === 'Island' && c.tapped)).toHaveLength(2);
    expect(names(res.state.playerGraveyard)).toEqual(['Spell Pierce']);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Tax\] "Spell Pierce": AI pays \{2\} — "Giant Growth" is not countered\./);
  });

  it('lets the counter land when it cannot pay', () => {
    const growth = spellItem(giantGrowth('ai'), 'ai', { targetCardId: 'ai_a1' });
    const pierce = spellItem(spellPierce('player'), 'player', { targetCardId: growth.instanceId });
    const s = twoSeatState({ aiBattlefield: [bear('ai', 'a1'), islandLand('ai', 'i1')], stack: [growth, pierce] });
    const res = resolveScriptedItem(s, pierce, {});
    expect(onStack(res.state, 'Giant Growth')).toBe(false);
    expect(names(res.state.aiGraveyard)).toEqual(['Giant Growth']);
    expect(names(res.state.playerGraveyard)).toEqual(['Spell Pierce']);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Tax\] "Spell Pierce": AI cannot pay \{2\} — "Giant Growth" is countered\./);
  });

  it('pays from a floating pool too, and Mana Leak asks for {3}', () => {
    const growth = spellItem(giantGrowth('ai'), 'ai', { targetCardId: 'ai_a1' });
    const leak = spellItem(manaLeak('player'), 'player', { targetCardId: growth.instanceId });
    const s = twoSeatState({ aiBattlefield: [bear('ai', 'a1')], aiManaPool: pool(0, 3), stack: [growth, leak] });
    const res = resolveScriptedItem(s, leak, {});
    expect(onStack(res.state, 'Giant Growth')).toBe(true);
    expect(res.state.aiManaPool.C).toBe(0);
  });

  it('a target the filter does not admit, a shielded target, and a target that left the stack', () => {
    const creature = spellItem(bear('ai', 'cast'), 'ai');
    const pierce = spellItem(spellPierce('player'), 'player', { targetCardId: creature.instanceId });
    const wrongType = resolveScriptedItem(twoSeatState({ stack: [creature, pierce] }), pierce, {});
    expect(onStack(wrongType.state, 'Bear cast')).toBe(true);
    expect(wrongType.state.logHistory.join('\n')).toMatch(/not a legal target for "Spell Pierce"/);
    const growth = spellItem(giantGrowth('ai'), 'ai', { targetCardId: 'ai_a1' });
    const pierce2 = spellItem(spellPierce('player'), 'player', { targetCardId: growth.instanceId });
    const shielded = resolveScriptedItem(twoSeatState({ aiBattlefield: [bear('ai', 'a1'), rhythm('ai', { rulesText: "Spells you control can't be countered." })], stack: [growth, pierce2] }), pierce2, {});
    expect(onStack(shielded.state, 'Giant Growth')).toBe(true);
    expect(shielded.state.logHistory.join('\n')).toMatch(/can't be countered/);
    const gone = spellItem(spellPierce('player'), 'player', { targetCardId: 'nope' });
    const fizzled = resolveScriptedItem(twoSeatState({ stack: [gone] }), gone, {});
    expect(fizzled.state.stack).toEqual([]);
    expect(names(fizzled.state.playerGraveyard)).toEqual(['Spell Pierce']);
  });
});

describe('the rung, a human payer', () => {
  it('asks through the pay-gate, with the counter as the decline', () => {
    const growth = spellItem(giantGrowth('player'), 'player', { targetCardId: 'player_b1' });
    const pierce = spellItem(spellPierce('ai'), 'ai', { targetCardId: growth.instanceId });
    const s = human(twoSeatState({ playerBattlefield: [bear('player', 'b1'), islandLand('player', 'i1'), islandLand('player', 'i2')], stack: [growth, pierce] }), 'player');
    const res = resolveScriptedItem(s, pierce, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req).toMatchObject({ type: 'payGate', sourceCardName: 'Spell Pierce', manaCost: '{2}', costLabel: 'pay {2}' });
    expect(req.declineMutations).toMatchObject([{ type: 'COUNTER_STACK_ITEM', stackItemId: growth.instanceId }]);
    // The decline, applied as the table applies it, counters the spell.
    const declined = applyMutations({ ...s, stack: [growth] }, req.declineMutations, 'player', { resolvingCard: pierce.card });
    expect(onStack(declined, 'Giant Growth')).toBe(false);
    expect(names(declined.playerGraveyard)).toEqual(['Giant Growth']);
  });
});

describe('the counters beside the tax', () => {
  it("Mental Misstep counters a one-drop and nothing bigger; Force of Negation exiles what it counters", () => {
    const one = spellItem(giantGrowth('ai'), 'ai', { targetCardId: 'ai_a1' });
    const misstep = spellItem(mentalMisstep('player'), 'player', { targetCardId: one.instanceId });
    const hit = resolveScriptedItem(twoSeatState({ aiBattlefield: [bear('ai', 'a1')], stack: [one, misstep] }), misstep, {});
    expect(onStack(hit.state, 'Giant Growth')).toBe(false);
    const three = spellItem(murder('ai'), 'ai', { targetCardId: 'player_b1' });
    const misstep2 = spellItem(mentalMisstep('player'), 'player', { targetCardId: three.instanceId });
    const miss = resolveScriptedItem(twoSeatState({ playerBattlefield: [bear('player', 'b1')], stack: [three, misstep2] }), misstep2, {});
    expect(onStack(miss.state, 'Murder')).toBe(true);
    const fon = spellItem(forceOfNegation('player'), 'player', { targetCardId: three.instanceId });
    const exiled = resolveScriptedItem(twoSeatState({ playerBattlefield: [bear('player', 'b1')], stack: [three, fon] }), fon, {});
    expect(onStack(exiled.state, 'Murder')).toBe(false);
    expect(names(exiled.state.aiExile)).toEqual(['Murder']);
    expect(exiled.state.aiGraveyard).toEqual([]);
    expect(exiled.state.logHistory.join('\n')).toMatch(/"Murder" is countered and leaves the stack for exile\./);
  });
});

describe('four seats', () => {
  it("the payer is the target's controller, whoever cast the counter", () => {
    const growth = spellItem(giantGrowth('ai3'), 'ai3', { targetCardId: 'ai3_c' });
    const pierce = spellItem(spellPierce('ai'), 'ai', { targetCardId: growth.instanceId });
    const s = fourSeatState({ ai3Battlefield: [bear('ai3', 'c'), islandLand('ai3', 'i1'), islandLand('ai3', 'i2')], aiBattlefield: [islandLand('ai', 'x1'), islandLand('ai', 'x2')], stack: [growth, pierce] });
    const res = resolveScriptedItem(s, pierce, {});
    expect(onStack(res.state, 'Giant Growth')).toBe(true);
    expect(res.state.ai3Battlefield.filter(c => c.tapped)).toHaveLength(2);
    expect(res.state.aiBattlefield.filter(c => c.tapped)).toHaveLength(0);
    expect(names(res.state.aiGraveyard)).toEqual(['Spell Pierce']);
  });

  it('an ability on the stack is never a spell the tax can counter', () => {
    const trig = triggerItem(accursedMarauder('ai3'), { effectText: 'x', raw: 'x' }, 'ai3', 'etb');
    expect(counterTargetSpec(compiledSpellEffects(spellPierce('ai'))[0]).legal(trig, null, fourSeatState())).toBe(false);
  });
});
