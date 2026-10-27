import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bending-217.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, describeCost } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';
import { emptyManaAtBoundary } from '../manaPool';
import { solveManaPayment } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_fw_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 10 && n.stack.length; i++) n = resolveTop(n); return n; };
const firebending = c => compileAbilities(c).find(a => a.keyword === 'firebending');
const waterbendAbility = c => compileAbilities(c).find(a => a.kind === 'activated' && a.costs?.some(k => k.cost?.waterbend));
// Declare the creature an attacker at the next seat and resolve its trigger(s).
const fire = (s, who, source) => {
  const defender = SEATS.find(p => p !== who);
  const field = s[who + 'Battlefield'].map(c => c.instanceId === source.instanceId ? { ...c, attacking: false } : c);
  return drain(declareAttackers({ ...s, [who + 'Battlefield']: field }, who, [{ cardId: source.instanceId, defender }]).state);
};

describe('firebending', () => {
  it('parses N, X and a keyword list; the trigger is an attack trigger adding red until end of combat', () => {
    expect(firebending(card('Fire Lord Azula', 'ai'))).toMatchObject({ kind: 'triggered', trigger: 'Whenever this creature attacks',
      effects: [{ kind: 'mana', produces: '{R}{R}', untilEndOfCombat: true }] });
    expect(firebending(card('Ozai, the Phoenix King', 'ai')).effects[0].produces).toBe('{R}{R}{R}{R}');
    expect(firebending(card('Ran and Shaw', 'ai')).effects[0].produces).toBe('{R}{R}');
    expect(firebending(card('Firebending Student', 'ai')).effects[0]).toMatchObject({ variable: true, xFrom: { kind: 'selfPower' } });
    expect(firebending(card('Sun Warriors', 'ai')).effects[0].xFrom).toMatchObject({ kind: 'count' });
    expect(firebending(card('Zuko, Firebending Master', 'ai')).effects[0].xFrom).toMatchObject({ kind: 'playerCounter', counterType: 'experience' });
  });

  it.each(SEATS)('%s: the red mana lasts through the combat steps and is gone at its end', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' });
    const azula = card('Fire Lord Azula', who, { attacking: true });
    s[who + 'Battlefield'] = [azula];
    const fired = fire(s, who, azula);
    const pool = fired[who + 'ManaPool'];
    expect(pool.R).toBe(2);
    expect(pool.lots).toEqual([expect.objectContaining({ untilEndOfCombat: true, mana: expect.objectContaining({ R: 2 }) })]);
    const blockers = emptyManaAtBoundary(pool, 1, null, 'declareBlockers');
    expect(blockers.R).toBe(2);
    expect(emptyManaAtBoundary(emptyManaAtBoundary(blockers, 1, null, 'combatDamage'), 1, null, 'endCombat').R).toBe(2);
    expect(emptyManaAtBoundary(blockers, 1, null, 'main2').R || 0).toBe(0);
    expect(emptyManaAtBoundary(blockers, 1, null, 'beginCombat').R || 0).toBe(0);
  });

  it('X reads the creature\'s power, the creatures you control and experience counters', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'declareAttackers' });
    const student = card('Firebending Student', 'ai2', { attacking: true, counters: { '+1/+1': 2 } });
    s.ai2Battlefield = [student];
    expect(fire(s, 'ai2', student).ai2ManaPool.R).toBe(Number(student.power) + 2);
    const sun = card('Sun Warriors', 'ai2', { attacking: true });
    const t = { ...s, ai2Battlefield: [sun, card('Grizzly Bears', 'ai2'), card('Grizzly Bears', 'ai2')] };
    expect(fire(t, 'ai2', sun).ai2ManaPool.R).toBe(3);
    const zuko = card('Zuko, Firebending Master', 'ai2', { attacking: true });
    const u = { ...s, ai2Battlefield: [zuko], playerCounters: { ai2: { experience: 4 } } };
    expect(fire(u, 'ai2', zuko).ai2ManaPool.R).toBe(4);
  });

  it('a first-strike damage step keeps it too, and the mana pays for a spell in combat', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'declareAttackers' });
    const zuko = card('Zuko, Exiled Prince', 'ai3', { attacking: true });
    const bolt = card('Lightning Bolt', 'ai3');
    const bears = card('Grizzly Bears', 'ai');
    s.ai3Battlefield = [zuko]; s.ai3Hand = [bolt]; s.aiBattlefield = [bears];
    let n = fire(s, 'ai3', zuko);
    n = { ...n, ai3ManaPool: emptyManaAtBoundary(n.ai3ManaPool, 1, null, 'declareBlockers'), currentPhase: 'declareBlockers', blocksDeclared: true };
    n = drain(act(n, 'ai3', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId }));
    expect(n.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(n.ai3ManaPool.R).toBe(2);
  });
});

describe('waterbend', () => {
  it('reads "Waterbend {N}" as a cost artifacts and creatures may help pay', () => {
    const koi = waterbendAbility(card('Giant Koi', 'ai'));
    expect(koi.costs[0].cost).toMatchObject({ generic: 3, waterbend: true, improvise: true });
    expect(describeCost(koi)).toBe('Waterbend {3}');
    const patrol = waterbendAbility(card('North Pole Patrol', 'ai'));
    expect(patrol.costs.map(c => c.kind)).toEqual(['mana', 'tap']);
  });

  it.each(SEATS)('%s pays Katara\'s Waterbend {6} with two lands, three creatures and an artifact', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main2' });
    const katara = card('Katara, Bending Prodigy', who);
    const helpers = [card('Grizzly Bears', who), card('Grizzly Bears', who, { summoningSickness: true }), card('Ornithopter', who)];
    s[who + 'Battlefield'] = [katara, card('Island', who), card('Island', who), ...helpers];
    s[who + 'Library'] = [card('Island', who)];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: katara.instanceId, abilityId: waterbendAbility(katara).id }));
    expect(done[who + 'Hand'].map(c => c.name)).toEqual(['Island']);
    const field = done[who + 'Battlefield'];
    expect(field.filter(c => c.tapped).map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Island', 'Island', 'Katara, Bending Prodigy', 'Ornithopter']);
  });

  it('a {T} waterbend ability\'s source never helps; too few helpers is no activation', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main2' });
    const patrol = card('North Pole Patrol', 'ai');
    const bears = card('Grizzly Bears', 'ai2');
    s.aiBattlefield = [patrol, card('Grizzly Bears', 'ai'), card('Ornithopter', 'ai')];
    s.ai2Battlefield = [bears];
    const short = act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: patrol.instanceId, abilityId: waterbendAbility(patrol).id, targetCardId: bears.instanceId });
    expect(short.stack).toHaveLength(0);
    const t = { ...s, aiBattlefield: [...s.aiBattlefield, card('Island', 'ai')] };
    const done = drain(act(t, 'ai', { type: 'ACTIVATE_ABILITY', cardId: patrol.instanceId, abilityId: waterbendAbility(patrol).id, targetCardId: bears.instanceId }));
    expect(done.ai2Battlefield[0].tapped).toBe(true);
    expect(done.aiBattlefield.every(c => c.tapped)).toBe(true);
  });

  it('only generic mana can be waterbent; the solver taps artifacts first and the source last', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main2' });
    const koi = card('Giant Koi', 'ai');
    const field = [koi, card('Grizzly Bears', 'ai'), card('Ornithopter', 'ai'), card('Grizzly Bears', 'ai')];
    const cost = waterbendAbility(koi).costs[0].cost;
    const paid = solveManaPayment(cost, s.aiManaPool, field, 0, { battlefield: field, abilitySource: koi });
    expect(paid.ok).toBe(true);
    expect(paid.improvise.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Ornithopter']);
    const colored = { ...cost, pips: { ...cost.pips, U: 1 } };
    expect(solveManaPayment(colored, s.aiManaPool, field, 0, { battlefield: field, abilitySource: koi }).ok).toBe(false);
    const nonWater = { ...cost, waterbend: false, improvise: false };
    expect(solveManaPayment(nonWater, s.aiManaPool, field, 0, { battlefield: field, abilitySource: koi }).ok).toBe(false);
  });

  it('the practice AI waterbends after its combat, not before it', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const katara = card('Katara, Bending Prodigy', 'ai');
    s.aiBattlefield = [katara, ...Array.from({ length: 6 }, () => card('Grizzly Bears', 'ai'))];
    s.aiLibrary = [card('Island', 'ai')];
    const before = generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === katara.instanceId);
    expect(before).toBeUndefined();
    const after = generateDummyActions({ ...s, currentPhase: 'main2' }).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === katara.instanceId);
    expect(after).toBeTruthy();
    const withLands = { ...s, aiBattlefield: [katara, ...Array.from({ length: 6 }, () => card('Island', 'ai'))] };
    expect(generateDummyActions(withLands).actions.some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === katara.instanceId)).toBe(true);
  });
});
