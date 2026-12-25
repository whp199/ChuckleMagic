// "Deals N damage to target player or planeswalker" on a trigger: aimed as it
// goes on the stack (CR 603.3d), at a planeswalker or any player.
import { describe, it, expect } from 'vitest';
import { card, table, settle, fire, human, offered, waiting, idOf, named, change } from './r2-triggers.fixture';
import { resolveSpell } from './play-table.fixture';

const etb = (s, c) => fire(s, { type: 'etb', controller: c.owner, subject: c, payload: {} });
const board = (name, seat, over = {}) => { const c = card(name, seat, over);
  return [c, table({ [seat]: { bf: [c, 'Elite Vanguard'] }, ai2: { bf: ['Jace Beleren', 'Hill Giant'] }, ai3: { life: 9 } })]; };
const at = (s, target) => settle({ ...s, stack: s.stack.map(i => ({ ...i, targetCardId: target,
  targetEnteredAt: s.ai2Battlefield.find(c => c.instanceId === target)?.enteredAt ?? null })) });

describe('a trigger that burns a player or planeswalker', () => {
  it.each([['Keldon Marauders', true], ['Viashino Pyromancer', true], ['Sunscorched Desert', true], ['Kessig Malcontents', true], ['Cinder Hellion', false]])(
    '%s asks its player for a planeswalker or a player, and no creature', (name, oneself) => {
      const [c, s] = board(name, 'player'), t = etb(human(s, 'player'), c);
      expect(waiting(t)).toEqual([name]);
      expect(offered(t)).toEqual([...(oneself ? ['PLAYER'] : []), 'AI', 'AI2', 'AI3', 'Jace Beleren']);
    });
  it('Scuttling Doom Engine, once it died, may aim at an opponent or planeswalker', () => {
    const [c, s] = board('Scuttling Doom Engine', 'player');
    const t = resolveSpell(human({ ...s, aiHand: [card('Murder')] }, 'player'), 'Murder', { targetCardId: c.instanceId }, 'ai');
    expect(offered(t)).toEqual(['AI', 'AI2', 'AI3', 'Jace Beleren']);
  });
  it('the damage goes where it was aimed: a player, oneself, or loyalty (CR 120.3c)', () => {
    const [c, s] = board('Viashino Pyromancer', 'ai'), t = etb(s, c);
    expect([at(t, 'ai2').ai2Life, at(t, 'ai').aiLife]).toEqual([38, 38]);
    const jace = at(t, idOf(s, 'Jace Beleren'));
    expect([jace.ai2Life, named(jace, 'ai2', 'Jace Beleren')[0].counters.loyalty]).toEqual([40, 1]);
  });
  it('the amount is counted as it resolves: the Humans, twice the kicks', () => {
    const [c, s] = board('Kessig Malcontents', 'ai'), t = etb(s, c);
    expect(at(t, 'ai2').ai2Life).toBe(38);
    expect(at({ ...t, aiBattlefield: t.aiBattlefield.filter(x => x.name !== 'Elite Vanguard') }, 'ai2').ai2Life).toBe(39);
    const [d, k] = board('Deathforge Shaman', 'ai', { timesKicked: 2 });
    expect(at(etb(k, d), 'ai2').ai2Life).toBe(36);
  });
  it('a computer seat burns the opponent nearest to losing', () => {
    const [c, s] = board('Viashino Pyromancer', 'ai');
    expect(settle(etb(s, c)).ai3Life).toBe(7);
  });
  it('Axelrod Gunnarson gains the life and deals the damage', () => {
    const g = card('Grizzly Bears', 'ai2'), axe = card('Axelrod Gunnarson');
    let s = table({ ai: { bf: [axe] }, ai2: { bf: [g, 'Jace Beleren'] }, ai3: { hand: ['Murder'], life: 9 } });
    s = change(s, [{ type: 'DAMAGE_CREATURE', cardId: g.instanceId, amount: 1, sourceCard: axe, sourceSide: 'ai' }]);
    s = settle(resolveSpell(s, 'Murder', { targetCardId: g.instanceId }, 'ai3'));
    expect([s.aiLife, s.ai3Life]).toEqual([41, 8]);
  });
});
