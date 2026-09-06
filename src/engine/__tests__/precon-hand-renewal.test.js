import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { eliminateSeat } from '../elimination';

const library = (side, n = 8) => Array.from({ length:n }, (_, i) => card('Forest', side, { instanceId:`${side}_draw_${i}` }));
const resolve = s => resolveScriptedItem(s, s.stack.at(-1), {});
const answer = (s, result, choice) => resumeRequest(s, result.requests[0], choice, {}).state;
const killGrinder = (s, side = 'ai2') => {
  const source = card('Ruin Grinder', side); s[side + 'Battlefield'].push(source);
  return applyMutations(s, [{ type:'MOVE_CARD', cardId:source.instanceId, to:'graveyard' }], side);
};

describe('Forgotten Creation', () => {
  it.each(seats)('%s redraws exactly the discarded hand during its upkeep', side => {
    const s = podState(); s[side + 'Battlefield'] = [card('Forgotten Creation', side)];
    s[side + 'Hand'] = [card('Anger', side), card('Swamp', side)]; s[side + 'Library'] = library(side);
    const triggered = emitEvent(s, { type:'upkeep', controller:side }).state;
    expect(triggered.stack).toHaveLength(1); expect(triggered[side + 'Graveyard']).toHaveLength(0);
    const result = resolve(triggered); expect(result.handled).toBe(true);
    expect(result.state[side + 'Hand'].map(c => c.instanceId)).toEqual([`${side}_draw_0`, `${side}_draw_1`]);
    expect(result.state[side + 'Graveyard'].map(c => c.name)).toEqual(['Anger', 'Swamp']);
    for (const other of seats.filter(x => x !== side)) expect(result.state[other + 'Hand']).toEqual([]);
  });
  it('offers a human both accepting and declining without moving cards before the choice', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.playerBattlefield = [card('Forgotten Creation', 'player')];
    s.playerHand = [card('Anger', 'player')]; s.playerLibrary = library('player');
    const triggered = emitEvent(s, { type:'upkeep', controller:'player' }).state;
    const result = resolve(triggered); expect(result.requests[0].type).toBe('chooseOne');
    expect(triggered.playerHand[0].name).toBe('Anger');
    const declined = answer(triggered, result, 1); expect(declined.playerHand).toEqual(s.playerHand); expect(declined.stack).toHaveLength(0);
    const accepted = answer(triggered, result, 0); expect(accepted.playerHand[0].instanceId).toBe('player_draw_0');
  });
  it('does not trigger on another player’s upkeep and survives source removal after triggering', () => {
    const s = podState(); s.ai2Battlefield = [card('Forgotten Creation')]; s.ai2Hand = [card('Anger')]; s.ai2Library = library('ai2');
    expect(emitEvent(s, { type:'upkeep', controller:'ai3' }).state.stack).toHaveLength(0);
    let t = emitEvent(s, { type:'upkeep', controller:'ai2' }).state;
    t = applyMutations(t, [{ type:'MOVE_CARD', cardId:'ai2_Forgotten Creation', to:'exile' }], 'ai2');
    expect(resolve(t).state.ai2Hand[0].instanceId).toBe('ai2_draw_0');
  });
  it('a countered trigger neither discards nor draws', () => {
    const s = podState(); s.ai2Battlefield = [card('Forgotten Creation')]; s.ai2Hand = [card('Anger')]; s.ai2Library = library('ai2');
    const t = emitEvent(s, { type:'upkeep', controller:'ai2' }).state; t.stack[0].countered = true;
    expect(resolve(t).state.ai2Hand[0].name).toBe('Anger');
  });
  it('an empty-hand human can accept without drawing or discarding', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.playerBattlefield = [card('Forgotten Creation', 'player')];
    s.playerLibrary = library('player'); const t = emitEvent(s, { type:'upkeep', controller:'player' }).state;
    const next = answer(t, resolve(t), 0); expect(next.playerLibrary).toHaveLength(8); expect(next.playerHand).toHaveLength(0);
  });
});

describe('Ruin Grinder', () => {
  it.each(seats)('%s creates one death trigger, and every player independently redraws seven', side => {
    const s = podState(); for (const who of seats) { s[who + 'Hand'] = [card('Anger', who)]; s[who + 'Library'] = library(who); }
    const triggered = killGrinder(s, side); expect(triggered.stack).toHaveLength(1);
    const next = resolve(triggered).state;
    for (const who of seats) { expect(next[who + 'Hand']).toHaveLength(7); expect(next[who + 'Graveyard'].some(c => c.name === 'Anger')).toBe(true); }
    expect(next[side + 'Graveyard'].some(c => c.name === 'Ruin Grinder')).toBe(true);
  });
  it('collects APNAP choices before discarding, including when AI seats choose before the human', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.activePlayer = 'ai2';
    for (const side of seats) { s[side + 'Hand'] = [card('Anger', side)]; s[side + 'Library'] = library(side); }
    const t = killGrinder(s); const result = resolve(t); const req = result.requests[0];
    expect(req.answers.map(a => a.seat)).toEqual(['ai2', 'ai3']); expect(req.remainingSeats).toEqual(['ai']);
    for (const side of seats) expect(t[side + 'Hand'][0].name).toBe('Anger');
    const next = answer(t, result, 1);
    expect(next.playerHand[0].name).toBe('Anger'); expect(next.playerLibrary).toHaveLength(8);
    for (const side of ['ai', 'ai2', 'ai3']) expect(next[side + 'Hand']).toHaveLength(7);
  });
  it('draws seven even after accepting with an empty hand', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.playerLibrary = library('player');
    const t = killGrinder(s); expect(answer(t, resolve(t), 0).playerHand).toHaveLength(7);
  });
  it('all discard events fire, including a human’s creature cards, before draws', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.playerBattlefield = [card('Wharf Infiltrator', 'player')];
    s.playerHand = [card('Anger', 'player'), card('Phyrexian Rager', 'player'), card('Swamp', 'player')]; s.playerLibrary = library('player');
    const t = killGrinder(s); const next = answer(t, resolve(t), 0);
    expect(next.stack).toHaveLength(2); expect(next.stack.every(i => i.card.originalCard.name === 'Wharf Infiltrator')).toBe(true);
    expect(next.playerGraveyard).toHaveLength(3); expect(next.playerHand).toHaveLength(7);
  });
  it('does not perform state-based creature deaths between discarding and drawing', () => {
    const s = podState(); s.ai2Battlefield = [card('Psychosis Crawler')];
    s.ai2Hand = [card('Anger')]; s.ai2Library = library('ai2');
    const next = resolve(killGrinder(s)).state;
    expect(next.ai2Battlefield.some(c => c.name === 'Psychosis Crawler')).toBe(true);
    expect(next.ai2Hand).toHaveLength(7);
  });
  it('skips a departed seat’s stored answer', () => {
    const s = podState(); s.seats.player.kind = 'human';
    for (const side of seats) { s[side + 'Hand'] = [card('Anger', side)]; s[side + 'Library'] = library(side); }
    const t = killGrinder(s); const result = resolve(t);
    const gone = eliminateSeat(t, 'ai3', 'concede'); const next = answer(gone, result, 0);
    expect(next.ai3Hand).toHaveLength(0); expect(next.playerHand).toHaveLength(7);
  });
});
