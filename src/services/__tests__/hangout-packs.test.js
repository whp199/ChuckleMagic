// 0.96.0 — Brew Night's packs (services/packCollation.js).
//
// A pack in this room is a simulated random pool, so what is in one is a
// choice the app made, and a choice is only worth having if it is kept on
// every deal. These pin it on the real black-green pool: the same seed opens
// the same pack; ten thousand seeded packs keep their slot counts and never
// hold a card twice; a card opened once does not come back; a basic land is
// never dealt; and a list that runs dry borrows a card under the label of the
// list that really lent it — down to a pool with nothing in it, which is an
// empty pack and never an error.
//
// The room's own lists come from the catalogue's searches. Here the pool's
// cards are sorted by what they are printed to do, so every list still holds
// real cards that do its job and the tests can ask where a card came from.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  seedFrom, mulberry32, BREW_SLOTS, SET_PACK,
  planBrewPack, planGuestPack, planLegendsPack, openSetPack, shelfPack
} from '../packCollation';
import { catalogueCard, catalogueFromLegacy, isBasicLand, isLand } from '../cardCatalogue';
import { fixtureCard, fixtureCards, fixtureWithin } from './hangout-fixture';

// Frozen all the way down: a plan that wrote to a list or to a card it was
// handed would throw here rather than pass by luck.
const frozen = (cards) => Object.freeze(cards.map(card => Object.freeze(card)));

const POOL = fixtureWithin(['B', 'G']);
const words = (card) => `${card.rulesText}\n${card.backRulesText}`;
const SPELLS = POOL.filter(card => !isLand(card));
const saying = (pattern) => frozen(SPELLS.filter(card => pattern.test(words(card))));
const isLegend = (card) => /\bLegendary\b/.test(card.typeLine) && /\bCreature\b/.test(card.typeLine);

/** The eight lists a Brew pack is dealt from, each most played first. */
const LISTS = Object.freeze({
  theme: saying(/graveyard/i),
  ramp: saying(/add \{|search your library for [^.]*\b(land|forest|swamp)\b/i),
  draw: saying(/draws? (a|two|three|x|that many) cards?/i),
  removal: saying(/(destroy|exile) target/i),
  wipe: saying(/(destroy|exile) all|each (creature|player)[^.]*sacrifice|all creatures get -/i),
  // The pool's four in-identity basics are in this list ON PURPOSE.
  land: frozen(POOL.filter(isLand)),
  win: saying(/each opponent loses|wins? the game|loses the game|trample/i),
  signpost: frozen(POOL.filter(isLegend))
});
const LIST_NAMES = Object.keys(LISTS);
const IN_LIST = Object.fromEntries(LIST_NAMES.map(name => [name, new Set(LISTS[name].map(card => card.id))]));

const PAST = 5000;
const isDeep = (card, past = PAST) => card.edhrecRank === null || card.edhrecRank > past;
const labels = (pack) => pack.slots.map(slot => slot.slot);
const names = (pack) => pack.cards.map(card => card.name);
const oracles = (pack) => pack.cards.map(card => card.oracleId);
const brew = (seed, lists = LISTS, more = {}) => planBrewPack({ lists, rng: mulberry32(seed), ...more });

/** Everything distinct and dealable in a set of lists: what "the whole pool" comes to. */
const dealable = (lists) => new Set(Object.values(lists).flat().filter(card => !isBasicLand(card)).map(card => card.oracleId));

describe('packs — the random source', () => {
  it('gives the same uint32 for the same parts, on every run', () => {
    const seed = seedFrom('brew night', 7, 'pack', 3);
    expect(seed).toBe(4012116156);
    expect(seedFrom('brew night', 7, 'pack', 3)).toBe(seed);
    for (const value of [seedFrom(), seedFrom(''), seedFrom('a'), seedFrom(-1.5, null, undefined, 'é')]) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(2 ** 32);
    }
  });

  it('tells the parts apart, their order, and where one part ends', () => {
    expect(seedFrom('ab', 'c')).not.toBe(seedFrom('a', 'bc'));
    expect(seedFrom('a', 'b')).not.toBe(seedFrom('b', 'a'));
    expect(seedFrom('a')).not.toBe(seedFrom('a', ''));
    expect(seedFrom('room', 'pack', 3)).not.toBe(seedFrom('room', 'pack', 4));
    // A number is its decimal text: a seed read back from a save as a string deals the same packs.
    expect(seedFrom(7, 12)).toBe(seedFrom('7', '12'));
  });

  it('replays the same sequence for a seed and stays inside [0, 1)', () => {
    const rng = mulberry32(1);
    expect([rng(), rng(), rng()]).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);

    const again = mulberry32(1);
    expect(again()).toBe(0.6270739405881613);

    const long = mulberry32(seedFrom('a long run'));
    let sum = 0;
    for (let i = 0; i < 10000; i += 1) {
      const value = long();
      expect(value >= 0 && value < 1).toBe(true);
      sum += value;
    }
    expect(sum / 10000).toBeGreaterThan(0.49);
    expect(sum / 10000).toBeLessThan(0.51);
  });

  it('opens a different pack for every pack number of a room', () => {
    const packs = Array.from({ length: 50 }, (_, n) => names(planBrewPack({
      lists: LISTS, rng: mulberry32(seedFrom('one room', 'pack', n))
    })).join('|'));
    expect(new Set(packs).size).toBe(50);
  });
});

describe('packs — the Brew pack', () => {
  it('has fifteen slots, with the deep cut and then the signpost turned over last', () => {
    const count = (slot) => BREW_SLOTS.filter(name => name === slot).length;
    expect(BREW_SLOTS).toHaveLength(15);
    expect({
      theme: count('theme'), ramp: count('ramp'), draw: count('draw'), removal: count('removal'),
      wipe: count('wipe'), land: count('land'), win: count('win'), deepcut: count('deepcut'), signpost: count('signpost')
    }).toEqual({ theme: 4, ramp: 2, draw: 2, removal: 2, wipe: 1, land: 1, win: 1, deepcut: 1, signpost: 1 });
    expect(BREW_SLOTS.slice(-2)).toEqual(['deepcut', 'signpost']);
    expect(Object.isFrozen(BREW_SLOTS)).toBe(true);
  });

  it('deals the same pack for the same seed, and another for the next', () => {
    expect(brew(41)).toEqual(brew(41));
    expect(names(brew(41))).not.toEqual(names(brew(42)));
  });

  it('deals every card from the list its label names, and hands the cards back in step', () => {
    const pack = brew(1);
    expect(labels(pack)).toEqual([...BREW_SLOTS]);
    expect(pack.short).toEqual([]);
    expect(pack.slots.map(slot => slot.cardId)).toEqual(pack.cards.map(card => card.id));

    // Seed 1, by name: the pin that says a change to the plan changed the packs.
    expect(names(pack)).toEqual([
      'Animate Dead', 'Six', 'Agent of the Iron Throne', 'Entreat the Dead',
      'The Great Henge', 'Talisman of Resilience', "Commander's Sphere", 'Ozolith, the Shattered Spire',
      'Beast Within', 'Carnivorous Canopy', 'Blasphemous Edict', 'Boseiju, Who Endures', 'Jetpack Death Seltzer',
      'Stalactite Stalker', 'Nakia, Wakandan Operative'
    ]);
    pack.slots.forEach(({ cardId, slot }) => {
      if (slot !== 'deepcut') expect(IN_LIST[slot].has(cardId), `${slot}: ${cardId}`).toBe(true);
    });
    expect(pack.cards[13].edhrecRank).toBeGreaterThan(PAST);
  });

  it('keeps its slot counts and never deals a card twice — ten thousand packs', () => {
    const anywhere = new Set(LIST_NAMES.flatMap(name => [...IN_LIST[name]]));
    const problemWith = (pack) => {
      if (labels(pack).join() !== BREW_SLOTS.join()) return `slots ${labels(pack).join()}`;
      if (pack.short.length > 0) return `short ${pack.short.join()}`;
      if (new Set(oracles(pack)).size !== 15) return 'a card twice';
      if (pack.cards.some(isBasicLand)) return 'a basic land';
      const stray = pack.slots.find(({ cardId, slot }, i) => (slot === 'deepcut'
        ? !(anywhere.has(cardId) && isDeep(pack.cards[i]))
        : !IN_LIST[slot].has(cardId)));
      return stray ? `${stray.slot} holds a card from somewhere else` : null;
    };
    const wrong = [];
    for (let seed = 0; seed < 10000; seed += 1) {
      const problem = problemWith(brew(seed));
      if (problem) wrong.push(`seed ${seed}: ${problem}`);
    }
    expect(wrong).toEqual([]);
  });

  it('takes one theme card from each quarter of its list, most played quarter first', () => {
    // Forty theme cards and no other list: the four theme slots are the only
    // ones dealt by band, so the quarter each came from can be read off.
    const theme = LISTS.theme.slice(0, 40);
    const metInSlot = [new Set(), new Set(), new Set(), new Set()];
    for (let seed = 0; seed < 2000; seed += 1) {
      const pack = brew(seed, { theme });
      pack.cards.slice(0, 4).forEach((card, quarter) => {
        const at = theme.indexOf(card);
        expect(Math.floor(at / 10), `seed ${seed}, slot ${quarter}`).toBe(quarter);
        metInSlot[quarter].add(at);
      });
    }
    // …and within its quarter every card gets its turn: not the top of each.
    expect(metInSlot.map(met => met.size)).toEqual([10, 10, 10, 10]);
  });

  it('never deals a basic land, even from a land list that holds nothing else', () => {
    expect(LISTS.land.filter(isBasicLand).map(card => card.name).sort())
      .toEqual(['Forest', 'Snow-Covered Swamp', 'Swamp', 'Wastes']);

    const basics = LISTS.land.filter(isBasicLand);
    for (let seed = 0; seed < 300; seed += 1) {
      const pack = brew(seed, { ...LISTS, land: basics });
      expect(pack.cards.some(isBasicLand)).toBe(false);
      expect(pack.short).toEqual(['land']);
      expect(pack.slots).toHaveLength(15);
      // The land slot's card came off the theme list, and says so.
      expect(pack.slots[11].slot).toBe('theme');
      expect(IN_LIST.theme.has(pack.slots[11].cardId)).toBe(true);
    }
  });

  it('gives a card two lists share to the list with less to spare', () => {
    // Damnation is the ONLY wipe, and it is also on the theme list — in its
    // most played quarter, where a theme slot would take it one pack in
    // twelve and leave the wipe slot to borrow.
    const damnation = fixtureCard('Damnation');
    const shared = LISTS.wipe.find(card => card.id === damnation.id);
    const lists = { ...LISTS, theme: [shared, ...LISTS.theme], wipe: [shared] };
    for (let seed = 0; seed < 600; seed += 1) {
      const pack = brew(seed, lists);
      expect(pack.short, `seed ${seed}`).toEqual([]);
      expect(pack.cards[10].name).toBe('Damnation');
      expect(pack.slots[10].slot).toBe('wipe');
      expect(names(pack).filter(name => name === 'Damnation')).toHaveLength(1);
    }
  });

  it('does not deal a card again once it has been opened, down to the last card of the pool', () => {
    const whole = dealable(LISTS);
    const taken = new Set();
    const sizes = [];
    for (let n = 0; n < 60; n += 1) {
      const before = taken.size;
      const pack = planBrewPack({ lists: LISTS, taken, rng: mulberry32(seedFrom('a long night', n)) });
      // The caller's record of what is opened is the caller's to keep.
      expect(taken.size).toBe(before);
      expect(pack.cards.some(card => taken.has(card.oracleId))).toBe(false);
      expect(new Set(oracles(pack)).size).toBe(pack.cards.length);
      oracles(pack).forEach(key => taken.add(key));
      sizes.push(pack.cards.length);
      if (pack.cards.length === 0) break;
    }
    // Every card in every list is dealt exactly once…
    expect(taken).toEqual(whole);
    // …in full packs for as long as the pool can fill one, then one short pack, then none.
    const full = Math.floor(whole.size / 15);
    expect(sizes.slice(0, full)).toEqual(Array(full).fill(15));
    expect(sizes.slice(full)).toEqual(whole.size % 15 ? [whole.size % 15, 0] : [0]);
  });

  it('takes what is already opened as a Set or as a list', () => {
    const opened = oracles(brew(9));
    const fromSet = planBrewPack({ lists: LISTS, taken: new Set(opened), rng: mulberry32(10) });
    const fromList = planBrewPack({ lists: LISTS, taken: opened, rng: mulberry32(10) });
    expect(fromList).toEqual(fromSet);
    expect(oracles(fromSet).some(key => opened.includes(key))).toBe(false);
  });

  it('fills a slot whose list is empty from the theme, and says which slot ran short', () => {
    for (const lists of [{ ...LISTS, wipe: [] }, { ...LISTS, wipe: undefined }, { ...LISTS, wipe: 'not a list' }]) {
      const pack = brew(3, lists);
      expect(pack.slots).toHaveLength(15);
      expect(pack.short).toEqual(['wipe']);
      // Labelled as the theme card it is, not as the wipe it was dealt in place of.
      expect(pack.slots[10].slot).toBe('theme');
      expect(IN_LIST.theme.has(pack.slots[10].cardId)).toBe(true);
      expect(labels(pack).filter(slot => slot === 'theme')).toHaveLength(5);
      expect(labels(pack)).not.toContain('wipe');
    }
  });

  it('with no theme list either, the other roles lend in turn', () => {
    const lists = { ...LISTS, theme: [] };
    for (let seed = 0; seed < 200; seed += 1) {
      const pack = brew(seed, lists);
      expect(pack.short).toEqual(['theme']);
      // Four holes, four lenders: not four cards off the ramp list.
      expect(labels(pack).slice(0, 4)).toEqual(['ramp', 'draw', 'removal', 'wipe']);
      expect(labels(pack).slice(4)).toEqual(BREW_SLOTS.slice(4));
      pack.slots.forEach(({ cardId, slot }) => {
        if (slot !== 'deepcut') expect(IN_LIST[slot].has(cardId)).toBe(true);
      });
      expect(new Set(oracles(pack)).size).toBe(15);
    }
  });

  it('borrows from the lands only when no other list has a card left', () => {
    const legends = LISTS.signpost.slice(0, 3);
    const pack = brew(5, { land: LISTS.land, signpost: legends });
    expect(pack.slots).toHaveLength(15);
    expect(labels(pack).slice(0, 14)).toEqual(Array(14).fill('land'));
    expect(pack.cards.slice(0, 14).every(card => isLand(card) && !isBasicLand(card))).toBe(true);
    // The signpost is still the last card turned.
    expect(pack.slots[14].slot).toBe('signpost');
    expect(legends).toContain(pack.cards[14]);
    expect(pack.short).toEqual(['theme', 'ramp', 'draw', 'removal', 'wipe', 'win', 'deepcut']);

    // With one ramp card on the table, that card is lent before any land.
    const withRamp = brew(5, { land: LISTS.land, signpost: legends, ramp: LISTS.ramp.slice(0, 1) });
    expect(labels(withRamp).filter(slot => slot === 'ramp')).toHaveLength(1);
    expect(withRamp.cards[4]).toBe(LISTS.ramp[0]);
  });

  it('never calls a card a deep cut that is not one', () => {
    const played = Object.fromEntries(LIST_NAMES.map(name => [name, LISTS[name].filter(card => !isDeep(card))]));
    for (let seed = 0; seed < 200; seed += 1) {
      const pack = brew(seed, played);
      expect(pack.slots).toHaveLength(15);
      expect(pack.short).toEqual(['deepcut']);
      expect(labels(pack)).not.toContain('deepcut');
      expect(pack.slots[13].slot).toBe('theme');
      expect(IN_LIST.theme.has(pack.slots[13].cardId)).toBe(true);
    }
  });

  it('counts an unranked card as a deep cut, and prefers a spell to a land', () => {
    const met = { unranked: 0, ranked: 0 };
    for (let seed = 0; seed < 2000; seed += 1) {
      const deep = brew(seed).cards[13];
      expect(isDeep(deep)).toBe(true);
      expect(isLand(deep)).toBe(false);
      met[deep.edhrecRank === null ? 'unranked' : 'ranked'] += 1;
    }
    expect(met.unranked).toBeGreaterThan(0);
    expect(met.ranked).toBeGreaterThan(0);

    // No land in this pool is ranked past 5,000, so the line is moved to 100
    // to put some there: a score of lands are now deep cuts by the numbers,
    // and with a spell on offer not one of them is dealt as the deep cut.
    const deepLands = LISTS.land.filter(card => !isBasicLand(card) && isDeep(card, 100));
    expect(deepLands.length).toBeGreaterThanOrEqual(20);
    for (let seed = 0; seed < 1000; seed += 1) {
      const deep = brew(seed, LISTS, { deepRank: 100 }).cards[13];
      expect(isDeep(deep, 100) && !isLand(deep), `seed ${seed}: ${deep.name}`).toBe(true);
    }
  });

  it('draws the line for a deep cut where the caller says', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      expect(isDeep(brew(seed, LISTS, { deepRank: 20000 }).cards[13], 20000)).toBe(true);
    }
    // No land in this pool is past 5,000; put the line at 100 and a land-only
    // table has deep cuts after all — a land, because there is no spell.
    const landsOnly = brew(2, { land: LISTS.land }, { deepRank: 100 });
    expect(landsOnly.slots[13].slot).toBe('deepcut');
    expect(isLand(landsOnly.cards[13])).toBe(true);
    expect(landsOnly.cards[13].edhrecRank).toBeGreaterThan(100);
    expect(brew(2, { land: LISTS.land }).short).toContain('deepcut');
  });

  it('with fewer than fifteen cards it deals a smaller pack, the signpost still last', () => {
    const lists = { theme: LISTS.theme.slice(0, 3), ramp: LISTS.ramp.slice(0, 1), signpost: LISTS.signpost.slice(0, 1) };
    for (let seed = 0; seed < 50; seed += 1) {
      const pack = brew(seed, lists);
      expect(pack.slots).toHaveLength(5);
      expect(labels(pack)).toEqual(['theme', 'theme', 'theme', 'ramp', 'signpost']);
      expect(pack.short).toEqual(['theme', 'ramp', 'draw', 'removal', 'wipe', 'land', 'win', 'deepcut']);
    }
  });

  it('with nothing to deal it hands back an empty pack, never an error', () => {
    const empty = { slots: [], short: [...new Set(BREW_SLOTS)], cards: [] };
    expect(brew(1, {})).toEqual(empty);
    expect(brew(1, null)).toEqual(empty);
    expect(planBrewPack()).toEqual(empty);
    expect(planBrewPack({ lists: LISTS, taken: dealable(LISTS), rng: mulberry32(1) })).toEqual(empty);
  });

  it('deals a card its list repeats once, and a record with no id not at all', () => {
    const [first, second] = LISTS.theme;
    const pack = brew(8, { theme: [first, first, { ...second, id: '' }, null, undefined, first] });
    expect(pack.cards).toEqual([first]);
    expect(pack.slots).toEqual([{ cardId: first.id, slot: 'theme' }]);
  });

  it('still deals when the random source is forgotten or broken', () => {
    // No source: the same pack every time — wrong in a way nobody can miss.
    expect(planBrewPack({ lists: LISTS })).toEqual(brew(0));
    expect(planBrewPack({ lists: LISTS, rng: 'seven' })).toEqual(brew(0));
    // A source that leaves [0, 1) cannot index past a list.
    for (const rng of [() => 1, () => 7.5, () => -0.2, () => NaN, () => undefined, () => 0.999999999]) {
      const pack = planBrewPack({ lists: LISTS, rng });
      expect(labels(pack)).toEqual([...BREW_SLOTS]);
      expect(pack.cards.every(Boolean)).toBe(true);
      expect(new Set(oracles(pack)).size).toBe(15);
    }
  });
});

describe("packs — a guest's pack", () => {
  // What Liliana would bring: the cards that ask for a sacrifice.
  const LOVES = saying(/sacrifice/i);
  const loved = new Set(LOVES.map(card => card.id));
  const guest = (seed, more = {}) => planGuestPack({ lists: LISTS, loves: LOVES, rng: mulberry32(seed), ...more });

  it("takes its four theme cards and its deep cut from the guest's own list", () => {
    expect(LOVES.length).toBeGreaterThan(20);
    for (let seed = 0; seed < 1000; seed += 1) {
      const pack = guest(seed);
      expect(labels(pack)).toEqual([...BREW_SLOTS]);
      expect(pack.short).toEqual([]);
      expect(pack.cards.slice(0, 4).every(card => loved.has(card.id)), `seed ${seed}`).toBe(true);
      expect(loved.has(pack.cards[13].id) && isDeep(pack.cards[13]), `seed ${seed}`).toBe(true);
      // The rest is the room's: every other slot from the list it names.
      pack.slots.slice(4, 13).concat(pack.slots[14]).forEach(({ cardId, slot }) => expect(IN_LIST[slot].has(cardId)).toBe(true));
      expect(new Set(oracles(pack)).size).toBe(15);
    }
  });

  it('is the same pack for the same seed, and not the Brew pack that seed deals', () => {
    expect(guest(12)).toEqual(guest(12));
    expect(names(guest(12)).slice(0, 4)).not.toEqual(names(brew(12)).slice(0, 4));
  });

  it("borrows from the room's theme when the guest's list runs out, and still finds a real deep cut", () => {
    const few = LOVES.slice(0, 2);
    expect(few.some(card => isDeep(card))).toBe(false);
    for (let seed = 0; seed < 200; seed += 1) {
      const pack = guest(seed, { loves: few });
      expect(pack.slots).toHaveLength(15);
      expect(pack.short).toEqual(['theme', 'deepcut']);
      expect(pack.cards.slice(0, 2)).toEqual(few);
      expect(labels(pack).slice(0, 4)).toEqual(['theme', 'theme', 'theme', 'theme']);
      expect(pack.cards.slice(2, 4).every(card => IN_LIST.theme.has(card.id))).toBe(true);
      // Not the guest's, but past the line all the same: the label stays true.
      expect(pack.slots[13].slot).toBe('deepcut');
      expect(isDeep(pack.cards[13])).toBe(true);
    }
  });

  it('a guest with no list at all still brings a full pack', () => {
    for (const loves of [undefined, null, []]) {
      const pack = guest(4, { loves });
      expect(labels(pack)).toEqual([...BREW_SLOTS]);
      expect(pack.short).toEqual(['theme', 'deepcut']);
      expect(pack.cards.slice(0, 4).every(card => IN_LIST.theme.has(card.id))).toBe(true);
    }
    expect(planGuestPack()).toEqual({ slots: [], short: [...new Set(BREW_SLOTS)], cards: [] });
  });

  it('never deals a card the room has already opened', () => {
    const taken = new Set(LOVES.slice(0, 30).map(card => card.oracleId));
    for (let seed = 0; seed < 200; seed += 1) {
      expect(guest(seed, { taken }).cards.some(card => taken.has(card.oracleId))).toBe(false);
    }
  });
});

describe('packs — the legends pack', () => {
  const LEGENDS = LISTS.signpost;
  const legends = (seed, more = {}) => planLegendsPack({ candidates: LEGENDS, rng: mulberry32(seed), ...more });
  // Five bands over the list, cut where the plan cuts them.
  const bandOf = (card) => {
    const at = LEGENDS.indexOf(card);
    return [0, 1, 2, 3, 4].find(band => at < Math.floor(((band + 1) * LEGENDS.length) / 5));
  };

  it('deals five legends, each once, every slot a legend', () => {
    expect(LEGENDS.length).toBeGreaterThan(20);
    const pack = legends(5);
    expect(labels(pack)).toEqual(['legend', 'legend', 'legend', 'legend', 'legend']);
    expect(pack.short).toEqual([]);
    expect(new Set(oracles(pack)).size).toBe(5);
    expect(pack.cards.every(card => LEGENDS.includes(card))).toBe(true);
    expect(pack.slots.map(slot => slot.cardId)).toEqual(pack.cards.map(card => card.id));
    expect(legends(5)).toEqual(pack);
    expect(names(legends(6))).not.toEqual(names(pack));
  });

  it('takes one from each fifth of the list, so the whole list gets met — not its top five', () => {
    const met = new Set();
    for (let seed = 0; seed < 2000; seed += 1) {
      const pack = legends(seed);
      expect(pack.cards.map(bandOf).sort(), `seed ${seed}`).toEqual([0, 1, 2, 3, 4]);
      pack.cards.forEach(card => met.add(card.id));
    }
    expect(met.size).toBe(LEGENDS.length);
  });

  it('turns them over in no fixed order', () => {
    const firstBands = new Set();
    for (let seed = 0; seed < 200; seed += 1) firstBands.add(bandOf(legends(seed).cards[0]));
    expect([...firstBands].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('does not offer a legend twice across packs, and ends on a short pack', () => {
    const taken = new Set();
    const sizes = [];
    const shorts = [];
    for (let n = 0; n < 8; n += 1) {
      const pack = legends(n, { taken });
      expect(pack.cards.some(card => taken.has(card.oracleId))).toBe(false);
      oracles(pack).forEach(key => taken.add(key));
      sizes.push(pack.cards.length);
      shorts.push(pack.short.join());
    }
    expect(LEGENDS).toHaveLength(27);
    expect(sizes).toEqual([5, 5, 5, 5, 5, 2, 0, 0]);
    expect(shorts).toEqual(['', '', '', '', '', 'legend', 'legend', 'legend']);
  });

  it('deals as many as it is asked for', () => {
    expect(legends(1, { n: 3 }).slots).toHaveLength(3);
    expect(legends(1, { n: 8 }).slots).toHaveLength(8);
    expect(legends(1, { n: 2.9 }).slots).toHaveLength(2);
    expect(legends(1, { n: 0 })).toEqual({ slots: [], short: [], cards: [] });
    expect(legends(1, { n: -4 })).toEqual({ slots: [], short: [], cards: [] });
    expect(legends(1, { n: 'five' }).slots).toHaveLength(5);
    expect(planLegendsPack()).toEqual({ slots: [], short: ['legend'], cards: [] });
  });
});

describe('packs — the set pack', () => {
  // The collation reads a rarity and a type line and nothing else, so the
  // whole Brew Night pool stands in for one set's booster pool: 421 real
  // cards of four rarities, seven of them basic lands.
  const SET = frozen(fixtureCards());
  // Two real cards of the rarities that pool lacks: Darkness from a
  // timeshifted sheet ('special') and Timetwister from Vintage Masters ('bonus').
  const ODD = frozen(JSON.parse(readFileSync(new URL('./fixtures/hangout-packs.json', import.meta.url), 'utf8')).cards.map(catalogueCard));
  const open = (seed, pool = SET) => openSetPack({ pool, rng: mulberry32(seed) });
  // The same card in another printing: one oracle id, a second printing's id and collector number.
  const reprintOf = (card) => Object.freeze({ ...card, id: `${card.id}-second`, collectorNumber: `${card.collectorNumber}b` });
  const ofRarity = (rarity, pool = SET) => pool.filter(card => card.rarity === rarity && !isBasicLand(card));

  const TEN_THOUSAND = Array.from({ length: 10000 }, (_, seed) => open(seed));

  it('states its house odds', () => {
    expect(SET_PACK).toEqual({
      commons: 7, uncommons: 3, wildcards: 2,
      wildcardWeights: { common: 0.58, uncommon: 0.30, rare: 0.10, mythic: 0.02 },
      mythicOneIn: 8
    });
    expect(Object.values(SET_PACK.wildcardWeights).reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 10);
    expect(Object.isFrozen(SET_PACK) && Object.isFrozen(SET_PACK.wildcardWeights)).toBe(true);
  });

  it('deals fourteen cards: seven commons, three uncommons, two wildcards, the land slot, and the rare last', () => {
    const pack = open(5);
    expect(pack.slots).toHaveLength(14);
    expect(pack.short).toEqual([]);
    expect(labels(pack).slice(0, 12)).toEqual([
      'common', 'common', 'common', 'common', 'common', 'common', 'common',
      'uncommon', 'uncommon', 'uncommon', 'wildcard', 'wildcard'
    ]);
    expect(pack.slots.map(slot => slot.cardId)).toEqual(pack.cards.map(card => card.id));
    // Seed 5, by name.
    expect(names(pack)).toEqual([
      'Read the Bones', 'Harrow', 'Terramorphic Expanse', 'Corrupted Conviction', 'Saddleback Lagac', 'Reap and Sow', 'Nightshade Peddler',
      'Noxious Hatchling', "Ashnod's Harvester", 'Myriad Landscape', 'Happy Dead Squirrel', "Tamiyo's Safekeeping",
      'Elektra, Daughter of the Hand', 'Scute Swarm'
    ]);
    expect(labels(pack).slice(12)).toEqual(['legend', 'rare']);
    expect(open(5)).toEqual(pack);
    expect(names(open(6))).not.toEqual(names(pack));
  });

  it('keeps those counts, labels every card as what it is, and never deals a card twice — ten thousand packs', () => {
    const problemWith = (pack) => {
      const at = (i) => `${pack.slots[i].slot}/${pack.cards[i].rarity}`;
      if (pack.slots.length !== 14 || pack.short.length > 0) return `${pack.slots.length} cards, short ${pack.short.join()}`;
      if (new Set(oracles(pack)).size !== 14 || new Set(pack.cards.map(card => card.id)).size !== 14) return 'a card twice';
      if (pack.cards.some(isBasicLand)) return 'a basic land';
      for (let i = 0; i < 7; i += 1) if (at(i) !== 'common/common') return `slot ${i} is ${at(i)}`;
      for (let i = 7; i < 10; i += 1) if (at(i) !== 'uncommon/uncommon') return `slot ${i} is ${at(i)}`;
      for (let i = 10; i < 12; i += 1) if (pack.slots[i].slot !== 'wildcard') return `slot ${i} is ${at(i)}`;
      const feature = pack.cards[12];
      if (pack.slots[12].slot === 'legend' ? !isLegend(feature) : !(pack.slots[12].slot === 'land' && isLand(feature) && !isLegend(feature))) return `the land slot is ${at(12)}`;
      if (at(13) !== 'rare/rare' && at(13) !== 'mythic/mythic') return `the last card is ${at(13)}`;
      return null;
    };
    const wrong = [];
    TEN_THOUSAND.forEach((pack, seed) => {
      const problem = problemWith(pack);
      if (problem) wrong.push(`seed ${seed}: ${problem}`);
    });
    expect(wrong).toEqual([]);
  });

  it('turns over a mythic last about one pack in eight', () => {
    const mythics = TEN_THOUSAND.filter(pack => pack.slots[13].slot === 'mythic').length;
    // One in eight of ten thousand is 1,250; these seeds give 1,238.
    expect(mythics).toBeGreaterThan(1150);
    expect(mythics).toBeLessThan(1350);
  });

  it('spreads the wildcards at the house weights', () => {
    const seen = { common: 0, uncommon: 0, rare: 0, mythic: 0 };
    TEN_THOUSAND.forEach(pack => [10, 11].forEach((i) => { seen[pack.cards[i].rarity] += 1; }));
    const share = (rarity) => seen[rarity] / 20000;
    expect(share('common')).toBeGreaterThan(0.56);
    expect(share('common')).toBeLessThan(0.60);
    expect(share('uncommon')).toBeGreaterThan(0.28);
    expect(share('uncommon')).toBeLessThan(0.32);
    expect(share('rare')).toBeGreaterThan(0.085);
    expect(share('rare')).toBeLessThan(0.115);
    expect(share('mythic')).toBeGreaterThan(0.012);
    expect(share('mythic')).toBeLessThan(0.028);
  });

  it('puts a legendary creature or a nonbasic land in the land slot, and both turn up', () => {
    const seen = { legend: 0, land: 0 };
    TEN_THOUSAND.forEach((pack) => { seen[pack.slots[12].slot] += 1; });
    expect(seen.legend + seen.land).toBe(10000);
    expect(seen.legend).toBeGreaterThan(1000);
    expect(seen.land).toBeGreaterThan(1000);
  });

  it('opens the packs of a set with replacement: two of them can share a card', () => {
    const counts = new Map();
    TEN_THOUSAND.slice(0, 200).forEach(pack => pack.cards.forEach(card => counts.set(card.id, (counts.get(card.id) || 0) + 1)));
    expect(Math.max(...counts.values())).toBeGreaterThan(1);
  });

  it('never deals a mythic last from a set that has none', () => {
    const noMythics = SET.filter(card => card.rarity !== 'mythic');
    for (let seed = 0; seed < 2000; seed += 1) {
      const pack = open(seed, noMythics);
      expect(pack.slots[13].slot).toBe('rare');
      expect(pack.cards.some(card => card.rarity === 'mythic')).toBe(false);
      expect(pack.short).toEqual([]);
    }
  });

  it('deals a mythic last, without calling the pack short, from a set whose only showpieces are mythics', () => {
    const noRares = SET.filter(card => card.rarity !== 'rare');
    for (let seed = 0; seed < 300; seed += 1) {
      const pack = open(seed, noRares);
      expect(pack.slots[13].slot).toBe('mythic');
      expect(pack.cards[13].rarity).toBe('mythic');
      expect(pack.short).toEqual([]);
    }
  });

  it('puts a common in the land slot of a set with no legends and no nonbasic lands', () => {
    const plain = SET.filter(card => !isLegend(card) && !isLand(card));
    for (let seed = 0; seed < 300; seed += 1) {
      const pack = open(seed, plain);
      expect(pack.slots).toHaveLength(14);
      // Eight commons is this set's plan, not a shortfall.
      expect(pack.short).toEqual([]);
      expect(pack.slots[12].slot).toBe('common');
      expect(pack.cards[12].rarity).toBe('common');
      expect(pack.cards.filter(card => card.rarity === 'common').length).toBeGreaterThanOrEqual(8);
    }
  });

  it('files the special and bonus rarities with the rares', () => {
    expect(ODD.map(card => `${card.name}: ${card.rarity}`)).toEqual(['Darkness: special', 'Timetwister: bonus']);
    // A set whose only cards past uncommon are those two.
    const pool = [...ofRarity('common'), ...ofRarity('uncommon'), ...ODD];
    const last = new Set();
    for (let seed = 0; seed < 300; seed += 1) {
      const pack = open(seed, pool);
      expect(pack.short).toEqual([]);
      expect(pack.slots[13].slot).toBe('rare');
      last.add(pack.cards[13].name);
    }
    expect([...last].sort()).toEqual(['Darkness', 'Timetwister']);
  });

  it('never deals two printings of one card in a pack', () => {
    // Seven commons, each printed twice, three uncommons and a rare — none of
    // them a legend or a land. Fourteen printings could fill the pack's seven
    // common slots twice over; eleven CARDS is all it may hold.
    const plain = (card) => !isLegend(card) && !isLand(card);
    const commons = ofRarity('common').filter(plain).slice(0, 7);
    const pool = [
      ...commons, ...commons.map(reprintOf),
      ...ofRarity('uncommon').filter(plain).slice(0, 3),
      ...ofRarity('rare').filter(plain).slice(0, 1)
    ];
    const secondPrintings = new Set();
    for (let seed = 0; seed < 300; seed += 1) {
      const pack = open(seed, pool);
      expect(pack.cards).toHaveLength(11);
      expect(new Set(oracles(pack)).size).toBe(11);
      expect(pack.short).toEqual(['common', 'wildcard']);
      expect(pack.slots[10].slot).toBe('rare');
      pack.cards.filter(card => card.id.endsWith('-second')).forEach(card => secondPrintings.add(card.oracleId));
    }
    // Either printing can be the one that is opened.
    expect(secondPrintings.size).toBe(7);

    // The same printing listed twice is one printing.
    const listedTwice = open(1, [...pool, ...pool]);
    expect(new Set(listedTwice.cards.map(card => card.id)).size).toBe(listedTwice.cards.length);
    expect(listedTwice.cards).toHaveLength(11);
  });

  it('borrows from the next rarity when one runs out, and labels what it borrowed', () => {
    const noCommons = SET.filter(card => card.rarity !== 'common');
    const pack = open(3, noCommons);
    expect(pack.slots).toHaveLength(14);
    expect(pack.short).toEqual(['common']);
    expect(labels(pack).slice(0, 10)).toEqual(Array(10).fill('uncommon'));
    expect(pack.cards.slice(0, 10).every(card => card.rarity === 'uncommon')).toBe(true);
    expect(new Set(oracles(pack)).size).toBe(14);

    // No rare and no mythic: the last card is the best the pool has, and says what it is.
    const lowly = open(3, [...ofRarity('common'), ...ofRarity('uncommon')]);
    expect(lowly.slots).toHaveLength(14);
    expect(lowly.short).toEqual(['rare']);
    expect(lowly.slots[13].slot).toBe('uncommon');
    expect(lowly.cards[13].rarity).toBe('uncommon');
  });

  it('deals a smaller pack from a thin pool, and an empty one from nothing', () => {
    const five = ofRarity('common').slice(0, 5);
    const thin = open(2, five);
    expect(thin.cards).toHaveLength(5);
    expect(new Set(thin.cards)).toEqual(new Set(five));

    const empty = { slots: [], short: ['common', 'uncommon', 'wildcard', 'land', 'rare'], cards: [] };
    expect(open(2, [])).toEqual(empty);
    expect(open(2, null)).toEqual(empty);
    expect(openSetPack()).toEqual(empty);
    // A pool of basic lands is a pool of nothing.
    expect(open(2, SET.filter(isBasicLand))).toEqual(empty);
    expect(SET.filter(isBasicLand)).toHaveLength(7);
  });

  it('still deals when the random source is forgotten or broken', () => {
    expect(openSetPack({ pool: SET })).toEqual(open(0));
    for (const rng of [() => 1, () => NaN, () => -1, () => 0.999999999]) {
      const pack = openSetPack({ pool: SET, rng });
      expect(pack.cards).toHaveLength(14);
      expect(pack.cards.every(Boolean)).toBe(true);
      expect(new Set(oracles(pack)).size).toBe(14);
    }
  });
});

describe('packs — the shelf pack', () => {
  // The shelf as the app really holds it: cards read back from the match
  // cache, which kept a rarity but never a price, a rank or a legality.
  const SHELF = frozen(fixtureCards().map(catalogueFromLegacy));
  const shelf = (seed, more = {}) => shelfPack({ cards: SHELF, rng: mulberry32(seed), ...more });
  const RANK = { common: 0, uncommon: 1, rare: 2, mythic: 3 };

  it('deals fifteen cards, each labelled with its own rarity, the rarest turned over last', () => {
    expect(SHELF.every(card => card.edhrecRank === null && card.usd === null)).toBe(true);
    for (let seed = 0; seed < 500; seed += 1) {
      const pack = shelf(seed);
      expect(pack.slots).toHaveLength(15);
      expect(pack.short).toEqual([]);
      expect(labels(pack)).toEqual(pack.cards.map(card => card.rarity));
      expect(pack.slots.map(slot => slot.cardId)).toEqual(pack.cards.map(card => card.id));
      const ranks = pack.cards.map(card => RANK[card.rarity]);
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      expect(new Set(oracles(pack)).size).toBe(15);
      expect(pack.cards.some(isBasicLand)).toBe(false);
    }
    expect(shelf(3)).toEqual(shelf(3));
    expect(names(shelf(3))).not.toEqual(names(shelf(4)));
  });

  it('labels a card whose rarity was never kept as a wildcard, and turns it over early', () => {
    const unknown = SHELF.filter(card => card.rarity === 'uncommon').slice(0, 10).map(card => Object.freeze({ ...card, rarity: '' }));
    const mythics = SHELF.filter(card => card.rarity === 'mythic').slice(0, 5);
    const pack = shelfPack({ cards: [...mythics, ...unknown], rng: mulberry32(2), n: 15 });
    expect(labels(pack)).toEqual([...Array(10).fill('wildcard'), ...Array(5).fill('mythic')]);
    expect(pack.cards.slice(0, 10).every(card => card.rarity === '')).toBe(true);
  });

  it('never deals a basic land or a card already opened, and runs out without a fuss', () => {
    const whole = new Set(SHELF.filter(card => !isBasicLand(card)).map(card => card.oracleId));
    expect(whole.size).toBe(414);
    const taken = new Set();
    const sizes = [];
    for (let n = 0; n < 40; n += 1) {
      const pack = shelf(n, { taken });
      expect(pack.cards.some(card => taken.has(card.oracleId) || isBasicLand(card))).toBe(false);
      expect(pack.short).toEqual(pack.cards.length < 15 ? ['shelf'] : []);
      oracles(pack).forEach(key => taken.add(key));
      sizes.push(pack.cards.length);
      if (pack.cards.length === 0) break;
    }
    expect(taken).toEqual(whole);
    // 414 cards: twenty-seven full packs, one of nine, then nothing.
    expect(sizes).toEqual([...Array(27).fill(15), 9, 0]);
  });

  it('deals as many as it is asked for, and nothing from no shelf', () => {
    expect(shelf(1, { n: 5 }).slots).toHaveLength(5);
    expect(shelf(1, { n: 0 })).toEqual({ slots: [], short: [], cards: [] });
    expect(shelf(1, { n: 'lots' }).slots).toHaveLength(15);
    expect(shelfPack()).toEqual({ slots: [], short: ['shelf'], cards: [] });
    expect(shelfPack({ cards: [], rng: mulberry32(1) })).toEqual({ slots: [], short: ['shelf'], cards: [] });
  });
});
