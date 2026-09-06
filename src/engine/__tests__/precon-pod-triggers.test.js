import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations, enterBattlefield, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { hasKeyword } from '../../services/rules';
import { viewFor, fromView } from '../mirror';

const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r.state; };
describe('Brainstealer Dragon charges the owner of an entering nonland permanent', () => {
  it.each(seats)('%s observes each opponent’s owned permanents and itself when borrowed', side => {
    let s = podState(); s[`${side}Battlefield`] = [card('Brainstealer Dragon', side)];
    for (const owner of seats.filter(x => x !== side)) {
      const pending = enterBattlefield(s, card('Sol Ring', owner), side);
      expect(pending.stack).toHaveLength(1); expect(pending[`${owner}Life`]).toBe(40);
      s = resolve(pending); expect(s[`${owner}Life`]).toBe(39);
    }
    const owner = seats.find(x => x !== side), fresh = podState();
    const ownEntry = enterBattlefield(fresh, card('Brainstealer Dragon', owner), side);
    expect(ownEntry.stack).toHaveLength(1); expect(resolve(ownEntry)[`${owner}Life`]).toBe(33);
  });
  it('ignores lands, own cards, control changes, and opponents’ battlefields', () => {
    const s = podState(); s.ai2Battlefield = [card('Brainstealer Dragon')];
    for (const [name, owner, side] of [['Mountain','ai3','ai2'],['Sol Ring','ai2','ai2'],['Sol Ring','ai3','ai3']]) {
      expect(enterBattlefield(s, card(name, owner), side).stack).toEqual([]);
    }
  });
  it('uses mana value with X zero, and last known values after departure', () => {
    const s = podState(); s.ai2Battlefield = [card('Brainstealer Dragon')];
    const target = card('Sol Ring', 'ai3', { manaCost: '{X}{4}', cmc: 4, xValue: 8 });
    let pending = enterBattlefield(s, target, 'ai2');
    pending.ai2Battlefield = pending.ai2Battlefield.map(c => c.instanceId === target.instanceId ? { ...c, manaCost: '{7}', cmc: 7 } : c);
    const left = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'exile' }], 'ai2');
    expect(resolve(left).ai3Life).toBe(33);
    const zeroX = enterBattlefield(s, target, 'ai2'); expect(resolve(zeroX).ai3Life).toBe(36);
  });
});

describe('Commissar Severina Raine counts other current attackers', () => {
  it.each(seats)('%s drains all opponents after priority using the attackers left on the battlefield', side => {
    const s = podState(), source = card('Commissar Severina Raine', side, { attacking: 'ai3' });
    s[`${side}Battlefield`] = [source, creature('one', { attacking: 'player' }), creature('two', { attacking: 'ai' }),
      creature('phased', { attacking: 'ai3', phasedOut: true }), creature('idle')];
    let pending = emitEvent(s, { type: 'attack', controller: side, subject: source }).state;
    expect(pending.stack).toHaveLength(1);
    pending = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: 'two', to: 'graveyard' }], side);
    const done = resolve(pending);
    for (const player of seats) expect(done[`${player}Life`]).toBe(player === side ? 40 : 39);
  });
});

describe('Birth of the Imperium chapters, counts, and beginning-main timing', () => {
  it.each(seats)('%s creates one vigilant Warrior per opponent, makes opponents sacrifice, and draws by board comparison', side => {
    const s = podState(); s.activePlayer = side; s.currentPhase = 'main2';
    s[`${side}Library`] = Array.from({ length: 8 }, (_, i) => card('Island', side, { instanceId: `draw${i}` }));
    for (const other of seats.filter(x => x !== side)) s[`${other}Battlefield`] = [creature(`${other}_bear`, { owner: other })];
    let pending = enterBattlefield(s, card('Birth of the Imperium', side), side);
    expect(pending.stack).toHaveLength(1); expect(pending[`${side}Battlefield`]).toHaveLength(1);
    let done = resolve(pending);
    const tokens = done[`${side}Battlefield`].filter(c => c.isToken);
    expect(tokens).toHaveLength(3); expect(tokens.every(c => hasKeyword(c, 'vigilance'))).toBe(true);
    expect(beginPhaseTriggers({ ...done, currentPhase: 'draw' })[`${side}Battlefield`].find(c => c.name === 'Birth of the Imperium').counters.lore).toBe(1);
    pending = beginPhaseTriggers({ ...done, currentPhase: 'main1', turnNumber: 5 });
    expect(pending.stack).toHaveLength(1);
    expect(beginPhaseTriggers(pending).stack).toHaveLength(1);
    const mirrored = viewFor(pending, side);
    expect(fromView(beginPhaseTriggers(mirrored), side).stack).toHaveLength(1);
    done = resolve(pending);
    for (const other of seats.filter(x => x !== side)) expect(done[`${other}Battlefield`]).toEqual([]);
    pending = beginPhaseTriggers({ ...done, currentPhase: 'main1', turnNumber: 6 });
    expect(pending[`${side}Battlefield`].some(c => c.name === 'Birth of the Imperium')).toBe(true);
    done = resolve(pending);
    expect(done[`${side}Hand`]).toHaveLength(6);
    expect(done[`${side}Graveyard`].some(c => c.name === 'Birth of the Imperium')).toBe(true);
  });
  it('compares current creature counts, excluding ties and phased-out creatures', () => {
    const s = podState(), saga = card('Birth of the Imperium', 'ai2', { counters: { lore: 2 } });
    s.ai2Battlefield = [saga, creature('one'), creature('phased', { phasedOut: true })];
    s.ai3Battlefield = [creature('tie')]; s.aiBattlefield = [creature('two'), creature('three')];
    s.ai2Library = [card('Island'), card('Mountain')];
    const pending = beginPhaseTriggers(s); expect(pending.stack).toHaveLength(1);
    expect(resolve(pending).ai2Hand).toHaveLength(2);
  });
});
