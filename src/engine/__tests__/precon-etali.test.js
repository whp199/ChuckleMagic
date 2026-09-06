import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { applyAiAction } from '../aiExecutor';
import { castableFromExile } from '../abilities';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasOpenRequest } from '../requests';

const setup = (side = 'ai2', human = false) => {
  const s = podState(); s.activePlayer = side; s.currentPhase = 'declareAttackers';
  if (human) s.seats[side].kind = 'human';
  const source = card('Etali, Primal Storm', side); s[`${side}Battlefield`] = [source];
  const names = ['Sol Ring', 'Forest', 'Skyline Despot', 'Anger'];
  seats.forEach((seat, i) => { s[`${seat}Library`] = [card(names[i], seat), card('Island', seat)]; });
  return emitEvent(s, { type: 'attack', controller: side, subject: source, defender: 'ai3' }, {}).state;
};
const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};
const cast = (s, side, id) => fromView(applyAiAction(viewFor(s, side),
  swapAction({ type: 'CAST_SPELL', cardId: id }, side, 'ai')).state, side);

describe('Etali casts any number of the revealed spells during resolution', () => {
  it.each(seats)('%s casts all three nonlands from the four owner-keyed exile piles', side => {
    const done = resolve(setup(side));
    expect(done.pendingResolutionCast).toBeNull();
    expect(done.stack.map(i => i.card.name)).toEqual(['Sol Ring', 'Skyline Despot', 'Anger']);
    expect(done.stack.every(i => i.controller === side && i.castFrom === 'exile')).toBe(true);
    expect(done.stack.map(i => i.card.owner)).toEqual(['player', 'ai2', 'ai3']);
    expect(done.aiExile.map(c => c.name)).toEqual(['Forest']);
    expect(done.aiExile[0].castPermission).toBeUndefined();
    for (const seat of seats) expect(done[`${seat}Library`].map(c => c.name)).toEqual(['Island']);
    expect(done.spellsCastThisTurn[side].fromExile).toBe(3);
  });

  it('lets a human choose the casting order and finish early; the other cards stay exiled without permission', () => {
    let s = resolve(setup('player', true));
    const parentId = s.stack[0].instanceId;
    expect(hasOpenRequest(s)).toBe(true);
    expect(s.pendingResolutionCast.cardIds).toHaveLength(3);
    s = cast(s, 'player', 'ai3_Anger');
    expect(s.stack[0].instanceId).toBe(parentId);
    expect(s.stack.at(-1).card.name).toBe('Anger');
    expect(s.pendingResolutionCast.cardIds).toHaveLength(2);
    s = cast(s, 'player', 'player_Sol Ring');
    expect(s.stack.slice(1).map(i => i.card.name)).toEqual(['Anger', 'Sol Ring']);
    const saved = JSON.parse(JSON.stringify(s));
    expect(fromView(viewFor(saved, 'ai3'), 'ai3')).toEqual(saved);
    const done = finishResolutionCast(saved);
    expect(done.stack.map(i => i.card.name)).toEqual(['Anger', 'Sol Ring']);
    expect(done.ai2Exile[0].name).toBe('Skyline Despot');
    expect(done.ai2Exile[0].castPermission).toBeUndefined();
    expect(castableFromExile(done.ai2Exile[0], done, 'player')).toBe(false);
    expect(hasOpenRequest(done)).toBe(false);
  });

  it('defers cascades from the chosen spells until Etali finishes its own casting choices', () => {
    const s = setup('player', true); s.ai3Library[0] = card('Throes of Chaos', 'ai3');
    let pending = resolve(s);
    pending = cast(pending, 'player', 'ai3_Throes of Chaos');
    expect(pending.pendingResolutionCast.sourceCardName).toBe('Etali, Primal Storm');
    expect(pending.stack.at(-1).card.cascade).toBeTruthy();
    pending = cast(pending, 'player', 'ai2_Skyline Despot');
    const finished = finishResolutionCast(pending);
    expect(finished.stack.map(i => i.card.name)).toEqual(['Throes of Chaos', 'Skyline Despot', 'Throes of Chaos Cascade']);
    expect(resolve(finished).pendingResolutionCast).toBeNull(); // only an Island remains
  });

  it('never permits an exiled land or a spell from outside the revealed group', () => {
    const s = resolve(setup('player', true));
    expect(castableFromExile(s.aiExile[0], s, 'player')).toBe(false);
    s.playerExile.push(card('Anger', 'player', { castPermission: { by: 'player', free: true } }));
    expect(cast(s, 'player', 'ai_Forest').stack).toEqual(s.stack);
    // Timing validation is shared by human and AI cast callers.
    expect(s.pendingResolutionCast.cardIds).not.toContain('player_Anger');
  });

  it('handles empty libraries, lands only, and departed players without an open choice', () => {
    const s = setup();
    s.seats.ai3.eliminated = { reason: 'life' };
    for (const side of seats) s[`${side}Library`] = side === 'player' ? [] : [card('Forest', side)];
    const done = resolve(s);
    expect(done.stack).toEqual([]);
    expect(done.pendingResolutionCast).toBeNull();
    expect(done.ai3Library).toHaveLength(1);
    expect(done.ai3Exile).toEqual([]);
  });
});
