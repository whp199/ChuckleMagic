// Deck D — Flayer of the Hatebound: "Whenever this creature or another creature
// enters from your graveyard, that creature deals damage equal to its power to
// any target." The etb event now names where the permanent came from, stamped
// by the applier for the arriving card only; the trigger reads "from your
// graveyard" as the listener's controller's graveyard, whoever controls the
// arriving creature, and the existing power-sized any-target rung deals the
// damage from that creature.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { triggerReachable } from '../events';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { fourSeatState, twoSeatState, top, flayer, creatureCard, bear, perm } from './deckd.fixture';

const returnFromGraveyard = (state, id, controller) =>
  applyMutations(state, [{ type: 'MOVE_CARD', cardId: id, to: 'battlefield', controller }], controller, {});
const flayerItems = (s) => s.stack.filter(i => /Flayer of the Hatebound/.test(i.card.name));

describe('the trigger', () => {
  it('compiles with the zone-qualified flag, is reachable and is a decision the rung serves', () => {
    const ability = compileAbilities(flayer('ai2')).find(a => a.kind === 'triggered');
    expect(ability.entersFromGraveyard).toBe('selfOrAnother');
    expect(ability.effects.map(e => e.kind)).toEqual(['damageSubjectPower']);
    expect(decisionServedTrigger(ability)).toBe(true);
    expect(triggerReachable(flayer('ai2'), ability)).toBe(true);
  });
});

describe('on a four-seat board', () => {
  const board = () => fourSeatState({
    ai2Battlefield: [flayer('ai2')], ai2Graveyard: [creatureCard('ai2', 'g1', 'Big Beast', 5)],
    aiBattlefield: [bear('ai', 'b1')], aiGraveyard: [creatureCard('ai', 'ag1', 'Their Beast', 3)],
    ai2Hand: [creatureCard('ai2', 'h1', 'Hand Beast', 2)]
  });

  it('another creature entering from its graveyard triggers; the creature deals damage equal to its power', () => {
    const entered = returnFromGraveyard(board(), 'ai2_g1', 'ai2');
    expect(flayerItems(entered).map(i => [i.card.name, i.controller, i.triggerContext.subject.name, i.triggerContext.payload.from])).toEqual([
      ['Flayer of the Hatebound ETB Trigger', 'ai2', 'Big Beast', { zone: 'Graveyard', seat: 'ai2' }]
    ]);
    const res = resolveScriptedItem(entered, top(entered), {});
    expect(res.handled).toBe(true);
    const after = res.state;
    // Five damage from Big Beast (power 5) — the AI aims it at an opponent's creature or face; something took 5.
    const took = ['player', 'ai', 'ai3'].map(s => 40 - after[`${s}Life`]).reduce((a, b) => a + b, 0);
    const bearDied = after.aiGraveyard.some(c => c.name === 'Bear b1');
    expect(took === 5 || bearDied).toBe(true);
    expect(after.logHistory.join('\n')).toMatch(/Big Beast/);
  });

  it('a creature entering from hand, or from an OPPONENT\'s graveyard, does not trigger', () => {
    const fromHand = returnFromGraveyard(board(), 'ai2_h1', 'ai2');
    expect(flayerItems(fromHand)).toEqual([]);
    const theirs = returnFromGraveyard(board(), 'ai_ag1', 'ai');
    expect(flayerItems(theirs)).toEqual([]);
  });

  it("an opponent reanimating a creature card from Flayer's controller's graveyard triggers — it is still \"your graveyard\"", () => {
    const stolen = returnFromGraveyard(board(), 'ai2_g1', 'ai');
    expect(stolen.aiBattlefield.map(c => c.name)).toContain('Big Beast');
    expect(flayerItems(stolen).map(i => [i.controller, i.triggerContext.subjectController])).toEqual([['ai2', 'ai']]);
  });

  it('Flayer itself returning through undying triggers for itself', () => {
    let s = board();
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ai2_flayer', to: 'graveyard', controller: 'ai2', destroy: true }], 'ai2', {});
    // Undying stacks; resolving it returns Flayer from the graveyard with a counter.
    const undying = s.stack.find(i => /Undying|Flayer/.test(i.card.name));
    expect(undying).toBeTruthy();
    s = resolveScriptedItem(s, undying, {}).state;
    expect(s.ai2Battlefield.map(c => c.name)).toContain('Flayer of the Hatebound');
    expect(flayerItems(s).map(i => i.triggerContext.subject.name)).toEqual(['Flayer of the Hatebound']);
  });

  it('a token minted by the arriving creature\'s own entry trigger did not come from anywhere', () => {
    const minter = creatureCard('ai2', 'g2', 'Token Maker', 4, { rulesText: 'When this creature enters, create a 1/1 green Insect creature token.' });
    const s = fourSeatState({ ai2Battlefield: [flayer('ai2')], ai2Graveyard: [minter] });
    let entered = returnFromGraveyard(s, 'ai2_g2', 'ai2');
    // Resolve everything on the stack (Token Maker's own entry, Flayer's trigger) and count Flayer triggers.
    let guard = 0;
    while (entered.stack.length && guard++ < 6) entered = resolveScriptedItem(entered, top(entered), {}).state || entered;
    expect(entered.ai2Battlefield.some(c => c.isToken)).toBe(true);
    expect(flayerItems(entered)).toEqual([]);
    expect(entered.logHistory.filter(l => /Flayer of the Hatebound ETB Trigger/.test(l)).length).toBeLessThanOrEqual(1);
  });
});

describe('at two seats', () => {
  it("the AI's Flayer triggers when the AI reanimates its own creature", () => {
    const s = twoSeatState({ aiBattlefield: [flayer('ai')], aiGraveyard: [creatureCard('ai', 'g1', 'Big Beast', 5)], playerBattlefield: [bear('player', 'b0')] });
    const entered = returnFromGraveyard(s, 'ai_g1', 'ai');
    expect(flayerItems(entered)).toHaveLength(1);
    const after = resolveScriptedItem(entered, top(entered), {}).state;
    expect(after.playerLife === 35 || after.playerGraveyard.some(c => c.name === 'Bear b0')).toBe(true);
    expect(perm).toBeTypeOf('function');
  });
});
