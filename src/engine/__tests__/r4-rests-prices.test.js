// What a permanent takes off or adds to the price of spells (CR 601.2f): the kinds of spell it names, all of them
// and no others, once for each permanent, however many of the kinds the spell is.
import { describe, it, expect } from 'vitest';
import { act, card, names, table } from './r4-rests-table.fixture';
import { costAdjustmentFor, hasCostModifier, spellCostClauseOf } from '../statics';

/** The change in generic mana for `spell` of `seat` while `ai` controls `perm`. */
const change = (perm, spell, { bf = [], gy = [], over = {}, seat = 'ai', on = {} } = {}) => {
  const s = table({ ai: { bf: [card(perm, 'ai', on), ...bf], gy }, [seat]: { ...(seat === 'ai' ? { bf: [card(perm, 'ai', on), ...bf], gy } : {}), hand: [spell] } }, over);
  return costAdjustmentFor(s[`${seat}Hand`][0], s, seat) + 0;
};
const rows = (perm, want, options) => expect(Object.fromEntries(Object.keys(want).map(spell => [spell, change(perm, spell, options)]))).toEqual(want);

describe('the kinds of spell a permanent makes cheaper', () => {
  it('a creature type: Goblin Warchief, Dragonspeaker Shaman', () => {
    rows('Goblin Warchief', { 'Goblin Chieftain': -1, 'Hill Giant': 0, Divination: 0 });
    rows('Dragonspeaker Shaman', { 'Shivan Dragon': -2, 'Hill Giant': 0 });
  });
  it('a changeling is every creature type (CR 702.73a)', () => rows('Goblin Warchief', { 'Mothdust Changeling': -1 }));
  it('Aura, Equipment and Vehicle spells: Danitha, Bureau Headmaster, Cid', () => {
    rows('Danitha Capashen, Paragon', { 'Loxodon Warhammer': -1, Pacifism: -1, 'Sol Ring': 0, 'Glorious Anthem': 0 });
    rows('Bureau Headmaster', { 'Loxodon Warhammer': -1, Pacifism: 0, 'Sol Ring': 0 });
    rows('Cid, Freeflier Pilot', { 'Loxodon Warhammer': -1, "Smuggler's Copter": -1, 'Sol Ring': 0 });
  });
  it('one of two colors, once for a spell that is both: Nightscape Familiar', () =>
    rows('Nightscape Familiar', { Divination: -1, 'Shivan Dragon': -1, 'Goblin Electromancer': -1, Gravedigger: 0, 'Sol Ring': 0 }));
  it('all the words together: Bontu\'s Monument, Eye of Ugin', () => {
    rows("Bontu's Monument", { Gravedigger: -1, 'Hill Giant': 0, 'Night\'s Whisper': 0 });
    rows('Eye of Ugin', { 'Eldrazi Skyspawner': -2, 'Sol Ring': 0 }); // colorless by devoid (CR 702.114a)
  });
  it('"instant and sorcery" is read once: Goblin Electromancer', () => rows('Goblin Electromancer', { Divination: -1, Opt: -1, 'Hill Giant': 0 }));
  it('colorless, historic, multicolored', () => {
    rows('Herald of Kozilek', { 'Sol Ring': -1, 'Eldrazi Skyspawner': -1, Divination: 0 });
    rows("Jhoira's Familiar", { 'Sol Ring': -1, 'Goblin Warchief': 0, 'Danitha Capashen, Paragon': -1, 'Elspeth Conquers Death': -1 });
    rows("Urza's Filter", { 'Goblin Electromancer': -2, Divination: 0, 'Sol Ring': 0 });
  });
  it('and "cost more": High Seas for every player, Thalia for noncreature spells', () => {
    rows('High Seas', { 'Shivan Dragon': 1, Gravedigger: 0, Divination: 0 });
    rows('High Seas', { 'Shivan Dragon': 1, Gravedigger: 0 }, { seat: 'ai2' });
    rows('Thalia, Guardian of Thraben', { Divination: 1, 'Hill Giant': 0 }, { seat: 'ai2' });
  });
  it("another player's spells are not made cheaper", () => rows('Goblin Warchief', { 'Goblin Chieftain': 0 }, { seat: 'ai2' }));
});

describe('a discount for each of something, or only at a time', () => {
  it('Animar: nothing without a counter, one for each', () => {
    rows('Animar, Soul of Elements', { 'Hill Giant': 0 });
    rows('Animar, Soul of Elements', { 'Hill Giant': -3, Divination: 0 }, { on: { counters: { '+1/+1': 3 } } });
  });
  it('Herald of War: for Angels and Humans', () => rows('Herald of War', { 'Serra Angel': -2, 'Danitha Capashen, Paragon': -2, 'Hill Giant': 0 }, { on: { counters: { '+1/+1': 2 } } }));
  it('Mizzix: experience counters', () => {
    rows('Mizzix of the Izmagnus', { Divination: 0 });
    rows('Mizzix of the Izmagnus', { Divination: -2, Opt: -2, 'Hill Giant': 0 }, { over: { playerCounters: { ai: { experience: 2 } } } });
  });
  it('Rakdos: life the opponents have lost this turn', () =>
    rows('Rakdos, Lord of Riots', { 'Hill Giant': -5, Divination: 0 }, { over: { lifeLostThisTurn: { ai: 4, player: 2, ai2: 3 } } }));
  it('Temur Battlecrier: on your turn, for each creature with power 4 or greater', () => {
    rows('Temur Battlecrier', { Divination: -3 }, { bf: ['Shivan Dragon', 'Serra Angel', 'Hill Giant'] }); // itself, 4/3, and two more
    rows('Temur Battlecrier', { Divination: 0 }, { bf: ['Shivan Dragon'], over: { activePlayer: 'ai2' } });
  });
  it('Geyser Drake: only in the turns of others', () => {
    rows('Geyser Drake', { Opt: 0 });
    rows('Geyser Drake', { Opt: -1 }, { over: { activePlayer: 'ai2' } });
  });
  it('Centaur Omenreader: only while it is tapped', () => {
    rows('Centaur Omenreader', { 'Hill Giant': 0 });
    rows('Centaur Omenreader', { 'Hill Giant': -2, Divination: 0 }, { on: { tapped: true } });
  });
  it('Gran-Gran: with three Lesson cards in the graveyard', () => {
    rows('Gran-Gran', { Divination: 0 }, { gy: ['Environmental Sciences', 'Environmental Sciences', 'Opt'] });
    rows('Gran-Gran', { Divination: -1, 'Hill Giant': 0 }, { gy: ['Environmental Sciences', 'Environmental Sciences', 'Environmental Sciences'] });
  });
});

describe('The Ur-Dragon: eminence works from the command zone', () => {
  const zone = commander => ({ aiCommandZone: { commander, inZone: true, taxCount: 0 } });
  it('for the other Dragon spells, not for itself', () => {
    const ur = card('The Ur-Dragon', 'ai');
    const s = table({ ai: { hand: ['Shivan Dragon', 'Hill Giant'] }, ai2: { hand: ['Shivan Dragon'] } }, zone(ur));
    expect(s.aiHand.map(c => costAdjustmentFor(c, s, 'ai') + 0)).toEqual([-1, 0]);
    expect(costAdjustmentFor(ur, s, 'ai') + 0).toBe(0);
    expect(costAdjustmentFor(s.ai2Hand[0], s, 'ai2') + 0).toBe(0);
  });
  it('on the battlefield, and not both', () => rows('The Ur-Dragon', { 'Shivan Dragon': -1 }));
  it('a commander without such a line does nothing from there', () => {
    const s = table({ ai: { hand: ['Goblin Chieftain'] } }, zone(card('Goblin Warchief', 'ai')));
    expect(costAdjustmentFor(s.aiHand[0], s, 'ai') + 0).toBe(0);
  });
});

describe('at the table', () => {
  const pool = s => ({ ...s, aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } });
  it('Bureau Headmaster: an Equipment for one less, and equipping for one less', () => {
    const s = pool(table({ ai: { bf: ['Bureau Headmaster'], hand: ['Loxodon Warhammer'] } }));
    const cast = { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId };
    expect(names(act(s, cast), 'ai', 'Hand')).toEqual([]);
    const without = pool(table({ ai: { bf: ['Hill Giant'], hand: ['Loxodon Warhammer'] } }));
    expect(names(act(without, { ...cast, cardId: without.aiHand[0].instanceId }), 'ai', 'Hand')).toEqual(['Loxodon Warhammer']);
  });
});

describe('a line is read whole or not at all', () => {
  it('a quotation in a longer sentence is not the permanent\'s own discount', () => {
    const tamiyo = card('Tamiyo, Compleated Sage', 'ai');
    expect(hasCostModifier(tamiyo)).toBe(false);
    rows('Tamiyo, Compleated Sage', { Divination: 0 });
  });
  it.each(['Doctorish spells you cast cost {1} less to cast.', 'Goblin spells you cast cost {1} less to cast for each moon.',
    'Goblin spells you cast cost {1} less to cast as long as it rains.', 'II — Artifact spells you cast cost {1} less to cast.'])('%s', line => {
    expect(spellCostClauseOf(line)).toBe(null);
    expect(hasCostModifier({ rulesText: line })).toBe(false);
  });
});
