import { describe, it, expect } from 'vitest';
import { fire, human, names, settle, table } from './r2-triggers.fixture';
import { resumeRequest } from '../requests';

const woken = (name, type) => {
  const s = human(table({ player: { bf: [name], hand: ['Shock', 'Hill Giant'] } }, { activePlayer: 'player' }), 'player');
  return settle(fire(s, { type, controller: 'player', subject: s.playerBattlefield[0] }));
};
const pick = (s, seat) => { const r = resumeRequest({ ...s, pendingPlayerChoice: null }, s.pendingPlayerChoice, seat); return settle(r.state || r); };

// CR 115.1: "target player" is any player, the one who chooses included.
describe('"target player" lets a person choose themselves', () => {
  it.each([['Piranha Marsh', 'etb', 39], ['Infectious Host', 'dies', 38], ['Smoldering Tar', 'upkeep', 39]])('%s', (name, type, left) => {
    const s = woken(name, type);
    expect([s.pendingPlayerChoice.among, s.pendingPlayerChoice.prompt]).toEqual([['player', 'ai', 'ai2', 'ai3'], `"${name}" — choose a target player`]);
    expect(pick(s, 'player').playerLife).toBe(left);
    const other = pick(s, 'ai3');
    expect([other.playerLife, other.ai3Life]).toEqual([40, left]);
  });
  it('Mournwhelk can empty the own hand', () => {
    const s = pick(woken('Mournwhelk', 'etb'), 'player');
    expect([names(s, 'player', 'hand'), names(s, 'player', 'gy').sort()]).toEqual([[], ['Hill Giant', 'Shock']]);
  });
  it('"target opponent" never offers oneself', () => {
    expect(woken('Geralf\'s Messenger', 'etb').pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
  });
});
