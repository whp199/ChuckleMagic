// What has left the battlefield is read as it last was there (CR 603.10a,
// 608.2h), and what dies together dies as one (CR 603.2c, 510.2).
import { describe, it, expect } from 'vitest';
import { resolveCombatDamageStep } from '../combatDamage';
import { runStateBasedActions } from '../sba';
import { card, table, move, die, declare, raise, stacked, settle } from './hearing-cards';

const fight = (state, attacker, blocker) => {
  const attacking = { ...declare(state, [attacker]), stack: [], currentPhase: 'declareBlockers' };
  return resolveCombatDamageStep({ ...attacking, blocksDeclared: true, currentPhase: 'combatDamage',
    playerBattlefield: attacking.playerBattlefield.map(c => c.instanceId === blocker.instanceId ? { ...c, blocking: attacker.instanceId } : c),
    aiBattlefield: attacking.aiBattlefield.map(c => c.instanceId === attacker.instanceId ? { ...c, blockedBy: [blocker.instanceId] } : c) }, {}, { forceStackTriggers: true });
};

describe('the power of a creature that died', () => {
  it('Juri, Master of the Revue: with the counters it died with', () => {
    const juri = card('Juri, Master of the Revue', 'player', { counters: { '+1/+1': 2 } });
    const s = die(table({ playerBattlefield: [juri] }), juri.instanceId, 'player');
    expect(settle(s).requests[0].labels.join(' ')).toMatch(/Deal 3 /);
  });
  it('Heartfire Hero: each opponent loses that much', () => {
    const hero = card('Heartfire Hero', 'ai', { counters: { '+1/+1': 2 } });
    expect(settle(die(table({ aiBattlefield: [hero] }), hero.instanceId)).playerLife).toBe(37);
    const plain = card('Heartfire Hero');
    expect(settle(die(table({ aiBattlefield: [plain] }), plain.instanceId)).playerLife).toBe(39);
  });
  it('Murder Investigation: "its power" is the enchanted creature\'s', () => {
    const giant = card('Hill Giant', 'ai', { counters: { '+1/+1': 1 } });
    const s = settle(die(table({ aiBattlefield: [giant, card('Murder Investigation', 'ai', { attachedTo: giant.instanceId })] }), giant.instanceId));
    expect(s.aiBattlefield.filter(c => /Soldier/.test(c.name))).toHaveLength(4);
  });
  it('Champion of the Path: the Elemental that entered deals its own power', () => {
    const elemental = card('Champion of the Path', 'ai', { power: '3', toughness: '3' });
    const s = move(table({ aiBattlefield: [card('Champion of the Path')], aiHand: [elemental] }), elemental.instanceId, 'battlefield');
    expect(settle({ ...s, stack: s.stack.filter(i => i.card.originalCard?.instanceId !== elemental.instanceId) }).playerLife).toBe(37);
  });
});

describe('a permanent that left', () => {
  it('Sengir Autocrat: what nobody reads goes on the stack all the same, for its controller to do', () => {
    const autocrat = card('Sengir Autocrat'), s = table({ aiBattlefield: [autocrat] });
    expect([stacked(die(s, autocrat.instanceId)), stacked(move(s, autocrat.instanceId, 'exile'))]).toEqual([['Sengir Autocrat'], ['Sengir Autocrat']]);
  });
});

describe('creatures that die together', () => {
  it('Chainsaw: one counter for a fight in which both die, whoever controlled them', () => {
    const mine = card('Hill Giant'), theirs = card('Hill Giant', 'player');
    const s = fight(table({ aiBattlefield: [card('Chainsaw'), mine], playerBattlefield: [theirs] }), mine, theirs);
    expect([s.aiGraveyard.length, s.playerGraveyard.length]).toEqual([1, 1]);
    expect(stacked(s)).toEqual(['Chainsaw']);
  });
  it('Vengeful Townsfolk: its controller\'s only', () => {
    const mine = card('Hill Giant'), theirs = card('Hill Giant', 'player'), field = { aiBattlefield: [card('Vengeful Townsfolk'), mine], playerBattlefield: [theirs] };
    expect(stacked(fight(table(field), mine, theirs))).toEqual(['Vengeful Townsfolk']);
    expect(stacked(die(table(field), theirs.instanceId, 'player'))).toEqual([]);
  });
  it('Great Fierce Bee: two creatures without toughness are one event of the state-based actions', () => {
    const gone = () => card('Hill Giant', 'player', { counters: { '-1/-1': 3 } });
    expect(stacked(runStateBasedActions(table({ aiBattlefield: [card('Great Fierce Bee')], playerBattlefield: [gone(), gone()] })))).toEqual(['Great Fierce Bee']);
  });
  it('Ceremonial Knife: its creature dealt combat damage although it died of the fight', () => {
    const bears = card('Hill Giant'), theirs = card('Hill Giant', 'player'), knife = card('Ceremonial Knife', 'ai', { attachedTo: bears.instanceId });
    const s = settle(fight(table({ aiBattlefield: [bears, knife], playerBattlefield: [theirs] }), bears, theirs));
    expect(s.aiBattlefield.map(c => c.name).sort()).toEqual(['Blood Token', 'Ceremonial Knife']);
  });
});

describe('becomes the target of a spell or ability an opponent controls', () => {
  const aimed = (state, at, by) => raise(state, 'becameTarget', at, 'ai', { sourceSide: by, stackItemId: 'spell', isSpell: true });
  it('Thorn Lieutenant: itself, and only when an opponent aims', () => {
    const elf = card('Thorn Lieutenant'), giant = card('Hill Giant'), s = table({ aiBattlefield: [elf, giant] });
    expect([aimed(s, elf, 'player'), aimed(s, elf, 'ai'), aimed(s, giant, 'player')].map(stacked)).toEqual([['Thorn Lieutenant'], [], []]);
  });
  it('Shapers\' Sanctuary: any creature of its controller', () => {
    const giant = card('Hill Giant'), sanctuary = card("Shapers' Sanctuary"), s = table({ aiBattlefield: [sanctuary, giant] });
    expect([aimed(s, giant, 'player'), aimed(s, giant, 'ai'), aimed(s, sanctuary, 'player')].map(stacked)).toEqual([["Shapers' Sanctuary"], [], []]);
  });
});
