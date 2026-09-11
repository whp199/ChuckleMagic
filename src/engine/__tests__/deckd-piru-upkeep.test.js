// Deck D — Piru, the Volatile's upkeep ransom: "At the beginning of your
// upkeep, sacrifice Piru unless you pay {R}{W}{B}." The pay-gate's mirror
// image, served by its own resolution rung: the player gets the pay-gate
// prompt with the sacrifice as its decline arm; an AI seat pays whenever it
// can; an unpaid Piru is sacrificed through MOVE_CARD, so `dies` fires and
// the death trigger stacks.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, compileAbilities, stackedEffectRequired, decisionServedTrigger, soleSacrificeUnlessPay, ransomNamesSource } from '../abilities';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { fourSeatState, twoSeatState, human, piru, bear, basic, perm, top, PIRU_TEXT } from './deckd.fixture';

const RANSOM = 'sacrifice Piru unless you pay {R}{W}{B}';
const upkeepOf = (state, seat) => emitEvent(state, { type: 'upkeep', controller: seat }, {}).state;
const ransomAbility = (card) => compileAbilities(card).find(a => /upkeep/i.test(a.trigger || ''));

describe('the clause', () => {
  it('parses as the rung-only ransom atom, naming its subject and its price', () => {
    expect(parseEffectAtoms(RANSOM)).toEqual([{ kind: 'sacrificeUnlessPay', nameRef: 'Piru', manaCost: '{R}{W}{B}', raw: RANSOM }]);
    expect(parseEffectAtoms('sacrifice this creature unless you pay {2}')[0]).toMatchObject({ kind: 'sacrificeUnlessPay', nameRef: 'this creature', manaCost: '{2}' });
  });

  it("is Piru's own: the subject must name the source", () => {
    const p = piru('ai2');
    expect(ransomNamesSource('Piru', p)).toBe(true);
    expect(ransomNamesSource('Piru, the Volatile', p)).toBe(true);
    expect(ransomNamesSource('it', p)).toBe(true);
    expect(ransomNamesSource('this creature', p)).toBe(true);
    expect(ransomNamesSource('Nicol Bolas', p)).toBe(false);
    const ability = ransomAbility(p);
    expect(soleSacrificeUnlessPay(ability)).toEqual({ nameRef: 'Piru', manaCost: '{R}{W}{B}' });
    expect(decisionServedTrigger(ability)).toBe(true);
    expect(stackedEffectRequired(ability)).toBe(true);
  });

  it('a clause ransoming some OTHER permanent re-reads as unparsed and is claimed by nobody', () => {
    const other = perm('ai2', 'other', 'Some Other Dragon', 'Creature — Dragon', { rulesText: 'At the beginning of your upkeep, sacrifice Piru unless you pay {R}{W}{B}.' });
    const ability = ransomAbility(other);
    expect(ability.effects).toEqual([{ kind: 'unparsed', raw: RANSOM }]);
    expect(ability.confidence).toBe('unparsed');
    expect(soleSacrificeUnlessPay(ability)).toBeNull();
    expect(decisionServedTrigger(ability)).toBe(false);
  });
});

describe('the trigger', () => {
  it("stacks on its controller's upkeep only", () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2')] });
    expect(upkeepOf(s, 'ai').stack).toEqual([]);
    const mine = upkeepOf(s, 'ai2');
    expect(mine.stack.map(i => [i.card.name, i.controller, i.card.ability.effects[0].kind]))
      .toEqual([['Piru, the Volatile Upkeep Trigger', 'ai2', 'sacrificeUnlessPay']]);
  });
});

describe('an AI seat', () => {
  it('pays from its pool when it can, and Piru stays', () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2')], ai2ManaPool: { W: 1, U: 0, B: 1, R: 1, G: 1, C: 0 } });
    const stacked = upkeepOf(s, 'ai2');
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.handled).toBe(true);
    expect(res.state.ai2ManaPool).toMatchObject({ W: 0, B: 0, R: 0, G: 1 });
    expect(res.state.ai2Battlefield.map(c => c.name)).toEqual(['Piru, the Volatile']);
    expect(res.state.stack).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Upkeep\] "Piru, the Volatile": AI2 pays \{R\}\{W\}\{B\} — it stays\./);
  });

  it('taps its lands to pay when the pool is empty', () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2'), basic('ai2', 'm', 'Mountain', 'R'), basic('ai2', 'p', 'Plains', 'W'), basic('ai2', 's', 'Swamp', 'B'), basic('ai2', 'f', 'Forest', 'G')] });
    const stacked = upkeepOf(s, 'ai2');
    const res = resolveScriptedItem(stacked, top(stacked), {});
    const tapped = res.state.ai2Battlefield.filter(c => c.tapped).map(c => c.name).sort();
    expect(tapped).toEqual(['Mountain', 'Plains', 'Swamp']);
    expect(res.state.ai2Battlefield.map(c => c.name)).toContain('Piru, the Volatile');
    expect(res.state.ai2Graveyard).toEqual([]);
  });

  it('sacrifices Piru when it cannot pay — through MOVE_CARD, so the death trigger stacks', () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2'), bear('ai2')], aiBattlefield: [bear('ai')] });
    const stacked = upkeepOf(s, 'ai2');
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.handled).toBe(true);
    expect(res.state.ai2Graveyard.map(c => c.name)).toEqual(['Piru, the Volatile']);
    expect(res.state.stack.map(i => [i.card.name, i.controller])).toEqual([['Piru, the Volatile Death Trigger', 'ai2']]);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Upkeep\] "Piru, the Volatile": AI2 cannot pay \{R\}\{W\}\{B\} — sacrificed\./);
    // …and the death trigger is the sweep, with Piru's last known lifelink.
    const swept = resolveScriptedItem(res.state, top(res.state), {}).state;
    expect(swept.ai2Battlefield).toEqual([]);
    expect(swept.aiBattlefield).toEqual([]);
    expect(swept.ai2Life).toBe(54);
  });

  it('a Piru that left before the trigger resolved is nothing to sacrifice and nothing to pay for', () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2')], ai2ManaPool: { W: 1, U: 0, B: 1, R: 1, G: 0, C: 0 } });
    const stacked = upkeepOf(s, 'ai2');
    const gone = applyMutations(stacked, [{ type: 'MOVE_CARD', cardId: 'ai2_piru', to: 'exile' }], 'ai2', {});
    const res = resolveScriptedItem(gone, top(gone), {});
    expect(res.handled).toBe(true);
    expect(res.state.ai2ManaPool).toMatchObject({ W: 1, B: 1, R: 1 });
    expect(res.state.ai2Exile.map(c => c.name)).toEqual(['Piru, the Volatile']);
    expect(res.state.stack).toEqual([]);
    expect(res.state.logHistory.at(-1)).toMatch(/no longer on the battlefield under AI2's control — nothing to sacrifice, nothing to pay\./);
  });

  it('a Piru that changed hands before resolution is not this controller\'s to sacrifice', () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2')], ai2ManaPool: { W: 1, U: 0, B: 1, R: 1, G: 0, C: 0 } });
    const stacked = upkeepOf(s, 'ai2');
    const stolen = { ...stacked, ai2Battlefield: [], aiBattlefield: [...stacked.ai2Battlefield] };
    const res = resolveScriptedItem(stolen, top(stolen), {});
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Piru, the Volatile']);
    expect(res.state.ai2ManaPool).toMatchObject({ W: 1, B: 1, R: 1 });
  });

  it('a token copy of Piru is ransomed by name exactly like the card', () => {
    const copy = piru('ai2', { instanceId: 'ai2_piru_copy', isToken: true });
    const s = fourSeatState({ ai2Battlefield: [copy] });
    const stacked = upkeepOf(s, 'ai2');
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.state.ai2Battlefield).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/cannot pay \{R\}\{W\}\{B\} — sacrificed/);
  });
});

describe('a human seat', () => {
  it('gets the pay-gate request with the sacrifice as its decline arm', () => {
    const s = human(fourSeatState({ playerBattlefield: [piru('player')], activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const stacked = upkeepOf(s, 'player');
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.handled).toBe(true);
    expect(res.requests).toHaveLength(1);
    expect(res.requests[0]).toMatchObject({
      type: 'payGate', sourceCardName: 'Piru, the Volatile', manaCost: '{R}{W}{B}', discard: null,
      costLabel: 'pay {R}{W}{B}', preMutations: [], thenEffects: [],
      declineMutations: [{ type: 'MOVE_CARD', cardId: 'player_piru', to: 'graveyard', controller: 'player', sacrifice: true }],
      declineLabel: 'Sacrifice Piru, the Volatile'
    });
    // Nothing moved: a request returns no state (the table pops the item and applies the answer).
    expect(res.state).toBeUndefined();
    // The decline arm, applied the way the table applies it, sacrifices Piru and stacks its death.
    const popped = { ...stacked, stack: [] };
    const declined = applyMutations(popped, res.requests[0].declineMutations, 'player', {});
    expect(declined.playerGraveyard.map(c => c.name)).toEqual(['Piru, the Volatile']);
    expect(declined.stack.map(i => i.card.name)).toEqual(['Piru, the Volatile Death Trigger']);
  });
});

describe('at two seats — the value the two-seat game gets', () => {
  it("the AI's Piru is sacrificed on the AI's upkeep when it cannot pay", () => {
    const s = twoSeatState({ aiBattlefield: [piru('ai')] });
    const stacked = upkeepOf(s, 'ai');
    expect(stacked.stack).toHaveLength(1);
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Piru, the Volatile']);
  });

  it('the printed text compiles to three abilities, two of them the ransom and the sweep', () => {
    const kinds = compileAbilities(piru('ai')).filter(a => a.kind === 'triggered').map(a => a.effects[0].kind);
    expect(kinds).toEqual(['sacrificeUnlessPay', 'massDamage']);
    expect(PIRU_TEXT).toMatch(/sacrifice Piru unless you pay/);
  });
});
