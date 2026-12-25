// "Search your library for up to X … cards": X is counted as the search
// resolves (CR 608.2h), and is not one.
import { describe, it, expect } from 'vitest';
import { announceZoneTargets } from '../zoneTargets';
import { card, table, die, cast, move, settle } from './hearing-cards';

const forests = (n, seat = 'ai') => Array.from({ length: n }, () => card('Forest', seat));
const count = (state, name, zone = 'aiBattlefield') => state[zone].filter(c => c.name === name).length;

describe('up to X cards', () => {
  const season = (seat, creatures, over = {}) => settle(cast(table({ [`${seat}Battlefield`]: creatures, [`${seat}Library`]: forests(4, seat), activePlayer: seat, ...over }), card('Harvest Season', seat), seat));
  const bears = (seat, tapped) => Array.from({ length: 4 }, (_, i) => card('Hill Giant', seat, { tapped: i < tapped }));
  it('Harvest Season: as many lands as creatures are tapped, none for none', () => {
    expect([3, 1, 0].map(n => count(season('ai', bears('ai', n)), 'Forest'))).toEqual([3, 1, 0]);
  });
  it('Harvest Season: a person is asked for that many', () => {
    const s = season('player', bears('player', 3));
    expect(s.requests.map(r => r.slotConfig[0].count)).toEqual([3]);
  });
  it('Rampant Rejuvenator: its power as it died', () => {
    const dead = n => { const it = card('Rampant Rejuvenator', 'ai', { counters: { '+1/+1': n } }); return settle(die(table({ aiBattlefield: [it], aiLibrary: forests(4) }), it.instanceId)); };
    expect([2, 3, 0].map(n => count(dead(n), 'Forest'))).toEqual([2, 3, 0]);
  });
  it('Sporocyst: the X it was cast with, none when it was put onto the battlefield', () => {
    const s = settle(cast(table({ aiLibrary: forests(4) }), card('Sporocyst', 'ai', { xValue: 2 })));
    expect([count(s, 'Sporocyst'), count(s, 'Forest')]).toEqual([1, 2]);
    const it = card('Sporocyst');
    expect(count(settle(move(table({ aiHand: [it], aiLibrary: forests(4) }), it.instanceId, 'battlefield')), 'Forest')).toBe(0);
  });
});

describe('counts taken from a creature that has died', () => {
  it('Marketback Walker: a card for each +1/+1 counter it had', () => {
    const dead = n => { const it = card('Marketback Walker', 'ai', { counters: { '+1/+1': n } }); return settle(announceZoneTargets(die(table({ aiBattlefield: [it], aiLibrary: forests(4) }), it.instanceId))).aiHand.length; };
    expect([dead(3), dead(0)]).toEqual([3, 0]);
  });
});
