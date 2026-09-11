// Deck D — the mandatory mill-then-choose ("Mill five cards, then return a
// creature card from your graveyard to the battlefield": Incarnation Technique
// and its demonstrate copy, Tomb Fortress's activation) and the counters-sized
// mill of Out of the Tombs' upkeep. The mill lands first and the pick is made
// from the graveyard as it stands, so the milled cards are legal choices.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, compileAbilities, compiledSpellEffects, soleMillThenPick, decisionServedActivated, stackedEffectRequired, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import {
  fourSeatState, twoSeatState, human, top, spellItem, abilityItem,
  incarnation, tombFortress, outOfTheTombs, doublingSeason, creatureCard, legend, bear, basic, perm
} from './deckd.fixture';

const library = (owner) => [
  creatureCard(owner, 'l1', 'Top Beast', 6), basic(owner, 'l2', 'Swamp', 'B'), legend(owner, 'l3'),
  basic(owner, 'l4', 'Swamp', 'B'), creatureCard(owner, 'l5', 'Fifth Beast', 3), creatureCard(owner, 'l6', 'Sixth Beast', 9), basic(owner, 'l7', 'Swamp', 'B')
];
const names = (cards) => cards.map(c => c.name);

describe('the shape', () => {
  it('Incarnation Technique compiles to a mill and a non-targeted creature return, and is the mandatory pick shape', () => {
    const [ability] = compileAbilities(incarnation('ai2')).filter(a => a.kind === 'spell');
    expect(ability.effects.map(e => e.kind)).toEqual(['mill', 'reanimate']);
    expect(soleMillThenPick(ability)).toMatchObject({ pre: [{ kind: 'mill', amount: 5 }], picker: { kind: 'reanimate', filter: 'creature' } });
    expect(stackedEffectRequired(ability)).toBe(true);
    // The spell path reads the shape through compiledSpellEffects, demonstrate trigger set aside.
    const spells = compiledSpellEffects(incarnation('ai2'));
    expect(spells).toHaveLength(1);
    expect(soleMillThenPick(spells[0])).not.toBeNull();
  });

  it("Tomb Fortress's activation is the same shape behind its costs and sorcery timing", () => {
    const ability = compileAbilities(tombFortress('ai2')).find(a => a.kind === 'activated');
    expect(ability.costs.map(c => c.kind)).toEqual(['mana', 'tap', 'exileSelf']);
    expect(ability.timing).toBe('sorcery');
    expect(soleMillThenPick(ability)).toMatchObject({ pre: [{ kind: 'mill', amount: 4 }], picker: { kind: 'reanimate' } });
    expect(decisionServedActivated(ability)).toBe(true);
  });

  it('a targeted return, an optional return, or a return with no mill is not this shape', () => {
    expect(soleMillThenPick({ effects: parseEffectAtoms('Mill three cards, then return target creature card from your graveyard to the battlefield') })).toBeNull();
    expect(soleMillThenPick({ effects: [{ kind: 'mill', amount: 4 }, { kind: 'regrowth', filter: 'creature', optional: true, raw: 'you may return a creature card from your graveyard to your hand' }] })).toBeNull();
    expect(soleMillThenPick({ effects: parseEffectAtoms('Return a creature card from your graveyard to the battlefield') })).toBeNull();
  });
});

describe('an AI seat resolving Incarnation Technique', () => {
  it('mills five, then returns the highest-mana-value creature card among the graveyard as it stands', () => {
    const spell = incarnation('ai2');
    const s = fourSeatState({ ai2Library: library('ai2'), ai2Graveyard: [creatureCard('ai2', 'g1', 'Old Beast', 4)], stack: [spellItem(incarnation('ai2'), 'ai2')] });
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.handled).toBe(true);
    // Five milled: Top Beast, Swamp, Legend, Swamp, Fifth Beast. Sixth Beast (9) stays in the library.
    expect(names(res.state.ai2Library)).toEqual(['Sixth Beast', 'Swamp']);
    // The pick is from the graveyard AFTER the mill: Top Beast (6) beats Old Beast (4) and Fifth Beast (3).
    expect(names(res.state.ai2Battlefield)).toEqual(['Top Beast']);
    expect(names(res.state.ai2Graveyard).sort()).toEqual(['Fifth Beast', 'Incarnation Technique', 'Legend l3', 'Old Beast', 'Swamp', 'Swamp'].sort());
    expect(res.state.stack).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/"Incarnation Technique": AI2 returns "Top Beast" from its graveyard to the battlefield\./);
    expect(spell.name).toBe('Incarnation Technique');
  });

  it('with no creature card anywhere in the graveyard after the mill, it mills and says so', () => {
    const s = fourSeatState({ ai2Library: [basic('ai2', 'x1', 'Swamp', 'B'), basic('ai2', 'x2', 'Swamp', 'B')], stack: [spellItem(incarnation('ai2'), 'ai2')] });
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.state.ai2Library).toEqual([]);
    expect(res.state.ai2Battlefield).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/nothing in AI2's graveyard matches creature — nothing to return\./);
  });

  it('the demonstrate copy resolves through the same rung', () => {
    const copy = { ...incarnation('ai2'), instanceId: 'ai2_incarnation_copy', isCopy: true };
    const s = fourSeatState({ ai2Library: library('ai2'), stack: [spellItem(copy, 'ai2')] });
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.handled).toBe(true);
    expect(names(res.state.ai2Battlefield)).toEqual(['Top Beast']);
    expect(names(res.state.ai2Graveyard)).not.toContain('Incarnation Technique');
  });
});

describe('a human seat', () => {
  it('gets the may-gate request marked mandatory, the mill as its pre-mutation and the picker atom', () => {
    const s = human(fourSeatState({ playerLibrary: library('player'), stack: [spellItem(incarnation('player'), 'player')] }), 'player');
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.handled).toBe(true);
    expect(res.requests).toHaveLength(1);
    expect(res.requests[0]).toMatchObject({ type: 'mayGate', mandatory: true, sourceCardName: 'Incarnation Technique',
      preMutations: [{ type: 'MILL', controller: 'player', amount: 5 }], pickerAtom: { kind: 'reanimate', filter: 'creature' } });
    expect(res.state).toBeUndefined();
  });
});

describe("Tomb Fortress's activation", () => {
  it('mills four then returns a creature card; the exiled source is not needed', () => {
    const fortress = tombFortress('ai');
    const ability = compileAbilities(fortress).find(a => a.kind === 'activated');
    const s = twoSeatState({ aiExile: [fortress], aiLibrary: library('ai'), stack: [abilityItem(fortress, ability, 'ai')] });
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.handled).toBe(true);
    expect(names(res.state.aiLibrary)).toEqual(['Fifth Beast', 'Sixth Beast', 'Swamp']);
    expect(names(res.state.aiBattlefield)).toEqual(['Top Beast']);
    expect(names(res.state.aiExile)).toEqual(['Tomb Fortress']);
  });
});

describe("Out of the Tombs' upkeep", () => {
  it('parses as a counter placement and a counters-sized mill', () => {
    const upkeep = compileAbilities(outOfTheTombs('ai2')).find(a => a.kind === 'triggered');
    expect(upkeep.effects).toEqual([
      { kind: 'counter', amount: 2, counterType: 'eon', target: 'this enchantment', raw: 'put two eon counters on this enchantment, then mill cards equal to the number of eon counters on it' },
      { kind: 'mill', amountFromCounters: { counterType: 'eon' }, raw: 'mill cards equal to the number of eon counters on it' }
    ]);
    expect(upkeep.confidence).toBe('parsed');
  });

  it('puts two counters then mills two; the next upkeep four then four', () => {
    const lib = Array.from({ length: 8 }, (_, i) => basic('ai2', `s${i}`, 'Swamp', 'B'));
    let s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Library: lib });
    s = emitEvent(s, { type: 'upkeep', controller: 'ai2' }, {}).state;
    if (s.stack.length) s = resolveScriptedItem(s, top(s), {}).state;
    expect(s.ai2Battlefield[0].counters).toMatchObject({ eon: 2 });
    expect(s.ai2Library).toHaveLength(6);
    expect(s.ai2Graveyard).toHaveLength(2);
    s = emitEvent(s, { type: 'upkeep', controller: 'ai2' }, {}).state;
    if (s.stack.length) s = resolveScriptedItem(s, top(s), {}).state;
    expect(s.ai2Battlefield[0].counters).toMatchObject({ eon: 4 });
    expect(s.ai2Library).toHaveLength(2);
    expect(s.ai2Graveyard).toHaveLength(6);
  });

  it('reads the count AFTER Doubling Season doubled the placement: four counters, four milled', () => {
    const lib = Array.from({ length: 8 }, (_, i) => basic('ai2', `s${i}`, 'Swamp', 'B'));
    let s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2'), doublingSeason('ai2')], ai2Library: lib });
    s = emitEvent(s, { type: 'upkeep', controller: 'ai2' }, {}).state;
    if (s.stack.length) s = resolveScriptedItem(s, top(s), {}).state;
    expect(s.ai2Battlefield[0].counters).toMatchObject({ eon: 4 });
    expect(s.ai2Graveyard).toHaveLength(4);
  });

  it("does not trigger on an opponent's upkeep, and a source that left reads its last known count", () => {
    const lib = Array.from({ length: 4 }, (_, i) => basic('ai2', `s${i}`, 'Swamp', 'B'));
    const s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Library: lib });
    expect(emitEvent(s, { type: 'upkeep', controller: 'ai' }, {}).state.ai2Graveyard).toEqual([]);
    const tombs = { ...outOfTheTombs('ai2'), counters: { eon: 3 } };
    const gone = applyMutations({ ...s, ai2Battlefield: [] }, toMutations({ effects: parseEffectAtoms('mill cards equal to the number of eon counters on it') }, { controller: 'ai2', sourceCard: tombs, state: s }), 'ai2', {});
    expect(gone.ai2Graveyard).toHaveLength(3);
  });
});

describe('the two-seat regression', () => {
  it("the AI's Incarnation Technique returns the best creature at two seats", () => {
    const s = twoSeatState({ aiLibrary: library('ai'), stack: [spellItem(incarnation('ai'), 'ai')] });
    const res = resolveScriptedItem(s, top(s), {});
    expect(names(res.state.aiBattlefield)).toEqual(['Top Beast']);
    expect(bear).toBeTypeOf('function'); expect(perm).toBeTypeOf('function');
  });
});
