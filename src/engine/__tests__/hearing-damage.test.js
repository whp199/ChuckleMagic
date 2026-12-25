// Who dealt the damage, who was dealt it, and whose counters are counted:
// the words after the "when" speak of the permanent the event is about.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { resolveCombatDamageStep } from '../combatDamage';
import { finishBlockDeclarations } from '../combatDeclarations';
import { effectiveStats } from '../statics';
import { findPermanent } from '../seats';
import { card, table, declare, move, stacked, settle } from './hearing-cards';

const CTX = { forceStackTriggers: true };
/** This attacker against this blocker (or none), up to and with the damage. */
const fight = (state, attacker, blocker) => {
  const s = declare(state, [attacker]), foe = blocker ? 'player' : null;
  return resolveCombatDamageStep({ ...s, blocksDeclared: true, currentPhase: 'combatDamage',
    playerBattlefield: s.playerBattlefield.map(c => foe && c.instanceId === blocker.instanceId ? { ...c, blocking: attacker.instanceId } : c),
    aiBattlefield: s.aiBattlefield.map(c => c.instanceId === attacker.instanceId ? { ...c, blockedBy: foe ? [blocker.instanceId] : [] } : c) }, {}, CTX);
};
const plus = (state, name, seat = 'ai') => state[`${seat}Battlefield`].find(c => c.name === name)?.counters?.['+1/+1'] || 0;

describe('damage dealt to a creature', () => {
  it('Nested Ghoul: triggers for the damage it died of', () => {
    const ghoul = card('Nested Ghoul'), burn = card('Hill Giant', 'player');
    const s = applyMutations(table({ aiBattlefield: [ghoul], playerBattlefield: [burn] }), [{ type: 'DAMAGE_CREATURE', cardId: ghoul.instanceId, amount: 3, sourceCard: burn, sourceSide: 'player', controller: 'player' }], 'player', CTX);
    expect(s.aiGraveyard.map(c => c.name)).toEqual(['Nested Ghoul']);
    expect(stacked(s)).toEqual(['Nested Ghoul']);
  });
  it('Obelisk Spider: the counter goes on the creature it damaged', () => {
    const spider = card('Obelisk Spider'), giant = card('Hill Giant', 'player');
    const s = settle(fight(table({ aiBattlefield: [spider], playerBattlefield: [giant] }), spider, giant));
    expect([s.aiBattlefield[0].counters, s.playerBattlefield[0].counters]).toEqual([{}, { '-1/-1': 1 }]);
  });
  it('Flayed Nim: that creature\'s controller loses the life', () => {
    const nim = card('Flayed Nim'), giant = card('Hill Giant', 'player');
    expect(settle(fight(table({ aiBattlefield: [nim], playerBattlefield: [giant] }), nim, giant))).toMatchObject({ aiLife: 40, playerLife: 38 });
  });
  it('Vampiric Embrace: grows its creature when what that creature damaged dies, not for another death', () => {
    const giant = card('Hill Giant'), victim = card('Nested Ghoul', 'player'), aura = card('Vampiric Embrace', 'ai', { attachedTo: giant.instanceId });
    const s = settle(fight(table({ aiBattlefield: [giant, aura], playerBattlefield: [victim] }), giant, victim));
    expect([s.playerGraveyard.length, plus(s, 'Hill Giant')]).toEqual([1, 1]);
    const other = applyMutations(table({ aiBattlefield: [giant, aura], playerBattlefield: [victim] }), [{ type: 'MOVE_CARD', cardId: victim.instanceId, to: 'graveyard', controller: 'player' }], 'player', CTX);
    expect(stacked(other)).toEqual([]);
  });
});

describe('an attack another permanent watches', () => {
  it('Stinkdrinker Bandit: a Rogue that is not blocked, when the blocks are known', () => {
    const rogue = card('Merfolk Looter'), giant = card('Hill Giant'), unblocked = c => stacked(finishBlockDeclarations({ ...declare(table({ aiBattlefield: [card('Stinkdrinker Bandit'), rogue, giant] }), [c]), currentPhase: 'declareBlockers', blocksDeclared: true }, CTX));
    expect([unblocked(rogue), unblocked(giant)]).toEqual([['Stinkdrinker Bandit'], []]);
  });
  it('Ordeal of Erebos: three counters on the creature, whatever is on the Aura', () => {
    const attack = (onCreature, onAura) => { const giant = card('Hill Giant', 'ai', { counters: { '+1/+1': onCreature } });
      return settle(declare(table({ aiBattlefield: [giant, card('Ordeal of Erebos', 'ai', { attachedTo: giant.instanceId, counters: { '+1/+1': onAura } })] }), [giant])); };
    expect([attack(2, 0), attack(1, 3)].map(s => [plus(s, 'Hill Giant'), s.aiGraveyard.map(c => c.name)])).toEqual([[3, ['Ordeal of Erebos']], [2, []]]);
  });
  it('Byrke, Long Ear of the Law: doubles the counters of the attacker', () => {
    const giant = card('Hill Giant', 'ai', { counters: { '+1/+1': 2 } }), byrke = card('Byrke, Long Ear of the Law', 'ai', { counters: { '+1/+1': 1 } });
    const s = settle(declare(table({ aiBattlefield: [byrke, giant] }), [giant]));
    expect([plus(s, 'Hill Giant'), plus(s, 'Byrke, Long Ear of the Law')]).toEqual([4, 1]);
  });
  it('Poetic Ingenuity: a Treasure for each Dinosaur that attacked', () => {
    const dinos = [card('Raptor Companion'), card('Raptor Companion')], giant = card('Hill Giant');
    const s = settle(declare(table({ aiBattlefield: [card('Poetic Ingenuity'), ...dinos, giant] }), [...dinos, giant]));
    expect(s.aiBattlefield.filter(c => /Treasure/.test(c.name)).length).toBe(2);
    expect(stacked(declare(table({ aiBattlefield: [card('Poetic Ingenuity'), giant] }), [giant]))).toEqual([]);
  });
  it('a reminder that says what the paid offspring does is no trigger of its own; three backups nobody reads are left to be carried out by hand', () => {
    const entered = name => { const it = card(name); return move(table({ aiHand: [it] }), it.instanceId, 'battlefield').stack.map(i => !!i.card.ability); };
    expect([entered('Coruscation Mage'), entered('Conclave Sledge-Captain')]).toEqual([[], [false]]);
  });
  it('Chocobo Camp: the words of the token it may make are not its own', () => {
    const camp = card('Chocobo Camp'), forest = card('Forest');
    expect(move(table({ aiHand: [camp] }), camp.instanceId, 'battlefield').stack).toEqual([]);
    expect(move(table({ aiBattlefield: [camp], aiHand: [forest] }), forest.instanceId, 'battlefield').stack).toEqual([]);
  });
  it('Curse of Predation: a creature that attacks the enchanted player, whoever controls it', () => {
    const giant = card('Hill Giant'), theirs = card('Hill Giant', 'player');
    const at = on => table({ aiBattlefield: [giant, card('Curse of Predation', 'ai', { attachedToPlayer: on })], playerBattlefield: [theirs] });
    const grown = (s, seat) => plus(settle(s), 'Hill Giant', seat);
    expect([grown(declare(at('player'), [giant])), grown(declare(at('ai'), [giant])), grown(declare(at('ai'), [theirs], 'player', 'ai'), 'player')]).toEqual([1, 0, 1]);
  });
  it('Master of Cruelties: told once the blocks are known, not by the attack', () => {
    const master = card('Master of Cruelties'), attacked = declare(table({ aiBattlefield: [master] }), [master]);
    expect(attacked.stack).toEqual([]);
    expect(stacked(finishBlockDeclarations({ ...attacked, currentPhase: 'declareBlockers', blocksDeclared: true }, CTX))).toEqual(['Master of Cruelties']);
  });
  it('Mindless Conscription: as it enters, and for the third card drawn', () => {
    const it = card('Mindless Conscription');
    expect(stacked(move(table({ aiHand: [it] }), it.instanceId, 'battlefield'))).toEqual(['Mindless Conscription']);
    const drawn = n => stacked(applyMutations(table({ aiBattlefield: [it], aiLibrary: Array.from({ length: 5 }, () => card('Forest')) }), [{ type: 'DRAW_CARDS', controller: 'ai', amount: n }], 'ai', CTX));
    expect([drawn(2), drawn(3), drawn(4)]).toEqual([[], ['Mindless Conscription'], ['Mindless Conscription']]);
  });
  it('Gahiji, Honored One: any creature that attacks an opponent of its controller, not one that attacks them', () => {
    const mine = card('Hill Giant'), theirs = card('Hill Giant', 'player'), s = table({ aiBattlefield: [card('Gahiji, Honored One'), mine], playerBattlefield: [theirs] });
    const power = (attacked, c) => { const done = settle(attacked); return effectiveStats(done, findPermanent(done, c.instanceId).card).power; };
    expect([power(declare(s, [mine]), mine), power(declare(s, [theirs], 'player', 'ai'), theirs)]).toEqual([5, 3]);
  });
});
