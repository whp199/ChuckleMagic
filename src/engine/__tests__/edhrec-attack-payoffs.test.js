// EDHREC cluster 63 — the attack payoffs.
//
// Adeline's "for each opponent, create a 1/1 … token that's tapped and
// attacking that player", Hero of Bladehold's battle cry and its two Soldiers
// "that are tapped and attacking", Goblin Rabblemaster's "Other Goblin
// creatures you control attack each combat if able" and "it gets +1/+0 …
// for each other attacking Goblin", Legion Warboss's mentor and its token
// that "gains haste until end of turn and attacks this combat if able",
// Shared Animosity's shared-type pump, and Reconnaissance's removal from
// combat. Every oracle string in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attack-payoffs.json';
import { fourSeatState, perm, SEATS } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { declareAttackers } from '../attackers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';
import { announceZoneTargets, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { mustAttackServed } from '../../services/triggers';
import { toScenario, loadScenario } from '../../services/scenario';

const card = (name, owner = 'ai2', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}`, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const goblin = (owner, id, over = {}) => perm(owner, id, `Goblin ${id}`, 'Creature — Goblin', { manaCost: '{R}', cmc: 1, power: '1', toughness: '1', enteredAt: 1, ...over });
const bear = (owner, id, over = {}) => perm(owner, id, `Bear ${id}`, 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', enteredAt: 1, ...over });
const others = (side) => SEATS.filter(x => x !== side);
const atDeclare = (side, over = {}) => fourSeatState({ activePlayer: side, priorityPlayer: side, currentPhase: 'declareAttackers', ...over });
const attack = (s, side, entries) => { const r = declareAttackers(s, side, entries); expect(r.refused).toEqual([]); return r.state; };
const power = (s, c) => effectiveStats(s, c).power;
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };
// The attack triggers sit on the stack after the declaration (CR 508.2); the
// table resolves them top down.
const drain = (s) => { let n = s; let guard = 8; while (n.stack.length && guard-- > 0) n = resolveTop(n); expect(n.stack).toHaveLength(0); return n; };

describe('the compiler', () => {
  it('reads every card in the family', () => {
    const parsed = (name) => compileAbilities(card(name)).filter(a => a.kind === 'triggered' || a.kind === 'activated');
    expect(parsed('Adeline, Resplendent Cathar')[0]).toMatchObject({ trigger: 'Whenever you attack', confidence: 'parsed', effects: [{ kind: 'token', attacking: true, tapped: true, perOpponent: true }] });
    const hero = parsed('Hero of Bladehold');
    expect(hero.map(a => a.keyword)).toContain('battle cry');
    expect(hero.find(a => !a.keyword)).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'token', amount: 2, attacking: true, tapped: true }] });
    const rabble = compileAbilities(card('Goblin Rabblemaster'));
    expect(rabble.find(a => a.kind === 'static')).toBeTruthy();
    expect(mustAttackServed('Other Goblin creatures you control attack each combat if able.')).toBe(true);
    expect(rabble.find(a => /attacks$/.test(a.trigger || ''))).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'attackingCountPump', power: 1, toughness: 0, subtype: 'Goblin' }] });
    const warboss = compileAbilities(card('Legion Warboss'));
    expect(warboss.find(a => a.keyword === 'mentor')).toMatchObject({ mentor: true, effects: [{ kind: 'counter', target: 'target attacking creature with lesser power' }] });
    expect(warboss.find(a => /beginning of combat/.test(a.trigger || ''))).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'token', mustAttackThisCombat: true, grantedKeywords: ['haste'], temporaryKeywords: ['haste'] }] });
    expect(parsed('Shared Animosity')[0]).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'attackingCountPump', shared: true }] });
    expect(parsed('Reconnaissance')[0]).toMatchObject({ kind: 'activated', confidence: 'parsed', effects: [{ kind: 'removeFromCombat', target: 'attacking creature you control', untap: true }] });
  });
});

describe('at the table', () => {
  it.each(SEATS)('%s: Hero of Bladehold attacks — two Soldiers enter tapped and attacking the same player, and battle cry pumps the other attacker', (side) => {
    const defender = others(side)[0];
    const hero = card('Hero of Bladehold', side);
    const b = bear(side, 'b');
    let s = atDeclare(side, { [`${side}Battlefield`]: [hero, b] });
    s = attack(s, side, [{ cardId: hero.instanceId, defender }, { cardId: b.instanceId, defender }]);
    expect(s.stack.map(i => i.card.ability?.keyword || 'token')).toEqual(['battle cry', 'token']);
    s = drain(s);
    const soldiers = s[`${side}Battlefield`].filter(c => /Soldier/.test(c.name));
    expect(soldiers).toHaveLength(2);
    expect(soldiers.every(c => c.attacking && c.tapped && c.attackingPlayer === defender)).toBe(true);
    expect(power(s, s[`${side}Battlefield`].find(c => c.instanceId === b.instanceId))).toBe(3);
    expect(power(s, s[`${side}Battlefield`].find(c => c.name === 'Hero of Bladehold'))).toBe(3);
  });
  it('Adeline attacks: one Human token attacking each opponent', () => {
    const adeline = card('Adeline, Resplendent Cathar');
    let s = atDeclare('ai2', { ai2Battlefield: [adeline] });
    s = attack(s, 'ai2', [{ cardId: adeline.instanceId, defender: 'ai3' }]);
    s = drain(s);
    const humans = s.ai2Battlefield.filter(c => /Human/.test(c.name) && c.isToken);
    expect(humans).toHaveLength(3);
    expect(humans.map(c => c.attackingPlayer).sort()).toEqual(['ai', 'ai3', 'player']);
    expect(humans.every(c => c.attacking && c.tapped)).toBe(true);
  });
  it('Goblin Rabblemaster: its Goblins must attack, a Bear may stay home, and it grows by the other attacking Goblins', () => {
    const rabble = card('Goblin Rabblemaster');
    let s = atDeclare('ai2', { ai2Battlefield: [rabble, goblin('ai2', 'g1'), goblin('ai2', 'g2'), bear('ai2', 'b')] });
    s = drain(attack(s, 'ai2', [{ cardId: rabble.instanceId, defender: 'ai3' }]));
    const by = (id) => s.ai2Battlefield.find(c => c.instanceId === id);
    expect(by('ai2_g1').attacking).toBe(true);
    expect(by('ai2_g2').attacking).toBe(true);
    expect(by('ai2_b').attacking).toBeFalsy();
    expect(power(s, by(rabble.instanceId))).toBe(4);
    // Nobody named at all: the Goblins still go, the Rabblemaster itself does not have to.
    let t = atDeclare('ai2', { ai2Battlefield: [card('Goblin Rabblemaster'), goblin('ai2', 'g1')] });
    t = attack(t, 'ai2', []);
    expect(t.ai2Battlefield.find(c => c.instanceId === 'ai2_g1').attacking).toBe(true);
    expect(t.ai2Battlefield.find(c => c.name === 'Goblin Rabblemaster').attacking).toBeFalsy();
  });
  it('Legion Warboss: the combat token has haste for the turn and must attack; mentor grows an attacking creature with lesser power', () => {
    const warboss = card('Legion Warboss');
    let s = fourSeatState({ currentPhase: 'beginCombat', ai2Battlefield: [warboss] });
    s = emitEvent(s, { type: 'beginCombat', controller: 'ai2', subjectController: 'ai2' }).state;
    const token = s.ai2Battlefield.find(c => c.isToken && /Goblin/.test(c.name));
    expect(token).toBeTruthy();
    expect(token.mustAttackThisTurn).toBe(true);
    expect(token.tempGrants).toContain('haste');
    s = { ...s, currentPhase: 'declareAttackers', priorityPlayer: 'ai2' };
    s = attack(s, 'ai2', [{ cardId: warboss.instanceId, defender: 'ai3' }]);
    expect(s.ai2Battlefield.find(c => c.instanceId === token.instanceId).attacking).toBe(true);
    const mentor = s.stack.find(i => i.card.ability?.mentor);
    expect(mentor).toBeTruthy();
    const spec = announcedTriggerSpec(mentor);
    expect(zoneTargetCandidates(s, spec, 'ai2').map(c => c.instanceId)).toEqual([token.instanceId]);
    s = announceZoneTargets(s);
    expect(s.stack.find(i => i.card.ability?.mentor).targetCardId).toBe(token.instanceId);
    s = resolveTop(s);
    expect(s.ai2Battlefield.find(c => c.instanceId === token.instanceId).counters['+1/+1']).toBe(1);
  });
  it('Shared Animosity: each attacking Goblin grows by the other, the Bear does not', () => {
    let s = atDeclare('ai2', { ai2Battlefield: [card('Shared Animosity'), goblin('ai2', 'g1'), goblin('ai2', 'g2'), bear('ai2', 'b')] });
    s = drain(attack(s, 'ai2', [{ cardId: 'ai2_g1', defender: 'ai3' }, { cardId: 'ai2_g2', defender: 'ai3' }, { cardId: 'ai2_b', defender: 'ai3' }]));
    const by = (id) => s.ai2Battlefield.find(c => c.instanceId === id);
    expect(power(s, by('ai2_g1'))).toBe(2);
    expect(power(s, by('ai2_g2'))).toBe(2);
    expect(power(s, by('ai2_b'))).toBe(2);
  });
  it('Reconnaissance removes an attacking creature from combat and untaps it', () => {
    const recon = card('Reconnaissance');
    const b = bear('ai2', 'b', { attacking: true, attackingPlayer: 'ai3', tapped: true });
    let s = fourSeatState({ currentPhase: 'declareBlockers', ai2Battlefield: [recon, b] });
    const ability = compileAbilities(recon).find(a => a.kind === 'activated');
    const muts = toMutations(ability, { controller: 'ai2', sourceCard: recon, targetId: b.instanceId, state: s });
    expect(muts.map(m => m.type)).toEqual(['REMOVE_FROM_COMBAT', 'TAP_UNTAP_CARD']);
    s = applyMutations(s, muts, 'ai2');
    const back = s.ai2Battlefield.find(c => c.instanceId === b.instanceId);
    expect(back.attacking).toBe(false);
    expect(back.attackingPlayer).toBeUndefined();
    expect(back.tapped).toBe(false);
    expect(s.logHistory.some(l => /"Bear b" is removed from combat\./.test(l))).toBe(true);
  });
  it('the must-attack stamp survives a capture and ends with the turn', async () => {
    const s = fourSeatState({ currentPhase: 'beginCombat', ai2Battlefield: [goblin('ai2', 'g', { mustAttackThisTurn: true, isToken: true })] });
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]);
    expect(loaded.state.ai2Battlefield[0].mustAttackThisTurn).toBe(true);
    expect(toScenario(s).ai2.battlefield[0]).toMatchObject({ mustAttackThisTurn: true });
  });
});
