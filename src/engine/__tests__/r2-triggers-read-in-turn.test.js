// Whose creatures, how many, and which time: read as the card says it.
import { describe, it, expect } from 'vitest';
import { card, table, settle, fire, change, human, names, named, cast, size } from './r2-triggers.fixture';

describe('"if this is the first time this ability has resolved this turn"', () => {
  const times = (name, event, n, lib = ['Shock', 'Shock', 'Shock']) => { let s = table({ ai: { bf: [name], lib } }); const seen = [];
    for (let i = 0; i < n; i += 1) { s = settle(fire(s, event())); seen.push([s.aiLife, s.playerLife]); } return [s, seen]; };
  it('Omnath, Locus of Creation gives nothing the fourth and fifth time', () => {
    const [, seen] = times('Omnath, Locus of Creation', () => ({ type: 'landfall', controller: 'ai', subject: card('Forest') }), 5);
    expect(seen).toEqual([[44, 40], [44, 40], [44, 36], [44, 36], [44, 36]]);
  });
  it('Belladonna Took: life, a card, a counter, and then nothing', () => {
    const [s, seen] = times('Belladonna Took', () => ({ type: 'etb', controller: 'ai', subject: card('Hill Giant', 'ai', { isToken: true }) }), 5);
    expect([seen.map(x => x[0]), names(s, 'ai', 'hand'), named(s, 'ai', 'Belladonna Took')[0].counters]).toEqual([[41, 41, 41, 41, 41], ['Shock'], { '+1/+1': 1 }]);
  });
});

describe('"each creature defending player controls"', () => {
  const attack = (name, own = {}) => { const c = card(name, 'ai', { attacking: true, attackingPlayer: 'ai2' });
    const s = settle(fire(table({ ai: { bf: [c, 'Elite Vanguard'], ...own }, ai2: { bf: ['Elite Vanguard', 'Ornithopter', 'Suntail Hawk'] }, ai3: { bf: ['Elite Vanguard'] } }),
      { type: 'attack', controller: 'ai', subject: c, payload: { defender: 'ai2', attackersCount: 1 } }));
    return [names(s, 'ai2', 'bf'), names(s, 'ai3', 'bf'), names(s, 'ai', 'bf')]; };
  const kept = (name, theirs) => [theirs, ['Elite Vanguard'], [name, 'Elite Vanguard']];
  it('Gouged Zealot with four card types in the graveyard', () => expect(attack('Gouged Zealot', { gy: ['Forest', 'Shock', 'Hill Giant', 'Bonesplitter'] })).toEqual(kept('Gouged Zealot', ['Ornithopter'])));
  it('and not with three', () => expect(attack('Gouged Zealot', { gy: ['Forest', 'Shock', 'Hill Giant'] })).toEqual(kept('Gouged Zealot', ['Elite Vanguard', 'Ornithopter', 'Suntail Hawk'])));
  it('Ronin Cliffrider', () => expect(attack('Ronin Cliffrider')).toEqual(kept('Ronin Cliffrider', ['Ornithopter'])));
  it('Scalding Salamander spares what flies', () => expect(attack('Scalding Salamander')).toEqual(kept('Scalding Salamander', ['Ornithopter', 'Suntail Hawk'])));
});

describe('Anthem of Rakdos doubles only with no cards in hand', () => {
  it.each([[[], 34], [['Shock'], 37]])('hand %j', (hand, life) => {
    const g = card('Hill Giant'), s = table({ ai: { bf: ['Anthem of Rakdos', g], hand } });
    expect(settle(change(s, [{ type: 'CHANGE_LIFE', target: 'ai2', amount: -3, isDamage: true, sourceCard: g, sourceSide: 'ai' }])).ai2Life).toBe(life);
  });
});

describe('Great Unclean One counts the opponents with less life after the loss (CR 608.2c)', () => {
  const made = lives => { const [ai2, ai3, player] = lives, s = table({ ai: { bf: ['Great Unclean One'] }, ai2: { life: ai2 }, ai3: { life: ai3 }, player: { life: player } });
    return named(settle(fire(s, { type: 'endStep', controller: 'ai', subject: null })), 'ai', 'Plaguebearer of Nurgle').length; };
  it.each([[[41, 40, 10], 3], [[44, 43, 41], 1], [[44, 43, 42], 0]])('%j', (lives, n) => expect(made(lives)).toBe(n));
});

it('Twisted Sewer-Witch gives the Rat it makes a Role as well', () => {
  const s = settle(cast(table({ ai: { hand: ['Twisted Sewer-Witch'], bf: ['Muck Rats', 'Hill Giant'] } }), 'Twisted Sewer-Witch'));
  const rats = s.aiBattlefield.filter(c => /\bRat\b/.test(c.typeLine)).map(c => c.instanceId);
  expect(rats).toHaveLength(2);
  expect(named(s, 'ai', 'Wicked Role').map(c => c.attachedTo).sort()).toEqual([...rats].sort());
  expect(size(s, 'Muck Rats')).toBe('2/2');
});

it('a person is asked before Ronin Cliffrider does it', () => {
  const c = card('Ronin Cliffrider', 'player', { attacking: true, attackingPlayer: 'ai2' });
  const s = settle(fire(human(table({ player: { bf: [c] }, ai2: { bf: ['Elite Vanguard'] } }, { activePlayer: 'player' }), 'player'),
    { type: 'attack', controller: 'player', subject: c, payload: { defender: 'ai2', attackersCount: 1 } }));
  expect([s.requests?.[0]?.type, names(s, 'ai2', 'bf')]).toEqual(['mayGate', ['Elite Vanguard']]);
});
