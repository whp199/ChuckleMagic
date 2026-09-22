// EDHREC cluster 124 — ninjutsu (CR 702.49).
//
// "Ninjutsu {1}{U} ({1}{U}, Return an unblocked attacker you control to hand:
// Put this card onto the battlefield from your hand tapped and attacking.)"
// A hand ability, open once blockers are declared; the returned creature is a
// cost, whom it attacked rides the payment, and the ninja enters tapped and
// attacking that player, unblocked, never declared as an attacker. Commander
// ninjutsu (Yuriko) works from the command zone too, without commander tax;
// Silver-Fur Master makes each ninjutsu {1} cheaper. Every oracle string in
// the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ninjutsu.json';
import { fourSeatState, twoSeatState, basic } from './deckd.fixture';
import { handActivatableAbilities, manaCostOf, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { validateCosts, payNonManaCosts, autoCostChoices, candidatesFor } from '../abilityCosts';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { respondableOptions } from '../priority';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { aiNinjutsuPlan, generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';
import { staticClauseServed } from '../statics';

let seq = 0;
const card = (name, owner = 'ai', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const lands = (owner, name, colour, n) => Array.from({ length: n }, () => basic(owner, `${name}${++seq}`, name, colour));
const ninjutsuOf = (c) => handActivatableAbilities(c).find(a => a.keyword === 'ninjutsu');
const attacker = (name, owner, defender, over = {}) => card(name, owner, { attacking: true, attackingPlayer: defender, tapped: true, blockedBy: [], ...over });
// ai's declare blockers step, blocks made, its attackers at ai2.
const blocksDone = (over = {}) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareBlockers',
  attackersDeclared: true, blocksDeclared: true, blockTriggersFired: true, blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };

describe('the compiler', () => {
  it('reads ninjutsu as a hand ability with the return cost, the window and the entry', () => {
    const ability = ninjutsuOf(card('Ninja of the Deep Hours'));
    expect(ability).toMatchObject({ kind: 'activated', keyword: 'ninjutsu', activationZone: 'hand', timing: 'instant', confidence: 'exact',
      activationCondition: { kind: 'ninjutsuWindow' }, effects: [{ kind: 'ninjutsu' }] });
    expect(ability.costs).toMatchObject([{ kind: 'mana' }, { kind: 'returnToHand', unblockedAttacker: true }]);
    expect(ninjutsuOf(card('Yuriko, the Tiger’s Shadow'.replace('’', "'")))).toMatchObject({ commanderNinjutsu: true });
    for (const name of ["Nashi, Moon Sage's Scion", 'Fallen Shinobi', 'Prosperous Thief', 'Thousand-Faced Shadow', 'Silent-Blade Oni', 'Silver-Fur Master', 'Ink-Eyes, Servant of Oni']) {
      expect(ninjutsuOf(card(name)), name).toBeTruthy();
    }
  });
  it('claims Silver-Fur Master’s discount and applies it', () => {
    const master = card('Silver-Fur Master', 'ai');
    expect(staticClauseServed(master, 'Ninjutsu abilities you activate cost {1} less to activate.')).toBe(true);
    const deep = ninjutsuOf(card('Ninja of the Deep Hours'));
    expect(manaCostOf(deep, fourSeatState(), 'ai').generic).toBe(1);
    expect(manaCostOf(deep, fourSeatState({ aiBattlefield: [master] }), 'ai').generic).toBe(0);
  });
});

describe('the window and the cost', () => {
  it('opens once blockers are declared, with an unblocked attacker to return', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const ability = ninjutsuOf(ninja);
    const bear = attacker('Grizzly Bears', 'ai', 'ai2');
    expect(validateCosts(ability, ninja, blocksDone({ aiHand: [ninja], aiBattlefield: [bear] }), 'ai').ok).toBe(true);
    expect(validateCosts(ability, ninja, blocksDone({ currentPhase: 'main1', aiHand: [ninja], aiBattlefield: [bear] }), 'ai').ok).toBe(false);
    expect(validateCosts(ability, ninja, blocksDone({ blocksDeclared: false, aiHand: [ninja], aiBattlefield: [bear] }), 'ai').ok).toBe(false);
    const blocked = { ...bear, blockedBy: ['ai2_wall'] };
    expect(validateCosts(ability, ninja, blocksDone({ aiHand: [ninja], aiBattlefield: [blocked] }), 'ai').ok).toBe(false);
  });
  it('returns the chosen attacker and records whom it attacked', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const ability = ninjutsuOf(ninja);
    const bear = attacker('Grizzly Bears', 'ai', 'ai3');
    const s = blocksDone({ aiHand: [ninja], aiBattlefield: [bear] });
    expect(candidatesFor(s, 'ai', ability.costs[1], ninja).map(c => c.instanceId)).toEqual([bear.instanceId]);
    const paid = payNonManaCosts(s, ability, ninja, 'ai', autoCostChoices(s, ability, ninja, 'ai', {}));
    expect(paid.paid.returned).toMatchObject([{ cardId: bear.instanceId, defender: 'ai3' }]);
    expect(paid.mutations).toMatchObject([{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'hand' }]);
  });
});

describe('the entry', () => {
  it('the ninja enters tapped, attacking the returned creature’s player, unblocked, and deals its damage', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const ability = ninjutsuOf(ninja);
    const s = blocksDone({ aiHand: [ninja], aiBattlefield: [] });
    const muts = toMutations(ability, { controller: 'ai', sourceCard: ninja, state: s, costPaid: { returned: [{ cardId: 'x', defender: 'ai2' }] } });
    expect(muts).toMatchObject([{ type: 'NINJUTSU_ENTER', cardId: ninja.instanceId, defender: 'ai2' }]);
    const after = applyMutations(s, muts, 'ai');
    const entered = after.aiBattlefield.find(c => c.name === 'Ninja of the Deep Hours');
    expect(entered).toMatchObject({ tapped: true, attacking: true, attackingPlayer: 'ai2', blockedBy: [] });
    expect(after.aiHand).toHaveLength(0);
    const done = resolveCombatDamageStep({ ...after, currentPhase: 'combatDamage' });
    expect(done.ai2Life).toBe(38);
  });
  it('a ninja no longer in hand does not enter', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const s = blocksDone({ aiHand: [] });
    const after = applyMutations(s, [{ type: 'NINJUTSU_ENTER', cardId: ninja.instanceId, controller: 'ai', defender: 'ai2', sourceName: ninja.name }], 'ai');
    expect(after.aiBattlefield).toHaveLength(0);
    expect(after.logHistory.some(l => /no longer in hand — nothing enters/.test(l))).toBe(true);
  });
  it('commander ninjutsu takes Yuriko from the command zone, with no tax', () => {
    const yuriko = card("Yuriko, the Tiger's Shadow", 'ai', { isCommander: true });
    const s = blocksDone({ aiCommandZone: { commander: yuriko, taxCount: 1, inZone: true } });
    const after = applyMutations(s, [{ type: 'NINJUTSU_ENTER', cardId: yuriko.instanceId, controller: 'ai', defender: 'ai2', commanderNinjutsu: true, sourceName: yuriko.name }], 'ai');
    expect(after.aiBattlefield.find(c => c.name === yuriko.name)).toMatchObject({ attacking: true, attackingPlayer: 'ai2' });
    expect(after.aiCommandZone).toMatchObject({ inZone: false, taxCount: 1 });
  });
});

describe('every seat', () => {
  it('the practice seat swaps its weakest unblocked attacker for a ninja with a payoff', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const bear = attacker('Grizzly Bears', 'ai', 'ai2');
    const s = blocksDone({ aiHand: [ninja], aiBattlefield: [bear, ...lands('ai', 'Island', 'U', 2)] });
    const plan = aiNinjutsuPlan(s);
    expect(plan).toMatchObject({ card: { instanceId: ninja.instanceId }, returned: { instanceId: bear.instanceId } });
    const res = generateDummyActions(s);
    expect(res.actions[0]).toMatchObject({ type: 'CYCLE_CARD', cardId: ninja.instanceId, returnCardId: bear.instanceId });
    expect(validateAiAction(s, res.actions[0]).ok).toBe(true);
    let after = applyAiAction(s, res.actions[0]).state;
    expect(after.aiHand.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Ninja of the Deep Hours']);
    expect(after.stack.at(-1).costPaid.returned[0]).toMatchObject({ defender: 'ai2' });
    after = resolveTop(after);
    expect(after.aiBattlefield.find(c => c.name === 'Ninja of the Deep Hours')).toMatchObject({ attacking: true, attackingPlayer: 'ai2', tapped: true });
  });
  it('the practice seat keeps its commander and its big tokens in combat, and waits for blocks', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const token = attacker('Grizzly Bears', 'ai', 'ai2', { isToken: true });
    expect(aiNinjutsuPlan(blocksDone({ aiHand: [ninja], aiBattlefield: [token, ...lands('ai', 'Island', 'U', 2)] }))).toBeNull();
    const bear = attacker('Grizzly Bears', 'ai', 'ai2');
    expect(aiNinjutsuPlan(blocksDone({ blocksDeclared: false, aiHand: [ninja], aiBattlefield: [bear, ...lands('ai', 'Island', 'U', 2)] }))).toBeNull();
  });
  it('a model seat names the returned attacker; the validator checks it; the prompt explains it', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const bear = attacker('Grizzly Bears', 'ai', 'ai2');
    const s = blocksDone({ aiHand: [ninja], aiBattlefield: [bear, ...lands('ai', 'Island', 'U', 2)] });
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: ninja.instanceId, returnCardId: 'nope' }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: ninja.instanceId, returnCardId: bear.instanceId }).ok).toBe(true);
    expect(compileGameStatePrompt(s)).toMatch(/NINJUTSU: CYCLE_CARD on a ninja returns one of your UNBLOCKED attacking creatures/);
  });
  it('ninjutsu counts as a play the seat can make in the window', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const bear = attacker('Grizzly Bears', 'ai', 'ai2');
    const s = blocksDone({ aiHand: [ninja], aiBattlefield: [bear, ...lands('ai', 'Island', 'U', 2)] });
    expect(respondableOptions(s, 'ai').abilities.some(o => o.ability.keyword === 'ninjutsu')).toBe(true);
    expect(respondableOptions({ ...s, currentPhase: 'main2' }, 'ai').abilities.some(o => o.ability.keyword === 'ninjutsu')).toBe(false);
  });
  it('two seats: the defender is the other player when the attacker carries none', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai');
    const bear = card('Grizzly Bears', 'ai', { attacking: true, tapped: true, blockedBy: [] });
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, aiHand: [ninja], aiBattlefield: [bear] });
    const ability = ninjutsuOf(ninja);
    const paid = payNonManaCosts(s, ability, ninja, 'ai', autoCostChoices(s, ability, ninja, 'ai', {}));
    expect(paid.paid.returned[0].defender).toBe('player');
  });
});
