import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { castableFromExile } from '../abilities';
import { eliminateSeat } from '../elimination';

const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};
const cast = (s, side, id) => fromView(applyAiAction(viewFor(s, side),
  swapAction({ type: 'CAST_SPELL', cardId: id }, side, 'ai')).state, side);
const setup = (side = 'ai2', human = false, castFrom = 'hand') => {
  const s = podState(); s.activePlayer = side; s.priorityPlayer = side;
  if (human) s.seats[side].kind = 'human';
  seats.forEach((seat, n) => { s[`${seat}Library`] = [card('Forest', seat),
    card(['Sol Ring', 'Anger', 'Skyline Despot', 'Solemn Simulacrum'][n], seat), card('Island', seat)]; });
  s.stack = [{ instanceId: 'fever-spell', card: card('Fevered Suspicion', side), controller: side, castFrom }];
  return s;
};
const upkeep = (s, side) => emitEvent({ ...s, activePlayer: side, currentPhase: 'upkeep' }, { type: 'upkeep', controller: side }, {}).state;

describe('Fevered Suspicion and rebound', () => {
  it.each(seats)('%s exiles through each opponent’s first nonland and casts those spells, retaining ownership', side => {
    const initial = setup(side);
    const s = resolve(initial);
    expect(s.stack).toHaveLength(3);
    expect(s.stack.every(i => i.controller === side && i.card.owner !== side)).toBe(true);
    expect(s[`${side}Library`]).toEqual(initial[`${side}Library`]);
    for (const other of seats.filter(x => x !== side)) {
      expect(s[`${other}Library`].map(c => c.name)).toEqual(['Island']);
      expect(s[`${other}Exile`].map(c => c.name)).toEqual(['Forest']);
    }
    expect(s[`${side}Exile`].map(c => c.name)).toEqual(['Fevered Suspicion']);
    expect(s.delayedRebound).toHaveLength(1);
    expect(s.delayedRebound[0].controller).toBe(side);
    expect(s.spellsCastThisTurn[side].fromExile).toBe(3);
  });

  it.each(seats)('%s gets one counterable next-upkeep trigger and the rebound spell resolves to the graveyard', side => {
    let s = setup(side); for (const seat of seats) s[`${seat}Library`] = [];
    s = resolve(s);
    const other = seats.find(x => x !== side);
    s = upkeep(s, other);
    expect(s.stack).toEqual([]); expect(s.delayedRebound).toHaveLength(1);
    s = upkeep(s, side);
    expect(s.stack).toHaveLength(1); expect(s.stack[0].card.rebound).toBeTruthy();
    expect(s.delayedRebound).toEqual([]);
    s = resolve(s);
    expect(s.stack).toHaveLength(1);
    expect(s.stack[0]).toMatchObject({ castFrom: 'exile', controller: side });
    expect(s.stack[0].card.name).toBe('Fevered Suspicion');
    s = resolve(s);
    expect(s[`${side}Graveyard`].map(c => c.name)).toEqual(['Fevered Suspicion']);
    expect(s[`${side}Exile`]).toEqual([]);
    expect(upkeep(s, side).stack).toEqual([]);
  });

  it('lets a human choose the order and decline the rest before the source rebounds', () => {
    let s = resolve(setup('player', true));
    expect(s.pendingResolutionCast.cardIds).toHaveLength(3);
    expect(s.playerExile).toEqual([]);
    s = cast(s, 'player', 'ai3_Solemn Simulacrum');
    s = finishResolutionCast(s);
    expect(s.stack.map(i => i.card.name)).toEqual(['Solemn Simulacrum']);
    expect(s.ai2Exile.map(c => c.name)).toEqual(['Forest', 'Skyline Despot']);
    expect(castableFromExile(s.ai2Exile[1], s, 'player')).toBe(false);
    expect(s.playerExile[0].name).toBe('Fevered Suspicion');
    const saved = JSON.parse(JSON.stringify(s));
    for (const seat of seats) expect(fromView(viewFor(saved, seat), seat)).toEqual(saved);
  });

  it('declining rebound leaves the card exiled with no later casting permission', () => {
    let s = setup('player', true); for (const seat of seats) s[`${seat}Library`] = [];
    s = resolve(s); s = upkeep(s, 'player'); s = resolve(s);
    expect(s.pendingResolutionCast.cardIds).toEqual(['player_Fevered Suspicion']);
    s = finishResolutionCast(s);
    expect(s.playerExile[0].castPermission).toBeUndefined();
    expect(castableFromExile(s.playerExile[0], s, 'player')).toBe(false);
    expect(upkeep(s, 'player').stack).toEqual([]);
  });

  it('countering the original does not exile it or schedule rebound', () => {
    const s = setup(); s.stack[0].countered = true;
    const done = resolve(s);
    expect(done.ai2Graveyard[0].name).toBe('Fevered Suspicion');
    expect(done.ai2Exile).toEqual([]); expect(done.delayedRebound).toBeUndefined();
    expect(done.aiLibrary).toEqual(s.aiLibrary);
  });

  it('countering the delayed trigger consumes its only chance to cast', () => {
    let s = setup(); for (const seat of seats) s[`${seat}Library`] = [];
    s = upkeep(resolve(s), 'ai2'); s.stack[0].countered = true;
    s = resolve(s);
    expect(s.ai2Exile[0].name).toBe('Fevered Suspicion');
    expect(upkeep(s, 'ai2').stack).toEqual([]);
  });

  it('an exile cast and an uncast copy do not create rebound records', () => {
    for (const copy of [false, true]) {
      const s = setup('ai2', false, 'exile'); s.stack[0].card.isCopy = copy;
      const done = resolve(s);
      expect(done.delayedRebound).toBeUndefined();
      expect(done.ai2Exile).toEqual([]);
      expect(done.ai2Graveyard).toHaveLength(copy ? 0 : 1);
    }
  });

  it('ignores a card that left exile and returned before the delayed trigger resolved', () => {
    let s = setup(); for (const seat of seats) s[`${seat}Library`] = [];
    s = resolve(s);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ai2_Fevered Suspicion', to: 'hand' },
      { type: 'MOVE_CARD', cardId: 'ai2_Fevered Suspicion', to: 'exile' }], 'ai2');
    s = resolve(upkeep(s, 'ai2'));
    expect(s.stack).toEqual([]); expect(s.pendingResolutionCast).toBeNull();
  });

  it('handles lands-only libraries, no libraries, and departed opponents', () => {
    const s = setup(); s.playerLibrary = []; s.aiLibrary = [card('Forest', 'ai')];
    s.seats.ai3.eliminated = { reason: 'life' };
    const done = resolve(s);
    expect(done.stack).toEqual([]); expect(done.aiExile[0].name).toBe('Forest');
    expect(done.ai3Library).toEqual(s.ai3Library);
    expect(done.pendingResolutionCast).toBeNull();
    expect(eliminateSeat(done, 'ai2', 'concede').delayedRebound).toEqual([]);
  });
});
