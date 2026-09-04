// 4A (fix pass) — THE STANDINGS OF A GAME STILL BEING PLAYED (four-seat
// series, wave 4; plan §7, §0.4 R6, M20).
//
// The human's seat leaves, two or more seats play on, and the human presses
// "Leave the table": the client wants the table it finished in, not a
// game-over check. `standingsNow` is that read — `standingsFor` with nobody
// losing THIS check — and it is additive: `checkGameEnd` is untouched, which
// is what this file pins beside it. Applied state only, built through the
// real sweep (`runStateBasedActions`), never by hand-stamping a record.

import { describe, it, expect } from 'vitest';
import { runStateBasedActions } from '../sba';
import { standingsNow, checkGameEnd } from '../elimination';
import { turnOrdinal } from '../phases';
import { liveSeats } from '../seats';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'PhasedOut'];

const table = (seats, over = {}) => {
  const s = {
    turnOrder: [...seats],
    seats: seats.reduce((acc, seat) => ({
      ...acc,
      [seat]: seat === 'player'
        ? { kind: 'human', personaId: null }
        : { kind: 'ai', personaId: { ai: 'jace', ai2: 'liliana', ai3: 'chandra' }[seat] }
    }), {}),
    stack: [], logHistory: [], turnNumber: 7, currentPhase: 'main1',
    activePlayer: 'ai', priorityPlayer: 'ai', passedInSuccession: 0,
    commanderDamage: seats.reduce((acc, seat) => ({ ...acc, [seat]: {} }), {})
  };
  seats.forEach(seat => {
    ZONES.forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
    s[`${seat}DeckedOut`] = false;
    s[`${seat}CommandZone`] = { commander: { instanceId: `${seat}_cmd_1`, name: `Commander of ${seat}` }, taxCount: 0, inZone: true };
  });
  return { ...s, ...over };
};

describe('4A — standingsNow: the finishing table of a game in progress (§7)', () => {
  it('four seats, two departed in different sweeps: the live seats tie for first, the departed keep their places', () => {
    // ai3 dies first (sweep 1), then the human (sweep 2); ai and ai2 play on.
    const afterFirst = runStateBasedActions(table(SEATS, { ai3Life: 0 }));
    const afterSecond = runStateBasedActions({ ...afterFirst, playerLife: 0 });
    expect(liveSeats(afterSecond)).toEqual(['ai', 'ai2']);
    expect(checkGameEnd(afterSecond)).toEqual({ over: false });

    const rows = standingsNow(afterSecond);
    expect(rows.map(r => [r.seat, r.place, r.reason, r.sweep])).toEqual([
      ['ai', 1, null, null],
      ['ai2', 1, null, null],
      ['player', 3, 'life', 2],
      ['ai3', 4, 'life', 1]
    ]);
    // A live row carries the persona and the life the seat still has; a
    // departed row keeps the turn its sweep recorded.
    expect(rows[0]).toMatchObject({ personaId: 'jace', life: 40 });
    expect(rows[2]).toMatchObject({ personaId: null, life: 0, turn: turnOrdinal(afterSecond), detail: null });
    // The read does not end the game and does not touch the state.
    expect(afterSecond.gameOver).toBeUndefined();
  });

  it('nobody has left yet: every live seat shares first place and no row claims a reason', () => {
    const rows = standingsNow(table(SEATS));
    expect(rows.map(r => [r.seat, r.place, r.reason])).toEqual([
      ['player', 1, null], ['ai', 1, null], ['ai2', 1, null], ['ai3', 1, null]
    ]);
  });

  it('TWO SEATS: the same read gives the two rows of a live two-player game, and checkGameEnd still says nothing is over', () => {
    const two = table(['player', 'ai']);
    const now = turnOrdinal(two);
    expect(standingsNow(two)).toEqual([
      { seat: 'player', personaId: null, place: 1, life: 40, reason: null, turn: now, sweep: null, detail: null },
      { seat: 'ai', personaId: 'jace', place: 1, life: 40, reason: null, turn: now, sweep: null, detail: null }
    ]);
    expect(checkGameEnd(two)).toEqual({ over: false });
    // And a two-seat loss is still the end of the game, never a sweep: the
    // standings the SCREEN reads there come from `checkGameEnd`, as before.
    const lost = runStateBasedActions({ ...two, playerLife: 0 });
    const end = checkGameEnd(lost);
    expect(end.over).toBe(true);
    expect(end.winner).toBe('ai');
    expect(end.standings.map(r => [r.seat, r.place, r.reason])).toEqual([['ai', 1, null], ['player', 2, 'life']]);
  });

  it('no state at all is an empty table rather than a throw', () => {
    expect(standingsNow(null)).toEqual([]);
    expect(standingsNow(undefined)).toEqual([]);
  });
});
