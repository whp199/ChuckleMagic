// Heroic and its kin: "Whenever you cast a spell that targets this creature".
// The spell is what is cast, the creature is what it is aimed at (CR 601.2c, 603.2).
import { describe, it, expect } from 'vitest';
import { card, table, cast, stacked, settle } from './hearing-cards';

const aimed = (s, spell, target, seat = 'ai') => cast(s, card(spell, seat), seat, { targetCardId: target.instanceId });

describe('a spell that targets a creature', () => {
  it('Akroan Crusader makes a Soldier when its controller aims a spell at it, whatever the spell', () => {
    const hero = card('Akroan Crusader'), other = card('Grizzly Bears'), s = table({ aiBattlefield: [hero, other] });
    for (const spell of ['Giant Growth', 'Shock']) {
      const hit = aimed(s, spell, hero);
      expect(stacked(hit)).toEqual(['Akroan Crusader']);
      const done = settle({ ...hit, stack: hit.stack.slice(-1) });
      expect(done.aiBattlefield.filter(c => c.isToken).map(c => [c.typeLine, c.power, c.toughness].join(' '))).toEqual([expect.stringMatching(/Soldier 1 1$/)]);
    }
  });
  it('not for a spell aimed elsewhere, one with no target, or an opponent\'s', () => {
    const hero = card('Akroan Crusader'), other = card('Grizzly Bears'), s = table({ aiBattlefield: [hero, other] });
    expect(stacked(aimed(s, 'Giant Growth', other))).toEqual([]);
    expect(stacked(cast(s, card('Divination')))).toEqual([]);
    expect(stacked(aimed(s, 'Shock', hero, 'player'))).toEqual([]);
  });
  it('Phalanx Leader strengthens each creature its controller has', () => {
    const hero = card('Phalanx Leader'), other = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'player');
    const hit = aimed(table({ aiBattlefield: [hero, other], playerBattlefield: [theirs] }), 'Giant Growth', hero);
    const done = settle({ ...hit, stack: hit.stack.slice(-1) });
    expect([done.aiBattlefield.map(c => c.counters['+1/+1']), done.playerBattlefield[0].counters]).toEqual([[1, 1], {}]);
  });
  it('Season of Growth asks for a creature its controller has', () => {
    const mine = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'player');
    const s = table({ aiBattlefield: [card('Season of Growth'), mine], playerBattlefield: [theirs] });
    expect([stacked(aimed(s, 'Giant Growth', mine)), stacked(aimed(s, 'Shock', theirs))]).toEqual([['Season of Growth'], []]);
  });
  it('Fabled Hero puts the counter on itself, not on the spell', () => {
    const hero = card('Fabled Hero'), hit = aimed(table({ aiBattlefield: [hero] }), 'Giant Growth', hero);
    expect(settle({ ...hit, stack: hit.stack.slice(-1) }).aiBattlefield[0].counters).toEqual({ '+1/+1': 1 });
  });
  it('Adaptive Training Post counts its own spells up to three', () => {
    const at = n => { const hit = cast(table({ aiBattlefield: [card('Adaptive Training Post', 'ai', { counters: { charge: n } })] }), card('Divination'));
      return stacked(hit).length ? settle({ ...hit, stack: hit.stack.slice(-1) }).aiBattlefield[0].counters.charge : null; };
    expect([at(1), at(3)]).toEqual([2, null]);
  });
});
