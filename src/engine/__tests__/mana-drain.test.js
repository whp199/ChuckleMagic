import { describe, it, expect } from 'vitest';
import { compiledSpellEffects } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { progressPhase } from '../../services/gameEngine';
import { eliminateSeat } from '../elimination';
import { viewFor, fromView } from '../mirror';
import { spellManaValue } from '../delayedMana';
import { compileEnactResolutionPrompt } from '../../services/gemini';

// Oracle text copied from the card cache; never read the cache at test time.
const DRAIN = {
  name: 'Mana Drain', typeLine: 'Instant', manaCost: '{U}{U}', cmc: 2,
  rulesText: "Counter target spell. At the beginning of your next main phase, add an amount of {C} equal to that spell's mana value."
};
const TERROR = {
  name: 'Terror of the Peaks', typeLine: 'Creature — Dragon', manaCost: '{3}{R}{R}', cmc: 5,
  power: '5', toughness: '4',
  rulesText: "Flying\nSpells your opponents cast that target this creature cost an additional 3 life to cast.\nWhenever another creature you control enters, this creature deals damage equal to that creature's power to any target."
};
const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const board = (caster = 'ai2', victim = 'ai3', seats = SEATS) => {
  const state = {
    turnOrder: seats, seats: Object.fromEntries(seats.map(s => [s, { kind: s === 'player' ? 'human' : 'ai' }])),
    turnNumber: 6, currentPhase: 'main1', activePlayer: victim, priorityPlayer: victim,
    passedInSuccession: 0, logHistory: [],
    stack: [
      { instanceId: 'stack_terror', controller: victim, card: { ...TERROR, instanceId: `${victim}_terror`, owner: victim } },
      { instanceId: 'stack_drain', controller: caster, targetCardId: 'stack_terror', card: { ...DRAIN, instanceId: `${caster}_drain`, owner: caster } }
    ]
  };
  for (const seat of seats) {
    for (const zone of ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library']) state[`${seat}${zone}`] = [];
    state[`${seat}Life`] = 40;
    state[`${seat}ManaPool`] = {};
  }
  return state;
};
const resolve = (s) => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true);
  expect(result.state).toBeTruthy();
  return result.state;
};
const main = (s, seat, phase = 'main1') => progressPhase({
  ...s, activePlayer: seat, currentPhase: phase === 'main1' ? 'draw' : 'endCombat'
});

describe('Mana Drain in Commander pods', () => {
  it('reproduces Jace countering Liliana: Terror goes to her graveyard, then Jace gets five mana', () => {
    const before = board();
    const countered = resolve(before);
    expect(before.stack[0].countered).toBeUndefined();
    expect(countered.stack).toHaveLength(0);
    expect(countered.ai2Graveyard.map(c => c.name)).toEqual(['Mana Drain']);
    expect(countered.ai2Life).toBe(40); // Terror's battlefield targeting tax is not active on the stack.
    expect(countered.ai2ManaPool).toEqual({});
    const cleared = countered;
    expect(cleared.ai3Battlefield).toEqual([]);
    expect(cleared.ai3Graveyard.map(c => c.name)).toEqual(['Terror of the Peaks']);
    const trigger = main(cleared, 'ai2');
    expect(trigger.stack.at(-1).card.isTrigger).toBe(true);
    expect(trigger.ai2ManaPool.C).toBe(0);
    const paid = resolve(trigger);
    expect(paid.ai2ManaPool.C).toBe(5);
    expect(paid.ai3ManaPool.C).toBe(0);
    expect(paid.delayedMana).toEqual([]);
    expect(paid.ai2Graveyard).toHaveLength(1); // no synthetic trigger card in the graveyard
    expect(progressPhase(paid).ai2ManaPool.C).toBe(0);
    expect(main(paid, 'ai2', 'main2').stack).toEqual([]);
  });

  it.each(SEATS)('pays the correct controller from the %s seat view', caster => {
    const victim = SEATS.find(s => s !== caster);
    const local = resolve(viewFor(board(caster, victim), caster));
    const world = fromView(local, caster);
    expect(world.delayedMana).toEqual([{ controller: caster, sourceName: 'Mana Drain', amount: 5 }]);
    const paid = resolve(main(world, caster));
    for (const seat of SEATS) expect(paid[`${seat}ManaPool`].C).toBe(seat === caster ? 5 : 0);
  });

  it.each(['main1', 'declareAttackers'])('a Drain during your own %s pays in main 2 of the same turn', phase => {
    const s = { ...board(), activePlayer: 'ai2', currentPhase: phase };
    const done = resolve(s);
    expect(done.ai2ManaPool.C || 0).toBe(0);
    expect(resolve(main(done, 'ai2', 'main2')).ai2ManaPool.C).toBe(5);
  });

  it('waits through every opponent main phase and survives saving and loading', () => {
    let s = resolve({ ...board(), activePlayer: 'ai2', currentPhase: 'main2' });
    s = JSON.parse(JSON.stringify(s));
    for (const seat of ['ai3', 'player', 'ai']) {
      for (const phase of ['main1', 'main2']) {
        s = main(s, seat, phase);
        expect(s.stack).toEqual([]);
        expect(s.delayedMana).toHaveLength(1);
      }
    }
    expect(resolve(main(s, 'ai2')).ai2ManaPool.C).toBe(5);
  });

  it('also works with the legacy two-seat state', () => {
    const s = board('player', 'ai', ['player', 'ai']);
    delete s.turnOrder;
    delete s.seats;
    expect(resolve(main(resolve(s), 'player')).playerManaPool.C).toBe(5);
  });

  it('still creates mana when the targeted spell cannot be countered', () => {
    const s = board();
    s.stack[0].card.rulesText = "This spell can't be countered.";
    const done = resolve(s);
    expect(done.stack[0].countered).not.toBe(true);
    expect(done.delayedMana[0].amount).toBe(5);
  });

  it('fizzles without mana when its target has left, even if another spell is available', () => {
    const s = board();
    s.stack[0].instanceId = 'stack_other';
    s.stack[0].card.instanceId = 'ai3_other';
    const done = resolve(s);
    expect(done.delayedMana).toBeUndefined();
    expect(done.stack[0].countered).not.toBe(true);
    expect(done.logHistory.join('\n')).toContain('[Fizzle]');
  });

  it('cannot counter an ability or schedule mana for it', () => {
    const s = board();
    s.stack[0].card = { ...s.stack[0].card, typeLine: 'Triggered Ability', isTrigger: true };
    const done = resolve(s);
    expect(done.stack[0].countered).not.toBe(true);
    expect(done.delayedMana).toBeUndefined();
  });

  it('a delayed mana trigger can be countered and never retries', () => {
    const triggered = main(resolve(board()), 'ai2');
    const stopped = applyMutations(triggered, [{ type: 'COUNTER_STACK_ITEM', stackItemId: triggered.stack[0].instanceId, filter: { abilityOnly: true } }], 'ai', {});
    const done = stopped;
    expect(done.stack).toHaveLength(0);
    expect(done.ai2ManaPool.C).toBe(0);
    expect(main(done, 'ai2', 'main2').stack).toEqual([]);
  });

  it('countering Mana Drain itself produces no delayed mana', () => {
    const s = board();
    s.stack[1].countered = true;
    const done = resolve(s);
    expect(done.delayedMana).toBeUndefined();
    expect(done.stack[0].countered).not.toBe(true);
  });

  it('snapshots every X in the target and keeps multiple delayed triggers independent', () => {
    let s = board();
    s.stack[0].card = { ...s.stack[0].card, manaCost: '{X}{X}{R}', cmc: 1, xValue: 4 };
    s = resolve(s);
    const second = board();
    second.stack[0].card = { ...second.stack[0].card, cmc: 0, manaCost: '{0}' };
    s = resolve({ ...s, stack: second.stack });
    expect(s.delayedMana.map(r => r.amount)).toEqual([9, 0]);
    const triggered = main(s, 'ai2');
    expect(triggered.stack).toHaveLength(2);
    expect(resolve(resolve(triggered)).ai2ManaPool.C).toBe(9);
  });

  it('removes pending mana when its controller leaves; another departing seat does not remove it', () => {
    const s = resolve(board());
    const otherLeaves = eliminateSeat(s, 'ai', 'life');
    expect(otherLeaves.delayedMana).toHaveLength(1);
    const casterLeaves = eliminateSeat(s, 'ai2', 'life');
    expect(casterLeaves.delayedMana).toEqual([]);
  });

  it('does not claim unfamiliar delayed riders', () => {
    expect(compiledSpellEffects({ ...DRAIN, rulesText: DRAIN.rulesText + ' Draw seven cards.' })).toEqual([]);
  });
});

describe('mana value on the stack', () => {
  it.each([
    [{ manaCost: '{X}{X}{R}', cmc: 1, xValue: 4 }, 9],
    [{ manaCost: '{1}{U}', cmc: 2, isOverloaded: true }, 2],
    [{ manaCost: '{3}{R}{R}', cmc: 5, isKicked: true, isCommander: true }, 5],
    [{ manaCost: '{0}', cmc: 0 }, 0],
    [{ manaCost: '{2/W}{U/P}' }, 3]
  ])('computes %j as %s', (card, expected) => expect(spellManaValue(card)).toBe(expected));
});

describe('AI judge stack visibility', () => {
  it.each(['stack_terror', 'ai3_terror'])('finds Terror using %s and shows its actual controller', target => {
    const s = board();
    s.stack[1].targetCardId = target;
    const prompt = compileEnactResolutionPrompt(s, s.stack[1]);
    expect(prompt).toContain('Zone: Stack\n  Controller: AI3');
    expect(prompt).toContain('Stack object ID: stack_terror');
    expect(prompt).toContain('Printed mana value: 5');
    expect(prompt).toContain('"Terror of the Peaks" | Controller: ai3');
    expect(prompt).not.toContain('is no longer in any public zone');
  });

  it('still reports a truly missing target', () => {
    const s = board();
    s.stack[1].targetCardId = 'stack_gone';
    expect(compileEnactResolutionPrompt(s, s.stack[1])).toContain('is no longer in any public zone');
  });
});
