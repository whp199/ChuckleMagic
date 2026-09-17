// EDHREC cluster 61 — the additional combat phase.
//
// "After this main phase, there is an additional combat phase followed by an
// additional main phase" (Aggravated Assault, Relentless Assault, Seize the
// Day), "After this phase, there is an additional combat phase" (Aurelia,
// Godo, Port Razer, Scourge of the Throne, Karlach, Najeela, Hellkite
// Charger's payoff, Combat Celebrant's exert payoff), Moraug's landfall
// "if it's your main phase" with its "at the beginning of that combat"
// untap, and World at War's "after the second main phase this turn". A
// grant names the phase GROUP it follows; progressPhase lays the rest of the
// turn out as a queue of steps as that group ends. Beside it: the untap
// vocabulary the family prints, "attacks for the first time each turn",
// "whenever you attack", dethrone, exert, and Moraug's per-attack anthem.
//
// Every oracle string in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-extra-combat.json';
import { fourSeatState, perm, basic, SEATS } from './deckd.fixture';
import { compileAbilities, parseEffectAtoms } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { declareAttackers, canAttackSeat } from '../attackers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { validateCosts } from '../abilityCosts';
import { effectiveStats } from '../statics';
import { phaseTriggerKey } from '../phases';
import { attackWantsCombat } from '../attackTiming';
import { progressPhase } from '../../services/gameEngine';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';

const card = (name, owner = 'ai2', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}`, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const bear = (owner, id, over = {}) => perm(owner, id, `Bear ${id}`, 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', enteredAt: 1, ...over });
const mountains = (owner, n) => Array.from({ length: n }, (_, i) => basic(owner, `m${i}`, 'Mountain', 'R'));
const others = (side) => SEATS.filter(s => s !== side);
const stepsFrom = (state, n) => { const out = []; let s = state; for (let i = 0; i < n; i++) { s = progressPhase(s); out.push(s.currentPhase); } return { steps: out, state: s }; };
const grant = (state, over = {}) => applyMutations(state, [{ type: 'ADD_COMBAT_PHASE', after: 'phase', main: false, sourceName: 'Test', controller: state.activePlayer, ...over }], state.activePlayer);
const COMBAT = ['beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat'];
const attack = (state, side, entries) => { const r = declareAttackers(state, side, entries); expect(r.refused).toEqual([]); return r; };
const atDeclare = (side, over = {}) => fourSeatState({ activePlayer: side, priorityPlayer: side, currentPhase: 'declareAttackers', ...over });
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r; };

describe('the compiler', () => {
  it('reads the four grant sentences, the rider, and the untap vocabulary', () => {
    expect(parseEffectAtoms('After this main phase, there is an additional combat phase followed by an additional main phase.')).toMatchObject([{ kind: 'extraCombat', after: 'mainPhase', main: true }]);
    expect(parseEffectAtoms('After this phase, there is an additional combat phase.')).toMatchObject([{ kind: 'extraCombat', after: 'phase', main: false }]);
    expect(parseEffectAtoms("there's an additional combat phase after this phase. At the beginning of that combat, untap all creatures you control.")).toMatchObject([{ kind: 'extraCombat', after: 'phase', untapAtCombat: 'creatures' }]);
    expect(parseEffectAtoms("After the second main phase this turn, there's an additional combat phase followed by an additional main phase. At the beginning of that combat, untap all creatures that attacked this turn.")).toMatchObject([{ kind: 'extraCombat', after: 'secondMain', main: true, untapAtCombat: 'attacked' }]);
    expect(parseEffectAtoms('At the beginning of that combat, untap all creatures you control.')).toMatchObject([{ kind: 'unparsed' }]);
    expect(parseEffectAtoms('Untap all attacking creatures. They gain trample, lifelink, and haste until end of turn.')).toMatchObject([{ kind: 'untapAll', filter: 'attacking' }, { kind: 'grantAttacking', keywords: ['trample', 'lifelink', 'haste'] }]);
    expect(parseEffectAtoms('They gain first strike until end of turn.')).toMatchObject([{ kind: 'unparsed' }]);
    expect(parseEffectAtoms('untap each creature you control')).toMatchObject([{ kind: 'untapAll', filter: 'creatures' }]);
    expect(parseEffectAtoms('untap it and all Samurai you control')).toMatchObject([{ kind: 'untapAll', filter: 'subtype', subtype: 'Samurai', includeSelf: true }]);
    expect(parseEffectAtoms('untap all other creatures you control and after this phase, there is an additional combat phase')).toMatchObject([{ kind: 'untapAll', filter: 'creatures', excludeSelf: true }, { kind: 'extraCombat', after: 'phase' }]);
  });
  it('every card in the family compiles whole', () => {
    const expectParsed = (name, kind, extra = {}) => {
      const abilities = compileAbilities(card(name));
      const found = abilities.find(a => a.kind === kind && (a.effects || []).some(e => e.kind === 'extraCombat' || e.kind === 'ifYouDo'));
      expect(found, name).toBeTruthy();
      expect(found.confidence, name).toBe('parsed');
      expect(found).toMatchObject(extra);
      return abilities;
    };
    expectParsed('Aggravated Assault', 'activated', { timing: 'sorcery' });
    expectParsed('Aurelia, the Warleader', 'triggered');
    expectParsed('Moraug, Fury of Akoum', 'triggered', { interveningIf: { kind: 'yourMainPhase' } });
    expectParsed('Relentless Assault', 'spell');
    expectParsed('Seize the Day', 'spell');
    expectParsed('World at War', 'spell');
    expectParsed('Port Razer', 'triggered');
    expectParsed('Godo, Bandit Warlord', 'triggered');
    expectParsed('Scourge of the Throne', 'triggered', { interveningIf: { kind: 'attackingMostLife' } });
    expectParsed('Hellkite Charger', 'triggered');
    expectParsed('Karlach, Fury of Avernus', 'triggered', { interveningIf: { kind: 'firstCombatOfTurn' } });
    expectParsed('Najeela, the Blade-Blossom', 'activated', { activationPhase: 'combat' });
    expectParsed('Combat Celebrant', 'triggered', { exertGate: true });
    expect(compileAbilities(card('Scourge of the Throne')).find(a => a.keyword === 'dethrone')).toMatchObject({ kind: 'triggered', interveningIf: { kind: 'attackingMostLife' } });
    expect(compileAbilities(card('Moraug, Fury of Akoum')).filter(a => a.kind === 'static')).toHaveLength(1);
    expect(compileAbilities(card('Port Razer')).filter(a => a.kind === 'static')).toHaveLength(1);
    expect(triggerEventsOf('Whenever you attack')).toEqual(['attackDeclared']);
  });
});

describe('the turn', () => {
  it('a grant in the first main phase: the additional combat and main phase come first, then the combat the turn owed', () => {
    let s = fourSeatState({ currentPhase: 'main1' });
    s = grant(s, { after: 'mainPhase', main: true, sourceName: 'Aggravated Assault' });
    expect(s.extraCombats).toEqual([{ after: 'main1', main: true, untapAtCombat: null, source: 'Aggravated Assault', controller: 'ai2' }]);
    expect(s.logHistory.at(-1)).toMatch(/An additional combat phase followed by an additional main phase is created after this main phase \("Aggravated Assault"\)/);
    const { steps, state } = stepsFrom(s, 14);
    expect(steps).toEqual([...COMBAT, 'main2', ...COMBAT, 'main2', 'end', 'untap']);
    expect(state.activePlayer).toBe('ai3');
    expect(state.extraCombats).toEqual([]); expect(state.phaseQueue).toEqual([]); expect(state.combatOrdinal).toBe(0);
  });
  it('a grant in the second main phase, and one inside combat, each add a combat where the sentence says', () => {
    let s = grant(fourSeatState({ currentPhase: 'main2' }), { after: 'mainPhase', main: true });
    expect(stepsFrom(s, 8).steps).toEqual([...COMBAT, 'main2', 'end', 'untap']);
    s = grant(fourSeatState({ currentPhase: 'declareAttackers' }), { after: 'phase', main: false });
    expect(s.extraCombats[0].after).toBe('combat');
    const { steps, state } = stepsFrom(s, 3);
    expect(steps).toEqual(['declareBlockers', 'combatDamage', 'endCombat']);
    expect(stepsFrom(state, 8).steps).toEqual([...COMBAT, 'main2', 'end', 'untap']);
  });
  it('the combat ordinal counts each combat of the turn and re-keys the step trigger latch', () => {
    let s = grant(fourSeatState({ currentPhase: 'main2' }), { after: 'mainPhase', main: false });
    s = progressPhase(s);
    expect(s.currentPhase).toBe('beginCombat');
    expect(s.combatOrdinal).toBe(1);
    const first = phaseTriggerKey(s);
    s = grant(s, { after: 'phase' });
    const { state } = stepsFrom(s, 5);
    expect(state.currentPhase).toBe('beginCombat');
    expect(state.combatOrdinal).toBe(2);
    expect(phaseTriggerKey(state)).not.toBe(first);
  });
  it('"after the second main phase this turn" waits for it, and the rider untaps the turn’s attackers as that combat begins', () => {
    const attacker = bear('ai2', 'a', { tapped: true });
    const bystander = bear('ai2', 'b', { tapped: true });
    let s = fourSeatState({ currentPhase: 'main1', ai2Battlefield: [attacker, bystander], attackedCreatureRefsThisTurn: [{ controller: 'ai2', cardId: attacker.instanceId, enteredAt: 1 }] });
    s = grant(s, { after: 'secondMain', main: true, untapAtCombat: 'attacked', sourceName: 'World at War' });
    expect(s.extraCombats[0]).toMatchObject({ after: 'main2', main: true, untapAtCombat: 'attacked' });
    const { steps, state } = stepsFrom(s, 7);
    expect(steps).toEqual([...COMBAT, 'main2', 'beginCombat']);
    expect(state.ai2Battlefield.find(c => c.instanceId === attacker.instanceId).tapped).toBe(false);
    expect(state.ai2Battlefield.find(c => c.instanceId === bystander.instanceId).tapped).toBe(true);
    expect(state.logHistory.some(l => /\[Combat\] AI2 untaps "Bear a" at the beginning of the additional combat \("World at War"\)/.test(l))).toBe(true);
    expect(state.pendingCombatUntap).toBeNull();
  });
  it('a grant outside a main or combat phase is refused with a line, and a turn holds at most eight combats', () => {
    let s = grant(fourSeatState({ currentPhase: 'upkeep' }), { after: 'phase' });
    expect(s.extraCombats || []).toEqual([]);
    expect(s.logHistory.at(-1)).toMatch(/no additional combat phase — this is not a main or combat phase/);
    s = fourSeatState({ currentPhase: 'main2', combatOrdinal: 1 });
    for (let i = 0; i < 9; i++) s = grant(s, { after: 'mainPhase' });
    expect(s.extraCombats).toHaveLength(7);
    expect(s.logHistory.at(-1)).toMatch(/no further additional combat phase this turn/);
  });
  it('the records survive a capture and a load, and the attacked-seat list follows the seat swap', async () => {
    let s = fourSeatState({ currentPhase: 'main2', ai2Battlefield: [bear('ai2', 'a', { attacksThisTurn: 2, attackedSeatsThisTurn: ['ai3', 'ai'], exertedThisTurn: true, skipNextUntap: true })] });
    s = grant(s, { after: 'mainPhase', main: true, untapAtCombat: 'creatures' });
    s = progressPhase(s);
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]);
    expect(loaded.state.phaseQueue).toEqual(s.phaseQueue);
    expect(loaded.state.combatOrdinal).toBe(1);
    expect(loaded.state.ai2Battlefield[0]).toMatchObject({ attacksThisTurn: 2, attackedSeatsThisTurn: ['ai3', 'ai'], exertedThisTurn: true, skipNextUntap: true });
    // The authored form carries the same records (its load fetches cards by name).
    const spec = toScenario(loaded.state);
    expect(spec).toMatchObject({ phaseQueue: s.phaseQueue, combatOrdinal: 1 });
    expect(spec.ai2.battlefield[0]).toMatchObject({ attacksThisTurn: 2, attackedSeatsThisTurn: ['ai3', 'ai'], exertedThisTurn: true, skipNextUntap: true });
    const view = viewFor(s, 'ai2');
    expect(view.aiBattlefield[0].attackedSeatsThisTurn).toEqual(['ai3', 'ai2']);
    expect(fromView(view, 'ai2')).toEqual(s);
  });
});

describe('the attack triggers', () => {
  it.each(SEATS)('%s: Aurelia’s first attack of the turn untaps its creatures and grants the combat; its second does not', (side) => {
    const defender = others(side)[0];
    const aurelia = card('Aurelia, the Warleader', side);
    const tappedBear = bear(side, 'x', { tapped: true });
    let s = atDeclare(side, { [`${side}Battlefield`]: [aurelia, tappedBear] });
    s = attack(s, side, [{ cardId: aurelia.instanceId, defender }]).state;
    expect(s.stack).toHaveLength(0);
    expect(s[`${side}Battlefield`].find(c => c.instanceId === tappedBear.instanceId).tapped).toBe(false);
    expect(s.extraCombats).toEqual([{ after: 'combat', main: false, untapAtCombat: null, source: 'Aurelia, the Warleader', controller: side }]);
    expect(s[`${side}Battlefield`].find(c => c.name === 'Aurelia, the Warleader')).toMatchObject({ attacksThisTurn: 1, attackedSeatsThisTurn: [defender] });
    // The additional combat: Aurelia attacks again, and the trigger stays quiet.
    let again = { ...s, currentPhase: 'declareAttackers', attackersDeclared: false, extraCombats: [], [`${side}Battlefield`]: s[`${side}Battlefield`].map(c => ({ ...c, attacking: false, attackingPlayer: undefined, tapped: c.instanceId === tappedBear.instanceId })) };
    again = attack(again, side, [{ cardId: aurelia.instanceId, defender }]).state;
    expect(again.extraCombats).toEqual([]);
    expect(again[`${side}Battlefield`].find(c => c.instanceId === tappedBear.instanceId).tapped).toBe(true);
  });
  it('a gated self attack trigger that does not fire reaches the stack neither stamped nor unstamped, even when the bus is forced to the stack', () => {
    const aurelia = card('Aurelia, the Warleader', 'ai2', { attacking: true, attackingPlayer: 'ai3' });
    let s = fourSeatState({ currentPhase: 'declareAttackers', ai2Battlefield: [aurelia, bear('ai2', 'h', { tapped: true })] });
    // The additional combat: Aurelia's second attack of the turn.
    const second = emitEvent(s, { type: 'attack', controller: 'ai2', subject: aurelia, defender: 'ai3', payload: { firstAttackThisTurn: false, defender: 'ai3' } }, { forceStackTriggers: true });
    expect(second.state.stack).toHaveLength(0);
    expect(second.state.extraCombats || []).toEqual([]);
    const first = emitEvent(s, { type: 'attack', controller: 'ai2', subject: aurelia, defender: 'ai3', payload: { firstAttackThisTurn: true, defender: 'ai3' } }, { forceStackTriggers: true });
    expect(first.state.stack).toHaveLength(1);
    expect(first.state.stack[0].card.ability?.effects?.map(e => e.kind)).toEqual(['untapAll', 'extraCombat']);
    // Dethrone at a player who does not have the most life: nothing, not a wrapper for the enactor.
    const scourge = card('Scourge of the Throne', 'ai2', { attacking: true, attackingPlayer: 'player' });
    let t = fourSeatState({ currentPhase: 'declareAttackers', ai2Battlefield: [scourge], ai3Life: 40, aiLife: 25, ai2Life: 25, playerLife: 30 });
    const low = emitEvent(t, { type: 'attack', controller: 'ai2', subject: scourge, defender: 'player', payload: { firstAttackThisTurn: true, defender: 'player' } }, { forceStackTriggers: true });
    expect(low.state.stack).toHaveLength(0);
    const high = emitEvent({ ...t, ai3Life: 20 }, { type: 'attack', controller: 'ai2', subject: scourge, defender: 'player', payload: { firstAttackThisTurn: true, defender: 'player' } }, { forceStackTriggers: true });
    expect(high.state.stack.map(i => i.card.name).sort()).toEqual(['Scourge of the Throne Attack Trigger', 'Scourge of the Throne Attack Trigger']);
    expect(high.state.stack.every(i => !!i.card.ability)).toBe(true);
  });
  it('Godo untaps itself and its Samurai, not a Bear', () => {
    const godo = card('Godo, Bandit Warlord');
    const samurai = card("Konda's Hatamoto", 'ai2', { tapped: true });
    const bystander = bear('ai2', 'b', { tapped: true });
    let s = atDeclare('ai2', { ai2Battlefield: [godo, samurai, bystander] });
    s = attack(s, 'ai2', [{ cardId: godo.instanceId, defender: 'ai3' }]).state;
    const by = (id) => s.ai2Battlefield.find(c => c.instanceId === id);
    expect(by(godo.instanceId).tapped).toBe(false);
    expect(by(samurai.instanceId).tapped).toBe(false);
    expect(by(bystander.instanceId).tapped).toBe(true);
    expect(s.extraCombats).toHaveLength(1);
  });
  it('Scourge of the Throne: attacking the player with the most life untaps the attackers, grants the combat, and dethrone grows it', () => {
    const scourge = card('Scourge of the Throne');
    const helper = bear('ai2', 'h');
    let s = atDeclare('ai2', { ai2Battlefield: [scourge, helper], ai3Life: 40, playerLife: 30, aiLife: 25 });
    s = attack(s, 'ai2', [{ cardId: scourge.instanceId, defender: 'ai3' }, { cardId: helper.instanceId, defender: 'ai3' }]).state;
    expect(s.ai2Battlefield.every(c => !c.tapped)).toBe(true);
    expect(s.extraCombats).toHaveLength(1);
    expect(s.ai2Battlefield.find(c => c.instanceId === scourge.instanceId).counters['+1/+1']).toBe(1);
    // Attacking a player who does not have the most life: nothing.
    let t = atDeclare('ai2', { ai2Battlefield: [card('Scourge of the Throne'), bear('ai2', 'h')], ai3Life: 40, playerLife: 30 });
    t = attack(t, 'ai2', [{ cardId: 'ai2_ScourgeoftheThrone', defender: 'player' }]).state;
    expect(t.extraCombats || []).toEqual([]);
    expect(t.ai2Battlefield.find(c => c.name === 'Scourge of the Throne').counters['+1/+1'] || 0).toBe(0);
    expect(t.ai2Battlefield.find(c => c.name === 'Scourge of the Throne').tapped).toBe(true);
  });
  it('Karlach: "whenever you attack" stacks once per declaration in the first combat, untaps the attackers with first strike, and never in a second combat', () => {
    const karlach = card('Karlach, Fury of Avernus');
    const helper = bear('ai2', 'h');
    let s = atDeclare('ai2', { ai2Battlefield: [karlach, helper] });
    s = attack(s, 'ai2', [{ cardId: karlach.instanceId, defender: 'ai3' }, { cardId: helper.instanceId, defender: 'player' }]).state;
    expect(s.stack.filter(i => i.card.name === 'Karlach, Fury of Avernus Attack Trigger')).toHaveLength(1);
    expect(s.stack[0].card.ability?.interveningIf).toEqual({ kind: 'firstCombatOfTurn' });
    s = resolveTop(s).state;
    expect(s.ai2Battlefield.every(c => !c.tapped)).toBe(true);
    expect(effectiveStats(s, s.ai2Battlefield[1]).power).toBe(2);
    expect(s.ai2Battlefield.every(c => (c.tempFlags || c.grantedKeywords || c.flags || []).includes?.('first strike') || JSON.stringify(c).includes('first strike'))).toBe(true);
    expect(s.extraCombats).toHaveLength(1);
    let second = atDeclare('ai2', { ai2Battlefield: [card('Karlach, Fury of Avernus'), bear('ai2', 'h')], combatOrdinal: 2 });
    second = attack(second, 'ai2', [{ cardId: 'ai2_KarlachFuryofAvernus', defender: 'ai3' }]).state;
    expect(second.stack).toHaveLength(0);
    expect(second.extraCombats || []).toEqual([]);
  });
  it('Port Razer: combat damage to a player untaps its controller’s creatures and grants the combat, and it can’t attack that player again this turn', () => {
    const razer = card('Port Razer', 'ai2', { attacking: true, attackingPlayer: 'ai3', tapped: true, attackedSeatsThisTurn: ['ai3'] });
    const helper = bear('ai2', 'h', { tapped: true });
    let s = fourSeatState({ currentPhase: 'combatDamage', ai2Battlefield: [razer, helper] });
    s = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'ai2', subject: razer, payload: { damage: 4, defender: 'ai3', targetKind: 'player', isCombat: true } }).state;
    expect(s.ai2Battlefield.every(c => !c.tapped)).toBe(true);
    expect(s.extraCombats).toEqual([expect.objectContaining({ after: 'combat', source: 'Port Razer' })]);
    expect(canAttackSeat(razer, 'ai3')).toBe(false);
    expect(canAttackSeat(razer, 'player')).toBe(true);
    const declared = declareAttackers({ ...s, currentPhase: 'declareAttackers', attackersDeclared: false, ai2Battlefield: s.ai2Battlefield.map(c => ({ ...c, attacking: false, attackingPlayer: undefined })) }, 'ai2', [{ cardId: razer.instanceId, defender: 'ai3' }]);
    expect(declared.refused.map(r => r.reason)).toEqual([`"Port Razer" can't attack AI3.`]);
  });
  it('Hellkite Charger: the practice seat pays {5}{R}{R} for the untap and the combat', () => {
    const charger = card('Hellkite Charger');
    const helper = bear('ai2', 'h');
    let s = atDeclare('ai2', { ai2Battlefield: [charger, helper, ...mountains('ai2', 7)] });
    s = attack(s, 'ai2', [{ cardId: charger.instanceId, defender: 'ai3' }, { cardId: helper.instanceId, defender: 'ai3' }]).state;
    expect(s.stack).toHaveLength(1);
    s = resolveTop(s).state;
    expect(s.logHistory.some(l => /\[Pay-gate\] "Hellkite Charger": AI2 pays/.test(l))).toBe(true);
    expect(s.ai2Battlefield.filter(c => /^Bear|Hellkite/.test(c.name)).every(c => !c.tapped)).toBe(true);
    expect(s.ai2Battlefield.filter(c => c.name === 'Mountain' && c.tapped)).toHaveLength(7);
    expect(s.extraCombats).toHaveLength(1);
  });
  it('Moraug: a land in its controller’s main phase grants the combat with its untap; in combat it does not, and the anthem counts each attack', () => {
    const moraug = card('Moraug, Fury of Akoum', 'ai2', { attacksThisTurn: 2 });
    const tappedBear = bear('ai2', 'b', { tapped: true, attacksThisTurn: 1 });
    let s = fourSeatState({ currentPhase: 'main2', ai2Battlefield: [moraug, tappedBear] });
    expect(effectiveStats(s, moraug).power).toBe(8);
    expect(effectiveStats(s, tappedBear).power).toBe(3);
    const land = basic('ai2', 'new', 'Mountain', 'R');
    s = emitEvent({ ...s, ai2Battlefield: [...s.ai2Battlefield, land] }, { type: 'landfall', controller: 'ai2', subject: land }).state;
    expect(s.extraCombats).toEqual([{ after: 'main2', main: false, untapAtCombat: 'creatures', source: 'Moraug, Fury of Akoum', controller: 'ai2' }]);
    s = progressPhase(s);
    expect(s.currentPhase).toBe('beginCombat');
    expect(s.ai2Battlefield.find(c => c.instanceId === tappedBear.instanceId).tapped).toBe(false);
    let t = fourSeatState({ currentPhase: 'declareAttackers', ai2Battlefield: [card('Moraug, Fury of Akoum')] });
    t = emitEvent({ ...t, ai2Battlefield: [...t.ai2Battlefield, land] }, { type: 'landfall', controller: 'ai2', subject: land }).state;
    expect(t.extraCombats || []).toEqual([]);
    expect(t.stack).toHaveLength(0);
  });
});

describe('exert', () => {
  const celebrantBoard = (side = 'ai2') => atDeclare(side, { [`${side}Battlefield`]: [card('Combat Celebrant', side), bear(side, 'h')] });
  it('the practice seat exerts when another creature attacks: the others untap, the combat is granted, and the object is spent for the turn', () => {
    let s = celebrantBoard();
    s = attack(s, 'ai2', [{ cardId: 'ai2_CombatCelebrant', defender: 'ai3' }, { cardId: 'ai2_h', defender: 'ai3' }]).state;
    expect(s.stack).toHaveLength(1);
    expect(s.stack[0].card.ability?.exertGate).toBe(true);
    s = resolveTop(s).state;
    const celebrant = s.ai2Battlefield.find(c => c.name === 'Combat Celebrant');
    expect(celebrant).toMatchObject({ tapped: true, skipNextUntap: true, exertedThisTurn: true });
    expect(s.ai2Battlefield.find(c => c.instanceId === 'ai2_h').tapped).toBe(false);
    expect(s.extraCombats).toHaveLength(1);
    expect(s.logHistory.some(l => /\[Exert\] "Combat Celebrant" is exerted/.test(l))).toBe(true);
    // Attacking again this turn: no trigger at all.
    let again = { ...s, attackersDeclared: false, extraCombats: [], ai2Battlefield: s.ai2Battlefield.map(c => ({ ...c, attacking: false, attackingPlayer: undefined, tapped: false })) };
    again = attack(again, 'ai2', [{ cardId: 'ai2_CombatCelebrant', defender: 'ai3' }]).state;
    expect(again.stack).toHaveLength(0);
  });
  it('alone, the practice seat declines; a human is asked as a may whose first atom is the exert', () => {
    let s = atDeclare('ai2', { ai2Battlefield: [card('Combat Celebrant')] });
    s = attack(s, 'ai2', [{ cardId: 'ai2_CombatCelebrant', defender: 'ai3' }]).state;
    s = resolveTop(s).state;
    expect(s.ai2Battlefield[0].exertedThisTurn).toBeUndefined();
    expect(s.logHistory.some(l => /doesn't exert "Combat Celebrant"/.test(l))).toBe(true);
    let h = celebrantBoard('player');
    h.seats.player.kind = 'human';
    h = attack(h, 'player', [{ cardId: 'player_CombatCelebrant', defender: 'ai3' }, { cardId: 'player_h', defender: 'ai3' }]).state;
    const r = resolveScriptedItem(h, h.stack.at(-1));
    expect(r.handled).toBe(true);
    expect(r.requests[0]).toMatchObject({ type: 'mayGate', sourceCardName: 'Combat Celebrant' });
    expect(r.requests[0].mayEffects.map(e => e.kind)).toEqual(['exertSelf', 'untapAll', 'extraCombat']);
  });
});

describe('the spells and the activation', () => {
  it('Relentless Assault untaps the turn’s attackers and grants the combat and main phase', () => {
    const attacker = bear('ai2', 'a', { tapped: true });
    const idle = bear('ai2', 'b', { tapped: true });
    let s = fourSeatState({ currentPhase: 'main2', ai2Battlefield: [attacker, idle], attackedCreatureRefsThisTurn: [{ controller: 'ai2', cardId: attacker.instanceId, enteredAt: 1 }] });
    s.stack = [{ instanceId: 'ra', card: card('Relentless Assault'), controller: 'ai2', targetCardId: null, countered: false }];
    s = resolveTop(s).state;
    expect(s.ai2Battlefield.find(c => c.instanceId === attacker.instanceId).tapped).toBe(false);
    expect(s.ai2Battlefield.find(c => c.instanceId === idle.instanceId).tapped).toBe(true);
    expect(s.extraCombats).toEqual([{ after: 'main2', main: true, untapAtCombat: null, source: 'Relentless Assault', controller: 'ai2' }]);
  });
  it('Najeela’s activation is combat-only; Aggravated Assault’s is a sorcery', () => {
    const najeela = card('Najeela, the Blade-Blossom');
    const ability = compileAbilities(najeela).find(a => a.kind === 'activated');
    const pool = { W: 1, U: 1, B: 1, R: 1, G: 1, C: 0 };
    expect(validateCosts(ability, najeela, fourSeatState({ currentPhase: 'main1', ai2ManaPool: pool, ai2Battlefield: [najeela] }), 'ai2').ok).toBe(false);
    expect(validateCosts(ability, najeela, fourSeatState({ currentPhase: 'main1', ai2ManaPool: pool, ai2Battlefield: [najeela] }), 'ai2').reason).toBe('Activate only during combat.');
    expect(validateCosts(ability, najeela, fourSeatState({ currentPhase: 'declareAttackers', ai2ManaPool: pool, ai2Battlefield: [najeela] }), 'ai2').ok).toBe(true);
    const assault = compileAbilities(card('Aggravated Assault')).find(a => a.kind === 'activated');
    expect(assault.timing).toBe('sorcery');
  });
  it('the practice seat activates Aggravated Assault in its second main phase after attacking, and not in its first', () => {
    const attacker = bear('ai', 'a', { tapped: true });
    const board = (phase, refs) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: phase, aiBattlefield: [card('Aggravated Assault', 'ai'), attacker, ...mountains('ai', 5)], attackedCreatureRefsThisTurn: refs, landsPlayedThisTurn: 1, hasPlayedLandThisTurn: true });
    const after = generateDummyActions(board('main2', [{ controller: 'ai', cardId: attacker.instanceId, enteredAt: 1 }]));
    expect(after.actions.some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === 'ai_AggravatedAssault')).toBe(true);
    const before = generateDummyActions(board('main1', []));
    expect(before.actions.some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === 'ai_AggravatedAssault')).toBe(false);
  });
  it('a main-2 attack declaration walks to a pending additional combat', () => {
    const view = { activePlayer: 'ai', stack: [], currentPhase: 'main2', extraCombats: [{ after: 'main2' }] };
    expect(attackWantsCombat(view)).toBe(true);
    expect(attackWantsCombat({ ...view, extraCombats: [] })).toBe(false);
    expect(attackWantsCombat({ ...view, extraCombats: [{ after: 'combat' }] })).toBe(false);
  });
});
