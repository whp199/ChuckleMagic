// "Whenever one or more Squirrels you control deal combat damage to a player":
// a changeling is a Squirrel (CR 702.73a), and so is a creature that was given
// the type (CR 613.1d); it is a Human too, for "non-Human creatures".
import { describe, it, expect } from 'vitest';
import { card, table, strike, names, human } from './r2-triggers.fixture';

const hit = (watcher, attackers, more = []) => strike(table({ ai: { bf: [watcher, ...attackers, ...more], lib: ['Forest', 'Forest', 'Forest'] } }), attackers);
const drew = s => names(s, 'ai', 'hand').length;

describe('a changeling that connects is of every creature type', () => {
  it('The Odd Acorn Gang and Prosperous Thief hear a changeling, and no other creature', () => {
    expect([drew(hit('The Odd Acorn Gang', ['Mothdust Changeling'])), drew(hit('The Odd Acorn Gang', ['Grizzly Bears']))]).toEqual([1, 0]);
    expect(names(hit('Prosperous Thief', ['Mothdust Changeling']), 'ai', 'bf')).toContain('Treasure Token');
    expect(names(hit('Prosperous Thief', ['Grizzly Bears']), 'ai', 'bf')).not.toContain('Treasure Token');
  });
  it('several of them together are heard once', () => {
    expect(drew(hit('The Odd Acorn Gang', ['Mothdust Changeling', 'Blistercoil Weird'], ['Maskwood Nexus']))).toBe(1);
  });
  it('Maskwood Nexus makes the Grizzly Bears a Squirrel', () => {
    expect(drew(hit('The Odd Acorn Gang', ['Grizzly Bears'], ['Maskwood Nexus']))).toBe(1);
  });
  it('for Keeper of Fables a changeling is a Human, for Thopter Spy Network it is no artifact', () => {
    expect([drew(hit('Keeper of Fables', ['Mothdust Changeling'])), drew(hit('Keeper of Fables', ['Grizzly Bears'])), drew(hit('Thopter Spy Network', ['Mothdust Changeling']))]).toEqual([0, 1, 0]);
  });
  it('Broodcaller Scourge counts the damage a changeling dealt', () => {
    const hand = ['Hill Giant', 'Centaur Courser'].map(n => card(n, 'player'));
    const s = strike(human(table({ player: { bf: ['Broodcaller Scourge', card('Mothdust Changeling', 'player', { tempPower: 2 })], hand } }), 'player'), ['Mothdust Changeling'], 'ai2', 'player');
    expect(s.pendingCardPick?.candidateIds || s.requests?.[0]?.candidateIds).toEqual([hand[1].instanceId]);
  });
});
