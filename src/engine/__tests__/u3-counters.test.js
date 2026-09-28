// 0.3.3 U3 — counterspells, generalised.
//
// The registry has had a counterspell entry since 0.2.x, but it is name-matched
// against a hard-coded list ('counterspell', 'cancel', 'deny', 'arcane denial').
// Negate — one of the most-played counters in the format — missed it, along
// with every other counter printed.
//
// The plan assumed this milestone needed a stack-targeting UI. It does not:
// castWithPayment already defaults a non-commander spell's target to the top of
// the stack, which is what a counterspell wants, and by the time mutations
// apply the counterspell itself has been popped — so "top of stack" IS the
// spell beneath it.
//
// The dangerous failure here is not countering nothing, it is countering the
// WRONG thing: a Negate that eats a creature spell is both illegal and nearly
// invisible in a log. Hence the weight on refusals below.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { matchEffect } from '../effects';

const spell = (name, rulesText, over = {}) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Instant',
  manaCost: '{1}{U}', cmc: 2, rulesText, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [],
  ...over
});

const stackItem = (id, name, typeLine, over = {}) => ({
  instanceId: id,
  card: { instanceId: `${id}_c`, name, typeLine, rulesText: '', owner: 'ai' },
  controller: 'ai', countered: false, ...over
});

const mutsFor = (card, targetId = null) =>
  compiledSpellEffects(card).flatMap(a =>
    toMutations(a, { controller: 'player', sourceCard: card, targetId }));

describe('the general counterspell template', () => {
  it('compiles Negate with its restriction', () => {
    const muts = mutsFor(spell('Negate', 'Counter target noncreature spell.'));
    expect(muts).toHaveLength(1);
    expect(muts[0]).toMatchObject({
      type: 'COUNTER_STACK_ITEM', filterText: 'noncreature spell'
    });
  });

  it('compiles the unrestricted form', () => {
    expect(mutsFor(spell('Cancel', 'Counter target spell.'))[0].filter).toEqual({ any: true });
  });

  it('compiles a type-restricted form', () => {
    expect(mutsFor(spell('Dispel', 'Counter target instant spell.'))[0].filter)
      .toEqual({ include: ['instant'] });
  });

  it("lets Dovin's Veto through — its uncounterable line is a property, not an effect", () => {
    // The applier honours "can't be countered" by reading the card's own text,
    // so that clause belongs to another rung. Before U3 it made the whole card
    // unparsed even though the counter half compiled perfectly.
    const veto = spell("Dovin's Veto", "This spell can't be countered.\nCounter target noncreature spell.");
    expect(mutsFor(veto)).toHaveLength(1);
    expect(mutsFor(veto)[0].filterText).toBe('noncreature spell');
  });

  it('the named registry entry still wins for Counterspell itself', () => {
    expect(matchEffect(spell('Counterspell', 'Counter target spell.'))?.id).toBe('counterspell');
  });
});

describe('what it refuses', () => {
  const refuses = (name, text) => expect(compiledSpellEffects(spell(name, text))).toEqual([]);

  it('"unless its controller pays" is the counter-unless-pay TAX now: a rung-only atom, never an inline counter', () => {
    // Until the EDHREC counter-tax checkpoint this wording refused (the
    // intervention UI was the only asker). engine/counterTax.js asks the
    // target's controller now — a pay-gate for a human, a mana solve for an
    // AI seat — so the compiled shape is the tax atom and toMutations emits
    // nothing for it.
    for (const [name, text, cost] of [['Mana Leak', 'Counter target spell unless its controller pays {3}.', '{3}'], ['Rhystic-ish', 'Counter target spell unless its controller pays {1}.', '{1}']]) {
      const card = { instanceId: `u3_${name}`, owner: 'player', name, typeLine: 'Instant', manaCost: '{1}{U}', cmc: 2, rulesText: text };
      const effects = compiledSpellEffects(card);
      expect(effects).toHaveLength(1);
      expect(effects[0].effects).toMatchObject([{ kind: 'counterUnlessPay', filter: { any: true }, manaCost: cost }]);
      expect(toMutations(effects[0], { controller: 'player', sourceCard: card, targetId: 'x', state: null })).toEqual([]);
    }
  });

  it('refuses a restriction it does not know', () => {
    // ("Counter target multicolored spell." is read since EDHREC cluster 130 —
    // Null Elemental Blast, edhrec-modal-130; "… with mana value 3 or less"
    // since cluster 177 — Disdainful Stroke's bound, edhrec-spells-177.)
    refuses('Weirder', 'Counter target spell with a single target.');
  });

  // Swan Song was refused when U3 shipped: its token belongs to the COUNTERED
  // spell's controller, which toMutations had no way to name. 0.3.4 V3 taught
  // it "Its controller <effect>", so it resolves now — the assertion moved to
  // v3-counter-riders rather than being deleted, so the transition is on the
  // record.

  // Mana Drain's delayed mana now has a server; the end-to-end regression
  // lives in mana-drain.test.js. Other delayed shapes still refuse whole.

  // Dispatch was refused when U3 shipped — its metalcraft condition was
  // unreadable. U4 taught the compiler board conditionals, so it now resolves;
  // the assertion moved to u4-conditionals rather than being deleted, so the
  // transition is on the record.

  it('refuses Chaos Warp', () => {
    refuses('Chaos Warp',
      "The owner of target permanent shuffles it into their library, then reveals the top card of their library. If it's a permanent card, they put it onto the battlefield.");
  });
});

describe('applying a counter', () => {
  it('with no target id, counters the spell beneath it', () => {
    // The counterspell has already been popped by resolution, so the top of
    // the stack is its target.
    const state = baseState({ stack: [stackItem('stk_a', 'Divination', 'Sorcery')] });
    const res = applyMutations(state, [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { any: true }, filterText: 'spell' }
    ], 'player', {});

    expect(res.stack).toHaveLength(0);
    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.logHistory.some(l => /"Divination" is countered/.test(l))).toBe(true);
  });

  it('honours an explicit target id', () => {
    const state = baseState({
      stack: [stackItem('stk_a', 'Divination', 'Sorcery'), stackItem('stk_b', 'Shock', 'Instant')]
    });
    const res = applyMutations(state, [
      { type: 'COUNTER_STACK_ITEM', stackItemId: 'stk_a', filter: { any: true } }
    ], 'player', {});

    expect(res.stack.find(s => s.instanceId === 'stk_a')).toBeUndefined();
    expect(res.aiGraveyard.map(c=>c.name)).toEqual(['Divination']);
    expect(res.stack.find(s => s.instanceId === 'stk_b').countered).toBe(false);
  });

  it('REFUSES to counter a creature spell with Negate', () => {
    // The failure that matters: countering the wrong spell is illegal and
    // nearly invisible in a game log.
    const state = baseState({ stack: [stackItem('stk_a', 'Grizzly Bears', 'Creature — Bear')] });
    const res = applyMutations(state, [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { exclude: ['creature'] }, filterText: 'noncreature spell' }
    ], 'player', {});

    expect(res.stack[0].countered).toBe(false);
    expect(res.logHistory.some(l => /not a legal target/.test(l))).toBe(true);
  });

  it('lets Negate hit a noncreature spell', () => {
    const state = baseState({ stack: [stackItem('stk_a', 'Divination', 'Sorcery')] });
    const res = applyMutations(state, [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { exclude: ['creature'] } }
    ], 'player', {});
    expect(res.stack).toHaveLength(0);
    expect(res.aiGraveyard).toHaveLength(1);
  });

  it('a type-restricted counter misses the wrong type', () => {
    const state = baseState({ stack: [stackItem('stk_a', 'Divination', 'Sorcery')] });
    const res = applyMutations(state, [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { include: ['instant'] }, filterText: 'instant spell' }
    ], 'player', {});
    expect(res.stack[0].countered).toBe(false);
  });

  it('a spell counter cannot hit an ability on the stack', () => {
    const ability = stackItem('stk_ab', 'Some Ability', 'Activated Ability');
    ability.card.isAbility = true;
    const res = applyMutations(baseState({ stack: [ability] }), [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { exclude: ['creature'] }, filterText: 'noncreature spell' }
    ], 'player', {});
    expect(res.stack[0].countered).toBe(false);
  });

  it('respects "can\'t be countered" on the target', () => {
    const item = stackItem('stk_a', 'Carnage Tyrant', 'Creature — Dinosaur');
    item.card.rulesText = "This spell can't be countered.\nTrample, hexproof";
    const res = applyMutations(baseState({ stack: [item] }), [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { any: true } }
    ], 'player', {});

    expect(res.stack[0].countered).toBe(false);
    expect(res.logHistory.some(l => /can't be countered/.test(l))).toBe(true);
  });

  it('says so when there is nothing to counter', () => {
    const res = applyMutations(baseState(), [
      { type: 'COUNTER_STACK_ITEM', stackItemId: null, filter: { any: true } }
    ], 'player', {});
    expect(res.logHistory.some(l => /no longer on the stack/.test(l))).toBe(true);
  });
});

describe('the compiled counter reaches the applier intact', () => {
  it('Negate countering a Sorcery, end to end', () => {
    const negate = spell('Negate', 'Counter target noncreature spell.');
    const state = baseState({ stack: [stackItem('stk_a', 'Divination', 'Sorcery')] });
    const res = applyMutations(state, mutsFor(negate), 'player', {});
    expect(res.stack).toHaveLength(0);
    expect(res.aiGraveyard).toHaveLength(1);
  });

  it('Negate pointed at a creature spell does nothing at all', () => {
    const negate = spell('Negate', 'Counter target noncreature spell.');
    const state = baseState({ stack: [stackItem('stk_a', 'Grizzly Bears', 'Creature — Bear')] });
    const res = applyMutations(state, mutsFor(negate), 'player', {});
    expect(res.stack[0].countered).toBe(false);
  });
});
