// 0.102 — the first draw of the draw step, and Auras on a player. Printed
// cards through the engine's own turn and casts.
import { describe, it, expect } from 'vitest';
import { card, table, cast, drain, live, mutate, where, ctx, SEATS } from './zone-changes.fixture';
import { emitEvent } from '../events';
import { progressPhase, drawCards } from '../../services/gameEngine';

const upkeepOf = (who, field) => ({ ...table({ activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }), ...field });
const hands = s => SEATS.map(seat => s[`${seat}Hand`].length);

describe('"except the first one you draw in each of your draw steps"', () => {
  // The turn's own draw used to happen while the step still read "upkeep", so
  // it was never the first draw of a draw step.
  it.each(["Teferi's Ageless Insight", "Alhammarret's Archive"])('%s: the draw step gives one card, everything else twice as many', name => {
    let s = progressPhase(upkeepOf('ai', { aiBattlefield: [card(name)] }));
    expect([s.currentPhase, ...hands(s)]).toEqual(['draw', 0, 1, 0, 0]);
    s = drawCards(s, 'ai', 1); // the second draw of the same step
    expect(hands(s)).toEqual([0, 3, 0, 0]);
    s = drawCards({ ...s, currentPhase: 'main1' }, 'ai', 1);
    expect(hands(s)).toEqual([0, 5, 0, 0]);
  });
  it('a card drawn in the upkeep is not the draw step’s: that one still comes alone', () => {
    const s = progressPhase(drawCards(upkeepOf('ai', { aiBattlefield: [card("Teferi's Ageless Insight")] }), 'ai', 1));
    expect(hands(s)).toEqual([0, 3, 0, 0]);
  });
  it('Notion Thief leaves an opponent the first draw of their draw step, and takes the next', () => {
    let s = progressPhase(upkeepOf('ai2', { aiBattlefield: [card('Notion Thief')] }));
    expect(hands(s)).toEqual([0, 0, 1, 0]);
    s = drawCards(s, 'ai2', 1);
    expect(hands(s)).toEqual([0, 1, 1, 0]);
    // In another player's draw step nobody has a first draw but that player.
    s = drawCards({ ...s, activePlayer: 'ai3', drawStepDraws: 0 }, 'ai2', 1);
    expect(hands(s)).toEqual([0, 2, 1, 0]);
  });
  it('the next turn’s draw step starts a count of its own', () => {
    let s = progressPhase(upkeepOf('ai', { aiBattlefield: [card("Teferi's Ageless Insight")] }));
    s = progressPhase({ ...drawCards(s, 'ai', 1), currentPhase: 'upkeep', turnNumber: 9, drawsThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 } });
    expect(hands(s)).toEqual([0, 4, 0, 0]);
  });
});

describe('Enchant player (CR 303.4a)', () => {
  it('a Curse cast at a player enters attached to that player, and stays', () => {
    const curse = card('Curse of Opulence');
    const s = drain(cast(table(), 'ai', curse, { targetCardId: 'ai3' }));
    expect(where(s, curse)).toEqual(['aiBattlefield']);
    expect(s.aiBattlefield[0].attachedToPlayer).toBe('ai3');
    expect(s.logHistory.join('\n')).not.toMatch(/graveyard/i);
  });
  it('from any seat: the caster may name itself', () => {
    const haze = card('Paradox Haze', 'ai2');
    const s = drain(cast(table({ activePlayer: 'ai2' }), 'ai2', haze, { targetCardId: 'ai2' }));
    expect(s.ai2Battlefield[0].attachedToPlayer).toBe('ai2');
  });
  it('a player with hexproof cannot be enchanted by an opponent (CR 702.11c)', () => {
    const curse = card('Curse of Opulence');
    const s = drain(cast(table({ ai3Battlefield: [card('Leyline of Sanctity', 'ai3')] }), 'ai', curse, { targetCardId: 'ai3' }));
    expect(s.aiBattlefield.find(c => c.attachedToPlayer === 'ai3')).toBeUndefined();
  });
  // On the curse's own words: only that player's upkeep, only attacks on that player.
  const cursed = (name, over = {}) => table({ ai2Library: [card('Forest', 'ai2'), card('Grizzly Bears', 'ai2'), card('Forest', 'ai2')], aiBattlefield: [card(name, 'ai', { attachedToPlayer: 'ai2' })], ...over });
  const upkeep = (s, who) => drain(emitEvent({ ...s, activePlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, ctx).state);
  const attack = (name, attacker, defender) => { const bear = card('Grizzly Bears', attacker, { attacking: true, attackingPlayer: defender }), base = cursed(name);
    const s = drain(emitEvent({ ...base, activePlayer: attacker, [`${attacker}Battlefield`]: [...base[`${attacker}Battlefield`], bear] }, { type: 'attack', controller: attacker, subject: bear, defender,
      payload: { defender, declaredIds: [bear.instanceId] }, batchIndex: 0, batchSize: 1, batchSubjects: [bear] }, ctx).state);
    return [live(s, bear).counters['+1/+1'] || 0, s[`${attacker}Life`]]; };
  it('"at the beginning of enchanted player’s upkeep" happens in that player’s upkeep, and in no other', () => {
    const s = cursed('Curse of the Bloody Tome');
    expect(['ai2', 'ai3', 'ai'].map(who => upkeep(s, who).ai2Graveyard.length)).toEqual([2, 0, 0]);
  });
  it('"whenever a creature attacks enchanted player": anyone’s creature, no other player attacked', () => {
    expect([attack('Curse of Predation', 'ai', 'ai2'), attack('Curse of Predation', 'ai3', 'ai2'), attack('Curse of Predation', 'ai', 'ai3')]).toEqual([[1, 40], [1, 40], [0, 40]]);
    expect([attack('Curse of the Forsaken', 'ai3', 'ai2'), attack('Curse of the Forsaken', 'ai2', 'ai3')]).toEqual([[0, 41], [0, 40]]); // the attacker's controller gains it
  });
  it('"… dies, exile it": the card it became in the graveyard (CR 400.7e), of that player’s creatures', () => {
    const theirs = card('Grizzly Bears', 'ai2'), others = card('Grizzly Bears', 'ai3'), s = cursed('Curse of Clinging Webs', { ai2Battlefield: [theirs], ai3Battlefield: [others] });
    const after = drain(mutate(s, [theirs, others].map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }))));
    expect([where(after, theirs), where(after, others), after.aiBattlefield.length]).toEqual([['ai2Exile'], ['ai3Graveyard'], 2]);
  });
});
