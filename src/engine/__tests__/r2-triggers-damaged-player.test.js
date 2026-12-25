import { describe, it, expect } from 'vitest';
import { card, change, fire, human, idOf, names, settle, size, strike, table } from './r2-triggers.fixture';
import { resolveScriptedItem } from '../resolution';
import { playerCountersOf } from '../playerCounters';
import { toxicTotal } from '../toxic';

const library = seat => Array.from({ length: 8 }, () => card('Forest', seat));
const four = (mine, over = {}) => table({ ai: { bf: mine, lib: library('ai') }, ai2: { lib: library('ai2') }, ai3: { lib: library('ai3') }, player: { lib: library('player') } }, over);
const mills = s => ['ai', 'ai2', 'ai3', 'player'].map(seat => names(s, seat, 'gy').length);

describe('"that player" of combat damage is the player who was dealt it (CR 608.2c)', () => {
  it('Shriekgeist: that player mills two cards, not its controller', () => {
    expect(mills(strike(four(['Shriekgeist']), ['Shriekgeist']))).toEqual([0, 2, 0, 0]);
    expect(mills(strike(four(['Shriekgeist']), ['Shriekgeist'], 'player'))).toEqual([0, 0, 0, 2]);
  });
  it('Shadow Stinger mills the damaged player three cards', () => {
    expect(mills(strike(four(['Shadow Stinger']), ['Shadow Stinger'], 'ai3'))).toEqual([0, 0, 3, 0]);
  });
  it.each([['Demon of Loathing', ['Hill Giant']], ['Greater Harvester', ['Hill Giant', 'Forest']], ['Akki Underminer', ['Forest']]])('%s makes the damaged player sacrifice, whichever seat that is', (name, given) => {
    const zone = { bf: ['Hill Giant', 'Forest'] };
    const hit = (defender, seat) => strike(human(table({ player: zone, ai: zone, ai2: zone, ai3: zone, [seat]: { bf: [name] } }), 'player'), [name], defender, seat);
    const lost = s => ['player', 'ai', 'ai2', 'ai3'].map(seat => names(s, seat, 'gy').sort());
    expect(lost(hit('ai3', 'ai'))).toEqual([[], [], [], [...given].sort()]);
    expect(lost(hit('ai2', 'player'))).toEqual([[], [], [...given].sort(), []]);
    const asked = hit('player', 'ai');
    expect([lost(asked), !!(asked.requests || asked.pendingKeepSacrifice)]).toEqual([[[], [], [], []], true]);
  });
  it('Screeching Silcaw mills only with three artifacts', () => {
    expect(mills(strike(four(['Screeching Silcaw', 'Sol Ring', 'Manalith']), ['Screeching Silcaw']))).toEqual([0, 0, 0, 0]);
    expect(mills(strike(four(['Screeching Silcaw', 'Sol Ring', 'Manalith', 'Ornithopter']), ['Screeching Silcaw']))).toEqual([0, 4, 0, 0]);
  });
  it("Relic Robber: that player gets the Goblin Construct, which can't block and burns them", () => {
    const s = strike(four(['Relic Robber']), ['Relic Robber']);
    expect(['ai', 'ai2', 'ai3', 'player'].map(seat => s[`${seat}Battlefield`].filter(c => c.isToken).length)).toEqual([0, 1, 0, 0]);
    const token = s.ai2Battlefield[0];
    expect(size(s, token)).toBe('0/1');
    expect(token.rulesText.split('\n')).toEqual(["This token can't block.", 'At the beginning of your upkeep, this token deals 1 damage to you.']);
  });
  it("Edric's reward still goes to the creature's own controller", () => {
    const s = strike(four(['Edric, Spymaster of Trest', 'Grizzly Bears']), ['Grizzly Bears']);
    expect(names(s, 'ai', 'hand')).toEqual(['Forest']);
    expect(names(s, 'ai2', 'hand')).toEqual([]);
  });
});

describe('"its controller may" is that player\'s to take (CR 608.2d)', () => {
  const dies = s => change(s, [{ type: 'MOVE_CARD', cardId: idOf(s, 'Grizzly Bears'), to: 'graveyard' }]);
  it('Fecundity: the dead creature\'s controller draws, whoever has the enchantment', () => {
    const s = settle(dies(table({ ai: { bf: ['Fecundity'], lib: library('ai') }, ai2: { bf: ['Grizzly Bears'], lib: library('ai2') } })));
    expect([names(s, 'ai', 'hand').length, names(s, 'ai2', 'hand').length]).toEqual([0, 1]);
  });
  it('and a person is asked for their own creature, not for another player\'s', () => {
    const zones = seat => human(table({ ai: { bf: seat === 'ai' ? ['Fecundity'] : ['Grizzly Bears'], lib: library('ai') }, player: { bf: seat === 'ai' ? ['Grizzly Bears'] : ['Fecundity'], lib: library('player') } }), 'player');
    const mine = dies(zones('ai')), theirs = dies(zones('player'));
    const asked = resolveScriptedItem(mine, mine.stack.at(-1), {});
    expect(asked.requests?.[0]).toMatchObject({ type: 'mayGate', eventFacts: { subjectController: 'player' } });
    const done = resolveScriptedItem(theirs, theirs.stack.at(-1), {});
    expect(done.requests).toBeUndefined();
    expect([names(done.state, 'ai', 'hand').length, names(done.state, 'player', 'hand').length]).toEqual([1, 0]);
  });
  it('Brood Sliver: the Sliver\'s controller gets the token', () => {
    const s = strike(four(['Brood Sliver']), ['Brood Sliver']);
    expect(s.aiBattlefield.filter(c => c.isToken).length).toBe(1);
  });
});

describe('a token keeps every ability quoted for it (CR 111.3)', () => {
  it("Tribble Cluster: X Tribbles that can't block, X its power as it died", () => {
    let s = table({ ai: { bf: [card('Tribble Cluster', 'ai', { counters: { '+1/+1': 2 } })] } });
    const power = Number(size(s, 'Tribble Cluster').split('/')[0]);
    s = settle(change(s, [{ type: 'MOVE_CARD', cardId: idOf(s, 'Tribble Cluster'), to: 'graveyard' }]));
    expect(s.aiBattlefield.map(c => [c.name.replace(/ Token$/, ''), c.rulesText])).toEqual(Array(power).fill(['Tribble', "This token can't block."]));
  });
});

describe('a permanent that makes toxic creatures has no toxic of its own (CR 702.164a)', () => {
  it('Basilica Shepherd hits without poison, its Mites have toxic 1', () => {
    const s = strike(four(['Basilica Shepherd']), ['Basilica Shepherd']);
    expect(playerCountersOf(s, 'ai2').poison || 0).toBe(0);
    expect(toxicTotal(s.aiBattlefield[0])).toBe(0);
    const made = settle(fire(four(['Basilica Shepherd']), { type: 'etb', controller: 'ai', subject: s.aiBattlefield[0] }));
    expect(made.aiBattlefield.filter(c => c.isToken).map(c => toxicTotal(c))).toEqual([1, 1]);
  });
});
