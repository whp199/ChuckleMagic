// "Whenever this creature becomes tapped" (CR 701.26a, 603.2e): the tap of an
// attack, of a cost and of an effect; never a permanent that enters tapped or
// was tapped already.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { untoldTriggers } from '../untoldTriggers';
import { card, table, move, declare, stacked, settle } from './hearing-cards';

const CTX = { forceStackTriggers: true };
const tap = (state, cards, seat = 'ai') => applyMutations(state, cards.map(c => ({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true })), seat, CTX);

describe('becomes tapped', () => {
  it('Emmara, Soul of the Accord: by an effect and by attacking, once each time', () => {
    const emmara = card('Emmara, Soul of the Accord'), s = table({ aiBattlefield: [emmara, card('Hill Giant')] });
    const after = tap(s, [emmara]);
    expect(stacked(after)).toEqual(['Emmara, Soul of the Accord']);
    expect(settle(after).aiBattlefield.filter(c => /^Soldier/.test(c.name))).toHaveLength(1);
    expect(stacked(tap(settle(after), [emmara]))).toEqual([]);
    expect(stacked(declare(s, [emmara]))).toEqual(['Emmara, Soul of the Accord']);
    expect(stacked(declare(s, [s.aiBattlefield[1]]))).toEqual([]);
  });
  it('Emmara put onto the battlefield tapped did not become tapped', () => {
    const emmara = card('Emmara, Soul of the Accord');
    const s = applyMutations(table({ aiHand: [emmara] }), [{ type: 'MOVE_CARD', cardId: emmara.instanceId, to: 'battlefield', controller: 'ai', tapped: true }], 'ai', CTX);
    expect(s.aiBattlefield).toHaveLength(1);
    expect(stacked(s)).toEqual([]);
  });
  it('Deeproot Pilgrimage: one trigger for all nontoken Merfolk an attack taps (CR 603.2c)', () => {
    const a = card('Merfolk of the Pearl Trident'), b = card('Merfolk of the Pearl Trident'), token = card('Merfolk of the Pearl Trident', 'ai', { isToken: true });
    const s = table({ aiBattlefield: [card('Deeproot Pilgrimage'), a, b, token, card('Hill Giant')] });
    expect(stacked(declare(s, [a, b]))).toEqual(['Deeproot Pilgrimage']);
    expect(settle(declare(s, [a, b])).aiBattlefield).toHaveLength(6);
    expect(stacked(declare(s, [token, s.aiBattlefield[4]]))).toEqual([]);
  });
  it('Gideon\'s Avenger: creatures of an opponent, not its controller\'s own', () => {
    const avenger = card("Gideon's Avenger"), mine = card('Hill Giant'), theirs = card('Hill Giant', 'player');
    const s = table({ aiBattlefield: [avenger, mine], playerBattlefield: [theirs] });
    expect(stacked(tap(s, [mine]))).toEqual([]);
    expect(settle(tap(s, [theirs], 'player')).aiBattlefield[0].counters).toMatchObject({ '+1/+1': 1 });
  });
  it('Interface Ace: during its controller\'s turn, once each turn', () => {
    const ace = card('Interface Ace'), s = table({ aiBattlefield: [ace] });
    const untapped = settle(tap(s, [ace]));
    expect(untapped.aiBattlefield[0].tapped).toBe(false);
    expect(stacked(tap(untapped, [ace]))).toEqual([]);
    expect(stacked(tap({ ...s, activePlayer: 'player' }, [ace]))).toEqual([]);
  });
  it('Verity Circle: a condition nobody checks is told on arrival', () => {
    expect(untoldTriggers(card('Verity Circle'))).toHaveLength(1);
    const circle = card('Verity Circle'), theirs = card('Hill Giant', 'player');
    const s = move(table({ aiHand: [circle], playerBattlefield: [theirs] }), circle.instanceId, 'battlefield');
    expect(stacked(tap(s, [theirs], 'player'))).toEqual([]);
  });
});
