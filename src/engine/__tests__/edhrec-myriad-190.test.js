import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-myriad-190.json';
import { fourSeatState, twoSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, cloneShapeOf } from '../abilities';
import { declareAttackers } from '../attackers';
import { emitEvent, triggerReachable } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, completeAsEntersChoice, applyCloneOnto } from '../mutations';
import { computeStatics, staticClauseServed } from '../statics';
import { answerResolutionChoice } from '../resolutionChoices';
import { viewFor, fromView } from '../mirror';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name);
  expect(base, name).toBeTruthy();
  return { ...base, owner: side, instanceId: `${side}_myriad_${++seq}`, enteredAt: seq, counters: {},
    tapped: false, summoningSickness: false, ...extra };
};
const setup = (side = 'ai2', name = 'Battle Angels of Tyr') => fourSeatState({ activePlayer: side, priorityPlayer: side,
  currentPhase: 'declareAttackers', [side + 'Battlefield']: [card(name, side)] });
const attack = (s, defender = SEATS.find(p => p !== s.activePlayer)) => declareAttackers(s, s.activePlayer,
  [{ cardId: s[s.activePlayer + 'Battlefield'][0].instanceId, defender }]).state;
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const tokens = (s, side = s.activePlayer) => (s[side + 'Battlefield'] || []).filter(c => c.isToken);
const end = s => emitEvent({ ...s, currentPhase: 'endCombat' }, { type: 'endCombat', controller: s.activePlayer }).state;
const restore = async s => {
  const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
  expect(loaded.warnings).toEqual([]); return loaded.state;
};

describe('myriad tokens and delayed exile', () => {
  it.each(SEATS)('%s creates one tapped attacker per other opponent and exiles the group at end of combat', side => {
    const defender = SEATS.find(p => p !== side);
    let s = attack(setup(side), defender);
    expect(s.stack).toHaveLength(1); expect(tokens(s)).toEqual([]);
    s = resolve(s);
    expect(s.stack).toHaveLength(0);
    expect(tokens(s).map(c => c.attackingPlayer).sort()).toEqual(SEATS.filter(p => p !== side && p !== defender).sort());
    expect(tokens(s).every(c => c.tapped && c.attacking)).toBe(true);
    expect(s.delayedDepartures).toHaveLength(1);
    expect(s.delayedDepartures[0]).toMatchObject({ action: 'exile', at: 'endCombat', objects: expect.any(Array) });
    s = end(s); expect(s.stack).toHaveLength(1); expect(tokens(s)).toHaveLength(2);
    expect(tokens(resolve(s))).toHaveLength(0);
  });
  it('doubling tokens keeps one delayed trigger and countering either trigger works', () => {
    let s = setup(); s.ai2Battlefield.push(card('Doubling Season'));
    const declared = attack(s), stopped = resolve({ ...declared, stack: declared.stack.map(i => ({ ...i, countered: true })) });
    expect(tokens(stopped)).toEqual([]);
    s = resolve(declared); expect(tokens(s)).toHaveLength(4); expect(s.delayedDepartures).toHaveLength(1);
    s = end(s); expect(s.stack).toHaveLength(1);
    s = resolve({ ...s, stack: s.stack.map(i => ({ ...i, countered: true })) });
    expect(tokens(s)).toHaveLength(4); expect(s.delayedDepartures).toHaveLength(0);
  });
  it('one opponent creates no tokens; eliminated opponents are skipped', () => {
    const source = card('Battle Angels of Tyr', 'ai');
    const two = twoSeatState({ aiBattlefield: [source], currentPhase: 'declareAttackers' });
    expect(tokens(resolve(attack(two, 'player')), 'ai')).toEqual([]);
    let s = attack(setup());
    s = { ...s, seats: { ...s.seats, ai3: { ...s.seats.ai3, eliminated: true } } };
    expect(tokens(resolve(s)).map(c => c.attackingPlayer)).toEqual(['ai']);
  });
  it('uses copiable values on resolution, even if the source leaves; it never copies counters or Equipment', () => {
    let s = setup('ai2', 'Grizzly Bears');
    const bear = s.ai2Battlefield[0];
    s.ai2Battlefield[0] = { ...bear, counters: { '+1/+1': 4 }, tempPower: 3 };
    s.ai2Battlefield.push(card('Blade of Selves', 'ai2', { attachedTo: bear.instanceId }));
    s = attack(s); expect(s.stack).toHaveLength(1);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'graveyard' }], 'ai2');
    s = resolve(s);
    expect(tokens(s)).toHaveLength(2);
    expect(tokens(s).every(c => Number(c.power) === 2 && !c.tempPower && !c.attachedTo && !c.counters)).toBe(true);
  });
  it.each([false, true])('copies the source\'s new copiable values after the attack, including last known values when departed=%s', departed => {
    let s = attack(setup()), source = s.ai2Battlefield[0];
    const copied = applyCloneOnto(source, card('Grizzly Bears'), { mandatory: true });
    s = { ...s, ai2Battlefield: [copied] };
    if (departed) s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: copied.instanceId, to: 'hand' }], 'ai2');
    s = resolve(s);
    expect(tokens(s).map(c => c.name)).toEqual(['Grizzly Bears', 'Grizzly Bears']);
    expect(tokens(s).every(c => Number(c.power) === 2)).toBe(true);
  });
  it('exiles stolen tokens but ignores phased tokens and later incarnations', () => {
    const created = resolve(attack(setup())), [a, b] = tokens(created);
    let s = applyMutations(created, [{ type: 'GAIN_CONTROL', cardId: a.instanceId, controller: 'ai3' }], 'ai2');
    s = { ...s, ai2Battlefield: s.ai2Battlefield.map(c => c.instanceId === b.instanceId ? { ...c, enteredAt: c.enteredAt + 99 } : c) };
    s = resolve(end(s)); expect(tokens(s, 'ai3')).toHaveLength(0); expect(tokens(s)).toHaveLength(1);
    const phased = { ...created, ai2Battlefield: created.ai2Battlefield.map(c => c.isToken ? { ...c, phasedOut: true } : c) };
    expect(tokens(resolve(end(phased)))).toHaveLength(2);
  });
  it('token entry observers see every copy but copies do not trigger attacks', () => {
    const s = setup(); s.ai2Battlefield.push(card('Soul Warden'));
    const made = resolve(attack(s));
    expect(tokens(made)).toHaveLength(2);
    expect(made.stack).toHaveLength(2);
    expect(made.stack.every(i => /Soul Warden/.test(i.card.name))).toBe(true);
  });
});

describe('myriad grants and copies', () => {
  it('each printed or granted instance triggers, including multiple Equipment', () => {
    const s = setup(), angel = s.ai2Battlefield[0];
    s.ai2Battlefield.push(card('Legion Loyalty'), card('Blade of Selves', 'ai2', { attachedTo: angel.instanceId }),
      card('Blade of Selves', 'ai2', { attachedTo: angel.instanceId }));
    const pending = attack(s); expect(pending.stack).toHaveLength(4);
    let done = pending; while (done.stack.length) done = resolve(done);
    expect(tokens(done)).toHaveLength(8); expect(done.delayedDepartures).toHaveLength(4);
  });
  it('Cybermen Squadron grants only to nonlegendary artifact creatures, including itself', () => {
    const s = setup('ai2', 'Cybermen Squadron');
    s.ai2Battlefield.push(card('Grizzly Bears'), card('Grizzly Bears', 'ai2', { typeLine: 'Artifact Creature — Bear' }),
      card('Grizzly Bears', 'ai2', { typeLine: 'Legendary Artifact Creature — Bear' }));
    const st = computeStatics(s);
    expect(s.ai2Battlefield.map(c => st.get(c.instanceId)?.myriadInstances || 0)).toEqual([1, 0, 1, 0]);
    expect(attack(s).stack).toHaveLength(1);
    expect(staticClauseServed(s.ai2Battlefield[0], s.ai2Battlefield[0].rulesText)).toBe(true);
  });
  it('grants cease when their source phases or loses abilities and ability-loss timestamps apply to the host', () => {
    const s = setup('ai2', 'Grizzly Bears'), bear = s.ai2Battlefield[0], legion = card('Legion Loyalty');
    const silence = card('Legion Loyalty', 'ai2', { name: 'Ability loss', typeLine: 'Enchantment — Aura', attachedTo: bear.instanceId,
      rulesText: 'Enchanted creature loses all abilities.', enteredAt: legion.enteredAt + 1 });
    expect(attack({ ...s, ai2Battlefield: [bear, { ...legion, phasedOut: true }] }).stack).toHaveLength(0);
    expect(attack({ ...s, ai2Battlefield: [bear, legion, silence] }).stack).toHaveLength(0);
    const after = { ...legion, enteredAt: silence.enteredAt + 1 };
    expect(attack({ ...s, ai2Battlefield: [bear, after, silence] }).stack).toHaveLength(1);
  });
  it('Auton Soldier retains myriad as part of its copiable values', () => {
    const soldier = card('Auton Soldier'), bear = card('Grizzly Bears');
    const shape = cloneShapeOf(soldier); expect(shape).toMatchObject({ nonLegendary: true, keywords: ['myriad'] });
    const copy = applyCloneOnto(soldier, bear, shape);
    expect(copy.typeLine).toMatch(/Artifact/);
    const own = compileAbilities(copy).find(a => a.keyword === 'myriad'); expect(triggerReachable(copy, own)).toBe(true);
    const s = setup(); s.ai2Battlefield = [copy];
    const made = resolve(attack(s)); expect(tokens(made)).toHaveLength(2);
    expect(tokens(made).every(c => compileAbilities(c).some(a => a.keyword === 'myriad'))).toBe(true);
  });
});

describe('human myriad decisions', () => {
  it('can create copies for none, some, or all eligible opponents and rejects invalid selections', async () => {
    const s = resolve(attack(human(setup('player'), 'player')));
    expect(s.pendingResolutionChoice.payload.facingSeats).toEqual(['ai2', 'ai3']);
    expect(canRestorePendingRequests(s)).toBe(true);
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    for (const answer of [[0, 0], [2], [-1], [0.5], '0']) expect(answerResolutionChoice(s, answer)).toBe(s);
    const forged = structuredClone(s); forged.pendingResolutionChoice.payload.facingSeats.push('ai');
    expect(canRestorePendingRequests(forged)).toBe(false);
    const saved = await restore(s);
    expect(answerResolutionChoice(saved, []).stack).toHaveLength(0);
    const chosen = answerResolutionChoice(saved, [1]);
    expect(chosen.pendingAsEntersChoice.defenderOptions.every(d => d.controller === 'ai3')).toBe(true);
    expect(tokens(completeAsEntersChoice(chosen, 0), 'player').map(c => c.attackingPlayer)).toEqual(['ai3']);
  });
  it('chooses independently for doubled tokens, only among that opponent and their planeswalkers, surviving capture', async () => {
    let s = human(setup('player'), 'player');
    s.playerBattlefield.push(card('Doubling Season', 'player'));
    s.ai2Battlefield = [card('Garruk Wildspeaker', 'ai2', { counters: { loyalty: 3 } })];
    s.ai3Battlefield = [card('Garruk Wildspeaker', 'ai3', { counters: { loyalty: 3 } })];
    s = answerResolutionChoice(resolve(attack(s)), [0]);
    expect(s.pendingAsEntersChoice.defenderOptions.map(d => d.controller)).toEqual(['ai2', 'ai2']);
    expect(tokens(s, 'player')).toEqual([]);
    expect(canRestorePendingRequests(s)).toBe(true);
    s = await restore(s); s = completeAsEntersChoice(s, 1);
    expect(tokens(s, 'player')).toEqual([]);
    expect(canRestorePendingRequests(s)).toBe(true);
    s = completeAsEntersChoice(await restore(s), 0);
    expect(tokens(s, 'player').map(c => c.attackingWalkerId || null)).toEqual([s.ai2Battlefield[0].instanceId, null]);
    expect(s.delayedDepartures).toHaveLength(1);
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    expect(tokens(resolve(end(await restore(s))), 'player')).toHaveLength(0);
  });
});
