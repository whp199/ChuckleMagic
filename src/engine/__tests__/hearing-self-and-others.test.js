// "This creature or another creature dies", "another Angel or Cleric you
// control enters": which of the two halves an event meets, and which objects
// hear it at all.
import { describe, it, expect } from 'vitest';
import { card, table, declare, die, move, cast, stacked, settle } from './hearing-cards';

describe('a trigger on the card itself or another one', () => {
  it('Blood Artist hears its own death and any other, on either side (CR 603.10a)', () => {
    const artist = card('Blood Artist'), mine = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'player');
    const s = table({ aiBattlefield: [artist, mine], playerBattlefield: [theirs] });
    for (const [id, seat] of [[artist.instanceId, 'ai'], [mine.instanceId, 'ai'], [theirs.instanceId, 'player']]) {
      const dead = die(s, id, seat);
      expect(stacked(dead)).toEqual(['Blood Artist']);
      expect(dead.stack[0].card.ability.effects.length).toBeGreaterThan(0);
    }
    expect(stacked(move(s, mine.instanceId, 'exile'))).toEqual([]);
  });
  it('Cruel Celebrant drains for itself, a creature and a planeswalker of its side, for nothing else', () => {
    const it = card('Cruel Celebrant'), bear = card('Grizzly Bears'), jace = card('Jace Beleren', 'ai', { counters: { loyalty: 3 } }), wood = card('Forest'), theirs = card('Grizzly Bears', 'player');
    const s = table({ aiBattlefield: [it, bear, jace, wood], playerBattlefield: [theirs] });
    for (const c of [it, bear, jace]) {
      const done = settle(die(s, c.instanceId));
      expect([c.name, done.playerLife, done.aiLife]).toEqual([c.name, 39, 41]);
    }
    expect(stacked(die(s, wood.instanceId))).toEqual([]);
    expect(stacked(die(s, theirs.instanceId, 'player'))).toEqual([]);
  });
  it('Righteous Valkyrie counts another Angel or Cleric, not itself and not a Bear', () => {
    const first = card('Righteous Valkyrie'), second = card('Righteous Valkyrie');
    const s = table({ aiBattlefield: [first], aiHand: [second, card('Grizzly Bears')] });
    const joined = move(s, second.instanceId, 'battlefield');
    expect(joined.stack.map(i => i.card.originalCard.instanceId)).toEqual([first.instanceId]);
    expect(settle(joined).aiLife).toBe(44);
    expect(stacked(move(s, s.aiHand[1].instanceId, 'battlefield'))).toEqual([]);
  });
  it('Spiteful Returned: its own attack while it is a creature, the enchanted creature\'s while it is an Aura', () => {
    const lone = card('Spiteful Returned'), giant = card('Hill Giant'), aura = card('Spiteful Returned', 'ai', { attachedTo: giant.instanceId });
    const life = (field, attacker) => settle(declare(table({ aiBattlefield: field }), [attacker])).playerLife;
    expect([life([lone, giant], lone), life([aura, giant], giant), life([lone, giant], giant)]).toEqual([38, 38, 40]);
  });
});

describe('a card that is not on the battlefield does not hear for it (CR 113.6)', () => {
  it('The Endstone draws for a spell cast later, not for its own casting', () => {
    const stone = card('The Endstone');
    expect(stacked(cast(table({ aiHand: [stone] }), stone))).toEqual([]);
    expect(stacked(cast(table({ aiBattlefield: [stone] }), card('Divination')))).toEqual(['The Endstone']);
  });
  it('Offspring reminds of a token its cast already makes: no trigger of its own', () => {
    const mage = card('Coruscation Mage');
    expect(stacked(move(table({ aiHand: [mage] }), mage.instanceId, 'battlefield'))).toEqual([]);
    expect(stacked(cast(table({ aiBattlefield: [mage] }), card('Divination')))).toEqual(['Coruscation Mage']);
    expect(stacked(cast(table({ aiBattlefield: [mage] }), card('Grizzly Bears')))).toEqual([]);
  });
});
