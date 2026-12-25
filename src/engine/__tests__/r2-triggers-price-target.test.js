import { describe, it, expect } from 'vitest';
import { card, change, fire, has, human, names, offered, settle, size, table, waiting } from './r2-triggers.fixture';
import { resolveScriptedItem } from '../resolution';
import { addPlayerCounter, playerCountersOf } from '../playerCounters';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { applyMutations } from '../mutations';

const attacking = (name, seat = 'ai', over = {}) => card(name, seat, { attacking: true, attackingPlayer: 'ai2', ...over });
const attack = (state, subject) => fire(state, { type: 'attack', controller: subject.owner, subject, payload: { defender: 'ai2' } });
const cast = (state, name, seat = 'ai') => fire(state, { type: 'cast', controller: seat, subject: card(name, seat) });
const energy = (state, seat, n) => addPlayerCounter(state, seat, 'energy', n);

// CR 603.3d: the target of "you may pay …. If you do, … target …" is chosen as
// the trigger is put on the stack; the price is paid as it resolves.
describe('what a price buys has its target', () => {
  it('Frenzied Goblin: the creature aimed at cannot block', () => {
    const goblin = attacking('Frenzied Goblin'), giant = card('Hill Giant', 'ai2');
    const s = settle(attack(table({ ai: { bf: [goblin] }, ai2: { bf: [giant] } }, { currentPhase: 'combat' }), goblin));
    expect(s.ai2Battlefield[0].cantBlock).toBe(true);
  });
  it('Equilibrium returns the creature, Quiet Contemplation keeps it tapped, Goblin Vandal deals no damage', () => {
    expect(names(settle(cast(table({ ai: { bf: ['Equilibrium'] }, ai2: { bf: ['Hill Giant'] } }), 'Grizzly Bears')), 'ai2', 'hand')).toEqual(['Hill Giant']);
    expect(settle(cast(table({ ai: { bf: ['Quiet Contemplation'] }, ai2: { bf: ['Hill Giant'] } }), 'Shock')).ai2Battlefield[0]).toMatchObject({ tapped: true, skipNextUntap: true });
    const vandal = attacking('Goblin Vandal');
    const s = settle(fire(table({ ai: { bf: [vandal] }, ai2: { bf: ['Ornithopter'] } }, { currentPhase: 'combat' }), { type: 'attackUnblocked', controller: 'ai', subject: vandal, payload: { defender: 'ai2' } }));
    expect(names(s, 'ai2', 'gy')).toEqual(['Ornithopter']);
    expect(s.aiBattlefield[0].noCombatDamage).toBeTruthy();
  });
  it('energy: paid once, for the other attacker', () => {
    const hawk = attacking('Eddytrail Hawk'), bears = attacking('Grizzly Bears');
    const s = settle(attack(energy(table({ ai: { bf: [hawk, bears] } }, { currentPhase: 'combat' }), 'ai', 2), hawk));
    expect(has(s, s.aiBattlefield[1], 'flying')).toBe(true);
    expect(playerCountersOf(s, 'ai').energy).toBe(1);
  });
  it('a player: Kalastria Highborn, Insidious Bookworms', () => {
    const highborn = card('Kalastria Highborn');
    const s = settle(fire(table({ ai: { bf: [highborn] } }), { type: 'dies', controller: 'ai', subject: highborn }));
    expect([s.aiLife, ['player', 'ai2', 'ai3'].map(x => s[`${x}Life`]).sort()]).toEqual([42, [38, 40, 40]]);
    const worms = card('Insidious Bookworms');
    const t = settle(fire(table({ ai2: { hand: ['Shock', 'Shock'] } }), { type: 'dies', controller: 'ai', subject: worms }));
    expect(names(t, 'ai2', 'hand')).toEqual(['Shock']);
  });
  it('a person chooses the target first and is asked for the price as it resolves', () => {
    const goblin = attacking('Frenzied Goblin', 'player');
    let s = attack(human(table({ player: { bf: [goblin, 'Mountain'] }, ai2: { bf: ['Hill Giant', 'Grizzly Bears'] } }, { currentPhase: 'combat', activePlayer: 'player' }), 'player'), goblin);
    expect(offered(s)).toEqual(['Frenzied Goblin', 'Hill Giant', 'Grizzly Bears']);
    s = chooseZoneTriggerTarget(s, s.ai2Battlefield[1].instanceId);
    const asked = resolveScriptedItem(s, s.stack.at(-1), {});
    const [request] = asked.requests;
    expect(request).toMatchObject({ type: 'payGate', manaCost: '{R}', thenEffects: [] });
    const paid = applyMutations(s, request.payoffMutations, 'player', {});
    expect(paid.ai2Battlefield.map(c => !!c.cantBlock)).toEqual([false, true]);
  });
  it('no legal target: the trigger is not put on the stack (CR 603.3d)', () => {
    const hawk = attacking('Eddytrail Hawk');
    const s = attack(energy(table({ ai: { bf: [hawk] } }, { currentPhase: 'combat' }), 'ai', 2), hawk);
    expect(waiting(s)).toEqual([]);
    expect(playerCountersOf(settle(s), 'ai').energy).toBe(2);
  });
  it('a target gone by then costs nothing (CR 608.2b)', () => {
    const hawk = attacking('Eddytrail Hawk'), bears = attacking('Grizzly Bears');
    let s = attack(energy(table({ ai: { bf: [hawk, bears] } }, { currentPhase: 'combat' }), 'ai', 2), hawk);
    s = settle(change(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }]));
    expect(playerCountersOf(s, 'ai').energy).toBe(2);
  });
  it('Aetherstorm Roc: "up to one" pays for the counter with nothing to tap', () => {
    const roc = attacking('Aetherstorm Roc');
    const s = settle(attack(energy(table({ ai: { bf: [roc] } }, { currentPhase: 'combat' }), 'ai', 2), roc));
    expect([size(s, 'Aetherstorm Roc'), playerCountersOf(s, 'ai').energy || 0]).toEqual(['4/4', 0]);
  });
});

describe('"sacrifice this unless you pay {E}"', () => {
  const step = (name, n, seat = 'ai', type = 'endStep') => {
    const it0 = card(name, seat);
    const s = energy(table({ [seat]: { bf: [it0] } }, { activePlayer: seat, currentPhase: 'end' }), seat, n);
    return fire(seat === 'player' ? human(s, 'player') : s, { type, controller: seat });
  };
  it('is paid while the energy lasts, and the permanent goes when it does not', () => {
    const paid = settle(step('Lathnu Hellion', 3));
    expect([names(paid, 'ai', 'bf'), playerCountersOf(paid, 'ai').energy]).toEqual([['Lathnu Hellion'], 1]);
    expect(names(settle(step('Lathnu Hellion', 1)), 'ai', 'gy')).toEqual(['Lathnu Hellion']);
  });
  it('a person is asked', () => {
    const s = step('Lathnu Hellion', 3, 'player');
    expect(resolveScriptedItem(s, s.stack.at(-1), {}).requests).toMatchObject([{ type: 'payGate', energy: 2, declineLabel: 'Sacrifice Lathnu Hellion' }]);
  });
});
