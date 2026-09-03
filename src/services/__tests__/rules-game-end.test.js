// Four-seat series, step 2D — `checkGameEnd` as the table reads it from
// rules.js: the four old fields byte-identical at two players (the loser's
// reason, a null detail, the old draw string), `standings` beside them, and
// the pod outcomes — the game goes on while two seats survive a check, the
// sole survivor wins (CR 104.2a), a draw only when the last live seats lose
// together (104.4a). The existing `checkGameEnd` pins in rules.test.js are
// untouched; this file adds the deep-equal form of each.

import { describe, it, expect } from 'vitest';
import { checkGameEnd } from '../rules';
import { runStateBasedActions } from '../../engine/sba';
import { gameOverLine } from '../../engine/elimination';
import { turnOrdinal } from '../../engine/phases';

const base = {
  playerLife: 40, aiLife: 40,
  playerDeckedOut: false, aiDeckedOut: false,
  commanderDamage: { player: {}, ai: {} },
  turnNumber: 3, activePlayer: 'player'
};
const row = (seat, place, over = {}) => ({
  seat, personaId: null, place, life: 40, reason: null, turn: turnOrdinal(base), sweep: null, detail: null, ...over
});

describe('checkGameEnd at two players — the old answer, plus standings', () => {
  it('a healthy game is exactly { over: false }', () => {
    expect(checkGameEnd(base)).toEqual({ over: false });
    expect(checkGameEnd({ ...base, commanderDamage: { player: { ai_cmd_x: 20 }, ai: {} } })).toEqual({ over: false });
    expect(checkGameEnd(null)).toEqual({ over: false });
  });

  it('life loss', () => {
    expect(checkGameEnd({ ...base, aiLife: 0 })).toEqual({
      over: true, winner: 'player', reason: 'life', detail: null,
      standings: [row('player', 1), row('ai', 2, { life: 0, reason: 'life', sweep: 1 })]
    });
  });

  it('decking', () => {
    expect(checkGameEnd({ ...base, playerDeckedOut: true })).toEqual({
      over: true, winner: 'ai', reason: 'decking', detail: null,
      standings: [row('ai', 1), row('player', 2, { reason: 'decking', sweep: 1 })]
    });
  });

  it('21 commander damage — the top-level detail stays null; the standings name the commander', () => {
    const result = checkGameEnd({ ...base, commanderDamage: { player: { ai_cmd_x: 21 }, ai: {} } });
    expect(result).toEqual({
      over: true, winner: 'ai', reason: 'commander', detail: null,
      standings: [
        row('ai', 1),
        row('player', 2, { reason: 'commander', sweep: 1, detail: { commanderId: 'ai_cmd_x', name: null, owner: 'ai' } })
      ]
    });
    // The name is read off the object when it is anywhere in the game.
    const named = checkGameEnd({
      ...base, aiBattlefield: [{ instanceId: 'ai_cmd_x', owner: 'ai', name: 'Kefka, Court Mage', isCommander: true }],
      commanderDamage: { player: { ai_cmd_x: 21 }, ai: {} }
    });
    expect(named.standings[1].detail).toEqual({ commanderId: 'ai_cmd_x', name: 'Kefka, Court Mage', owner: 'ai' });
  });

  it('simultaneous loss is a draw with the old reason and detail', () => {
    expect(checkGameEnd({ ...base, playerLife: 0, aiLife: 0 })).toEqual({
      over: true, winner: 'draw', reason: 'life', detail: 'Both players lost simultaneously.',
      standings: [row('player', 1, { life: 0, reason: 'life', sweep: 1 }), row('ai', 1, { life: 0, reason: 'life', sweep: 1 })]
    });
    // Reason precedence is the old one — life before decking before commander — read off the player first.
    expect(checkGameEnd({ ...base, playerDeckedOut: true, aiLife: 0 })).toMatchObject({ winner: 'draw', reason: 'decking' });
  });

  it('a bare fixture with playerLife 0 still reports the AI as the winner', () => {
    const result = checkGameEnd({ playerLife: 0 });
    expect(result).toMatchObject({ over: true, winner: 'ai', reason: 'life', detail: null });
    expect(result.standings.map(r => [r.seat, r.place, r.life])).toEqual([['ai', 1, null], ['player', 2, 0]]);
  });

  it("the watcher's line through gameOverLine is today's string for each outcome", () => {
    expect(gameOverLine(checkGameEnd({ ...base, aiLife: 0 }))).toBe('=== GAME OVER: PLAYER wins (life) ===');
    expect(gameOverLine(checkGameEnd({ ...base, playerDeckedOut: true }))).toBe('=== GAME OVER: AI wins (decking) ===');
    expect(gameOverLine(checkGameEnd({ ...base, playerLife: 0, aiLife: 0 }))).toBe('=== GAME OVER: Draw (life) ===');
  });
});

describe('checkGameEnd over a pod', () => {
  const pod = (over = {}) => {
    const s = {
      turnOrder: ['player', 'ai', 'ai2', 'ai3'],
      seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } },
      stack: [], logHistory: [], turnNumber: 4, activePlayer: 'ai2', priorityPlayer: 'ai2',
      commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} }
    };
    ['player', 'ai', 'ai2', 'ai3'].forEach(seat => {
      ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].forEach(z => { s[`${seat}${z}`] = []; });
      s[`${seat}Life`] = 40;
      s[`${seat}DeckedOut`] = false;
    });
    return { ...s, ...over };
  };

  it('one seat losing among four is not the end: the sweep departs it and the check reads three live seats', () => {
    const state = pod({ ai2Life: 0 });
    expect(checkGameEnd(state)).toEqual({ over: false });
    const swept = runStateBasedActions(state);
    expect(swept.seats.ai2.eliminated).toMatchObject({ reason: 'life', sweep: 1 });
    expect(checkGameEnd(swept)).toEqual({ over: false });
  });

  it('two survivors of a check keep playing; one survivor wins; none is a draw', () => {
    expect(checkGameEnd(pod({ ai2Life: 0, ai3Life: 0 }))).toEqual({ over: false });
    expect(checkGameEnd(pod({ aiLife: 0, ai2Life: 0, ai3Life: 0 }))).toMatchObject({ over: true, winner: 'player', reason: 'life', detail: null });
    expect(checkGameEnd(pod({ playerLife: 0, aiLife: 0, ai2Life: 0, ai3Life: 0 })))
      .toMatchObject({ over: true, winner: 'draw', reason: 'life', detail: 'All remaining players lost simultaneously.' });
  });

  it('the last seat standing: the departed seats keep their place, turn and sweep', () => {
    const state = pod({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace', eliminated: { reason: 'commander', turn: 14, sweep: 2, by: 'player_cmd_1' } },
        ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } },
        ai3: { kind: 'ai', personaId: 'chandra' }
      },
      eliminationSweeps: 2, ai3DeckedOut: true,
      playerCommandZone: { commander: { instanceId: 'player_cmd_1', name: 'Kefka, Court Mage' }, taxCount: 2, inZone: true }
    });
    const end = checkGameEnd(state);
    expect(end).toMatchObject({ over: true, winner: 'player', reason: 'decking', detail: null });
    expect(end.standings).toEqual([
      { seat: 'player', personaId: null, place: 1, life: 40, reason: null, turn: turnOrdinal(state), sweep: null, detail: null },
      { seat: 'ai3', personaId: 'chandra', place: 2, life: 40, reason: 'decking', turn: turnOrdinal(state), sweep: 3, detail: null },
      { seat: 'ai', personaId: 'jace', place: 3, life: 40, reason: 'commander', turn: 14, sweep: 2, detail: { commanderId: 'player_cmd_1', name: 'Kefka, Court Mage', owner: 'player' } },
      { seat: 'ai2', personaId: 'liliana', place: 4, life: 40, reason: 'life', turn: 9, sweep: 1, detail: null }
    ]);
    expect(gameOverLine(end)).toBe('=== GAME OVER: PLAYER wins (decking) ===');
  });
});
