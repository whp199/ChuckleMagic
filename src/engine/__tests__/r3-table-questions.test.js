// Several triggers that name a player wait at once: each has its own target
// (CR 603.3d), so the person is asked for each of them, one after the other.
import { describe, it, expect } from 'vitest';
import { cast, human, table } from './r3-table.fixture';
import { dropRequestsFor, resumeRequest } from '../requests';
import { concedeSeat } from '../elimination';
import { fromView, viewFor } from '../mirror';

const lives = s => ['player', 'ai', 'ai2', 'ai3'].map(seat => s[`${seat}Life`]);
const answer = (s, seat) => resumeRequest(s, s.pendingPlayerChoice, seat, {}).state;
/** Three creatures die at once while `who` controls Blood Artist. */
const threeDie = (name = 'Blood Artist', who = 'player') => cast(human(table({ [who]: { bf: [name] }, ai: { hand: ['Damnation'], bf: ['Hill Giant', 'Grizzly Bears'] } }), 'player'), 'Damnation');

describe('triggers that aim at a player, waiting at once', () => {
  it.each(['Blood Artist', 'Falkenrath Noble'])('%s with three deaths: three questions, three answers', (name) => {
    let s = threeDie(name);
    expect(lives(s)).toEqual([40, 40, 40, 40]); // nothing was decided for the person
    expect(s.pendingPlayerChoice.rest).toHaveLength(2);
    s = answer(s, 'ai2');
    expect(lives(s)).toEqual([41, 40, 39, 40]);
    s = answer(s, 'ai');
    s = answer(s, 'player');
    expect(lives(s)).toEqual([42, 39, 39, 40]);
    expect(s.pendingPlayerChoice).toBeFalsy();
    expect(s.logHistory.filter(l => l === `"${name}": PLAYER chooses a player.`)).toHaveLength(3);
  });
  it('one death is one question, and a computer seat is asked nothing', () => {
    const one = cast(human(table({ player: { bf: ['Blood Artist'] }, ai: { hand: ['Damnation'] } }), 'player'), 'Damnation');
    expect(one.pendingPlayerChoice.rest).toBeUndefined();
    const computer = threeDie('Blood Artist', 'ai2');
    expect(computer.pendingPlayerChoice).toBeFalsy();
    expect(computer.ai2Life).toBe(43);
  });
  it('a trigger that aims at nobody asks nothing', () => {
    const s = threeDie('Zulaport Cutthroat');
    expect(s.pendingPlayerChoice).toBeFalsy();
    expect(lives(s)).toEqual([41, 39, 39, 39]); // only the Cutthroat's own controller's creature: itself
  });
  it('a player who leaves meanwhile is no candidate for the questions still waiting', () => {
    const s = answer(concedeSeat(threeDie(), 'ai2', {}), 'ai');
    expect(s.pendingPlayerChoice.among).toEqual(['player', 'ai', 'ai3']);
  });
  it('the last candidate is not asked about: with one player left each trigger takes that one', () => {
    const open = threeDie();
    const s = { ...open, seats: { ...open.seats, ai2: { ...open.seats.ai2, eliminated: true }, ai3: { ...open.seats.ai3, eliminated: true }, ai: { ...open.seats.ai, eliminated: true } } };
    const end = answer(s, 'player');
    expect(end.pendingPlayerChoice).toBeFalsy();
    expect(end.playerLife).toBe(40);
  });
  it('all of them go with the person who leaves the game (CR 800.4a)', () => {
    const open = threeDie();
    const s = dropRequestsFor({ ...open, seats: { ...open.seats, player: { ...open.seats.player, eliminated: true } } }, 'player', {});
    expect(s.pendingPlayerChoice).toBeFalsy();
    expect(lives(s)).toEqual(lives(open));
  });
  it('the waiting questions name the same seats in every seat\'s view', () => {
    const s = threeDie(), seen = viewFor(s, 'ai2');
    expect(seen.pendingPlayerChoice.rest.map(r => r.controller)).toEqual(['player', 'player']);
    expect(seen.pendingPlayerChoice.rest[0].among).toEqual(['player', 'ai2', 'ai', 'ai3']);
    expect(fromView(seen, 'ai2').pendingPlayerChoice).toEqual(s.pendingPlayerChoice);
  });
});
