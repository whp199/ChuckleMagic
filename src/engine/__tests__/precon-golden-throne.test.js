import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { checkGameEnd, concedeSeat, resolveGameEffect } from '../elimination';
import { isEliminated } from '../seats';
import { drawCards } from '../../services/gameEngine';
import { stampPlayerProtection } from '../playerProtection';
import { resolveScriptedItem } from '../resolution';
import { hasReplacementEffect } from '../replacements';

describe('The Golden Throne loss replacement', () => {
  it.each(seats)('%s survives lethal damage at one life and exiles its Throne', side => {
    const s = podState(); s[side + 'Battlefield'] = [card('The Golden Throne', side)];
    const next = applyMutations(s, [{ type: 'CHANGE_LIFE', target: side, amount: -44, isDamage: true }], 'ai');
    expect(next[side + 'Life']).toBe(1);
    expect(next[side + 'Battlefield']).toHaveLength(0);
    expect(next[side + 'Exile'].map(c => c.name)).toEqual(['The Golden Throne']);
    expect(next.lifeGainedThisTurn[side]).toBe(5);
    expect(next.lifeLostThisTurn[side]).toBe(44);
    expect(isEliminated(next, side)).toBe(false);
    expect(next.stack).toHaveLength(0);
    expect(checkGameEnd(next).over).toBe(false);
    const dead = applyMutations(next, [{ type: 'CHANGE_LIFE', target: side, amount: -1 }], 'ai');
    expect(isEliminated(dead, side)).toBe(true);
  });
  it('prevents a final two-player loss before standings are committed', () => {
    const s = podState(); s.turnOrder = ['player', 'ai'];
    s.seats = { player: { kind: 'human' }, ai: { kind: 'ai' } };
    s.playerLife = 0; s.playerBattlefield = [card('The Golden Throne', 'player')];
    const next = runStateBasedActions(s);
    expect(next.playerLife).toBe(1); expect(checkGameEnd(next).over).toBe(false);
  });
  it('handles simultaneous loss replacements at different seats', () => {
    const s = podState();
    for (const side of seats) { s[side + 'Life'] = 0; s[side + 'Battlefield'] = [card('The Golden Throne', side)]; }
    const next = runStateBasedActions(s);
    for (const side of seats) { expect(next[side + 'Life']).toBe(1); expect(isEliminated(next, side)).toBe(false); }
    expect(checkGameEnd(next).over).toBe(false);
  });
  it('replaces a failed draw once, records life lost, and triggers an opposing Mindcrank', () => {
    let s = podState(); s.playerBattlefield = [card('The Golden Throne', 'player')];
    s.ai3Battlefield = [card('Mindcrank', 'ai3')];
    s = runStateBasedActions(drawCards(s, 'player', 3));
    expect(s.playerLife).toBe(1); expect(s.playerDeckedOut).toBe(false);
    expect(s.lifeLostThisTurn.player).toBe(39);
    expect(isEliminated(s, 'player')).toBe(false);
    expect(s.stack).toHaveLength(1); expect(s.stack[0].controller).toBe('ai3');
    s = resolveScriptedItem(s, s.stack.at(-1), {}).state;
    expect(isEliminated(s, 'player')).toBe(false); // Milling an empty library is not drawing.
    s = runStateBasedActions(drawCards(s, 'player'));
    expect(isEliminated(s, 'player')).toBe(true);
  });
  it('replaces simultaneous failed-draw and nonpositive-life losses together', () => {
    const s = podState(); s.playerLife = -2; s.playerDeckedOut = true;
    s.playerBattlefield = [card('The Golden Throne', 'player')];
    const next = runStateBasedActions(s);
    expect(next.playerLife).toBe(1); expect(next.playerDeckedOut).toBe(false);
    expect(isEliminated(next, 'player')).toBe(false);
  });
  it('cannot remove lethal commander damage', () => {
    const s = podState(); s.playerBattlefield = [card('The Golden Throne', 'player')];
    s.commanderDamage = { player: { ai3_cmd_Greyfax: 21 } };
    const next = runStateBasedActions(s);
    expect(next.playerLife).toBe(1); expect(isEliminated(next, 'player')).toBe(true);
    expect(next.commanderDamage.player.ai3_cmd_Greyfax).toBe(21);
    expect(next.logHistory.some(l => l.includes('replaces PLAYER losing'))).toBe(true);
  });
  it('exiles a stolen Throne to its owner while protecting its controller', () => {
    const s = podState(); s.playerLife = 0;
    s.playerBattlefield = [card('The Golden Throne', 'ai3')];
    const next = runStateBasedActions(s);
    expect(next.playerLife).toBe(1); expect(next.playerExile).toHaveLength(0);
    expect(next.ai3Exile[0].name).toBe('The Golden Throne');
  });
  it.each(['phased out', 'lost abilities'])('does not read a Throne that is %s', reason => {
    const s = podState(); s.playerLife = 0;
    s.playerBattlefield = [card('The Golden Throne', 'player', reason === 'phased out' ? { phasedOut: true } : { rulesText: '' })];
    expect(isEliminated(runStateBasedActions(s), 'player')).toBe(true);
  });
  it('does not save its controller if removed by the same resolving effect', () => {
    const s = podState(); const throne = card('The Golden Throne', 'player'); s.playerBattlefield = [throne];
    const next = applyMutations(s, [
      { type: 'CHANGE_LIFE', target: 'player', amount: -40 },
      { type: 'MOVE_CARD', cardId: throne.instanceId, to: 'graveyard', destroy: true }
    ], 'ai');
    expect(isEliminated(next, 'player')).toBe(true);
    expect(next.logHistory.some(l => l.includes('[Replacement]'))).toBe(false);
  });
  it('replaces an explicit lose-game effect without adding a trigger', () => {
    const s = podState(); s.ai2Battlefield = [card('The Golden Throne')];
    const next = resolveGameEffect(s, { type: 'LOSE_GAME', seat: 'ai2', sourceName: 'Pact' });
    expect(next.ai2Life).toBe(1); expect(isEliminated(next, 'ai2')).toBe(false);
    expect(next.ai2Exile[0].name).toBe('The Golden Throne'); expect(next.stack).toHaveLength(0);
  });
  it('does not replace an opponent winning the game or a concession', () => {
    const s = podState(); s.ai2Battlefield = [card('The Golden Throne')];
    const win = resolveGameEffect(s, { type: 'WIN_GAME', seat: 'ai3', sourceName: 'Hellkite Tyrant' });
    expect(win.gameOver.winner).toBe('ai3'); expect(win.ai2Battlefield).toHaveLength(1);
    const conceded = concedeSeat(s, 'ai2'); expect(isEliminated(conceded, 'ai2')).toBe(true);
    expect(conceded.logHistory.some(l => l.includes('[Replacement]'))).toBe(false);
  });
  it('respects a locked life total, but still replaces a discrete loss event', () => {
    let s = podState(); s.ai2Battlefield = [card('The Golden Throne')];
    s = stampPlayerProtection(s, 'ai2', { lifeLock: true });
    const next = resolveGameEffect(s, { type: 'LOSE_GAME', seat: 'ai2' });
    expect(next.ai2Life).toBe(40); expect(next.ai2Exile).toHaveLength(1);
    expect(isEliminated(next, 'ai2')).toBe(false);
    s.ai2Life = 0;
    expect(isEliminated(runStateBasedActions(s), 'ai2')).toBe(true);
  });
  it('classifies the implemented replacement independently of its mana ability', () => {
    const throne = card('The Golden Throne');
    expect(hasReplacementEffect({ ...throne, rulesText: throne.rulesText.split('\n')[0] })).toBe(true);
  });
});
