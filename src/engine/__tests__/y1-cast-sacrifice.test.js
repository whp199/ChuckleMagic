// 0.4.2 Y1b — "As an additional cost to cast this spell, sacrifice a creature."
//
// 0.3.3 U2b built additional cast costs but taught the parser only `life` and
// `discard`, because a sacrifice needs a battlefield picker and there wasn't
// one at cast time. A compiled spell is all-or-nothing (architecture rule 9),
// so BOTH halves of Village Rites and Deadly Dispute fell to the enactor even
// though their draw/token payload compiled perfectly.
//
// The cost atom and the payment path both already existed — `parseCostAtoms`
// reads `sacrifice` for activated-ability costs, `candidatesFor` applies the
// printed filter, and `payNonManaCosts` emits MOVE_CARD so `dies` fires. This
// wires the two halves together rather than adding a third path.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { additionalCastCosts, compiledSpellEffects, toMutations } from '../abilities';
import { candidatesFor } from '../abilityCosts';

const spell = (name, rulesText, manaCost = '{B}') =>
  ({ name, typeLine: 'Instant', manaCost, rulesText, instanceId: `s_${name}` });

const villageRites = spell('Village Rites',
  'As an additional cost to cast this spell, sacrifice a creature.\nDraw two cards.');

const deadlyDispute = spell('Deadly Dispute',
  'As an additional cost to cast this spell, sacrifice an artifact or creature.\nDraw two cards and create a Treasure token.',
  '{1}{B}');

describe('Y1b — the cost is read', () => {
  it('reads "sacrifice a creature" as a chargeable cost', () => {
    expect(additionalCastCosts(villageRites)).toEqual([
      { kind: 'sacrifice', self: false, count: 1, filter: 'creature' }
    ]);
  });

  it('keeps the printed filter for a two-type cost', () => {
    const [cost] = additionalCastCosts(deadlyDispute);
    expect(cost.kind).toBe('sacrifice');
    expect(cost.filter).toBe('artifact or creature');
  });
});

describe('Y1b — the payload now reaches the compiled rung', () => {
  it('Village Rites draws two', () => {
    const muts = compiledSpellEffects(villageRites)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: villageRites }));
    expect(muts).toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 2 }]);
  });

  it('Deadly Dispute draws two and makes a Treasure', () => {
    const muts = compiledSpellEffects(deadlyDispute)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: deadlyDispute }));
    expect(muts.some(m => m.type === 'DRAW_CARDS' && m.amount === 2)).toBe(true);
    expect(muts.some(m => m.type === 'CREATE_TOKEN' && /Treasure/.test(m.subtype || m.name || ''))).toBe(true);
  });

  it('the cost is NOT also emitted as an effect — it is charged on the way to the stack', () => {
    const muts = compiledSpellEffects(villageRites)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: villageRites }));
    expect(muts.some(m => m.type === 'MOVE_CARD')).toBe(false);
  });
});

describe('Y1b — the picker is offered only legal sacrifices', () => {
  const state = {
    playerBattlefield: [
      { instanceId: 'p_bear', name: 'Grizzly Bears', typeLine: 'Creature — Bear' },
      { instanceId: 'p_sol', name: 'Sol Ring', typeLine: 'Artifact' },
      { instanceId: 'p_forest', name: 'Forest', typeLine: 'Basic Land — Forest' }
    ],
    playerHand: [], aiBattlefield: []
  };

  it('offers only creatures for "sacrifice a creature"', () => {
    const [atom] = additionalCastCosts(villageRites);
    const names = candidatesFor(state, 'player', atom, villageRites).map(c => c.name);
    expect(names).toEqual(['Grizzly Bears']);
  });

  it('offers artifacts as well for "an artifact or creature"', () => {
    const [atom] = additionalCastCosts(deadlyDispute);
    const names = candidatesFor(state, 'player', atom, deadlyDispute).map(c => c.name);
    expect(names).toContain('Grizzly Bears');
    expect(names).toContain('Sol Ring');
    expect(names).not.toContain('Forest');
  });
});
