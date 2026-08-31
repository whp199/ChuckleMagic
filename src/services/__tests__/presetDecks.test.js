// Preset decklist integrity — the two shipped decks must be legal 100-card
// Commander decks (0.6.1).
//
// Both presets expanded to 101 cards from v0.2.0 through v0.6.0 — seventeen
// releases. 0801240 added two nonbasic lands to each list and paid for only
// one basic, and nothing in the suite noticed, because every check that
// existed counted LINES or unique NAMES: each list is 78 lines, only its two
// basic-land lines carry a quantity above 1, and 78 unique names is what a
// legal deck reports too. All three numbers looked right while the deck was
// one card over.
//
// So these assertions EXPAND the quantities before counting. `13 Forest` is
// thirteen cards, not one line — that rule is the entire reason this file
// exists, and any deck-size assertion added later has to honour it.
//
// The parser is the app's own (services/decklist), not a second copy written
// for the test: a bespoke parser here could disagree with the one that builds
// the real library and pass while the game deals 101.

import { describe, it, expect } from 'vitest';
import { PRESETS } from '../presetDecks';
import { parseDecklist } from '../decklist';

// The only names a Commander deck may hold more than one copy of. Everything
// else is bound by the singleton rule.
const BASIC_LANDS = new Set([
  'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Wastes',
  'Snow-Covered Plains', 'Snow-Covered Island', 'Snow-Covered Swamp',
  'Snow-Covered Mountain', 'Snow-Covered Forest', 'Snow-Covered Wastes'
]);

const tally = (names) => names.reduce(
  (counts, name) => counts.set(name, (counts.get(name) || 0) + 1),
  new Map()
);

const presets = Object.entries(PRESETS);

describe('preset decks', () => {
  // Without this the per-deck blocks below would vacuously pass if PRESETS
  // were ever emptied or renamed out from under them.
  it('ships at least one deck to check', () => {
    expect(presets.length).toBeGreaterThan(0);
  });
});

presets.forEach(([key, preset]) => {
  describe(`preset deck "${key}" (${preset.name})`, () => {
    const cards = parseDecklist(preset.decklist);

    it('is exactly 100 cards with quantities expanded', () => {
      expect(cards).toHaveLength(100);
    });

    it('names its commander exactly once', () => {
      // initializeGame removes the commander from the library by NAME
      // (gameEngine.js:49), so a second copy would be swallowed silently
      // rather than dealt — the list has to carry exactly one.
      expect(tally(cards).get(preset.commander)).toBe(1);
    });

    it('leaves a 99-card library behind the commander', () => {
      // The shape initializeGame actually deals: 100 in the list, one to the
      // command zone, 99 to the library.
      expect(cards.filter(name => name !== preset.commander)).toHaveLength(99);
    });

    it('repeats no card except basic lands', () => {
      const repeated = [...tally(cards)]
        .filter(([name, count]) => count > 1 && !BASIC_LANDS.has(name))
        .map(([name, count]) => `${count}x ${name}`);
      expect(repeated).toEqual([]);
    });
  });
});

// 0.6.1 F9 — the deck box renders `commander`, `set`, `colors` and `blurb`
// straight onto the shelf row. A deck added with half of them filled in looks
// broken there rather than failing here, which is the wrong place to find out.
describe('preset metadata', () => {
  const WUBRG = new Set(['W', 'U', 'B', 'R', 'G']);

  presets.forEach(([key, preset]) => {
    it(`"${key}" carries everything the deck box shows`, () => {
      expect(preset.name, 'name').toBeTruthy();
      expect(preset.commander, 'commander').toBeTruthy();
      expect(preset.blurb, 'blurb').toBeTruthy();
      // `set` is null for the two house decks and a real product name for the
      // official precons — but the KEY has to exist either way, because the UI
      // branches on it rather than on a hardcoded list of deck names.
      expect(preset, 'set').toHaveProperty('set');
      expect(Array.isArray(preset.colors), 'colors is an array').toBe(true);
      expect(preset.colors.length, 'colors is non-empty').toBeGreaterThan(0);
      preset.colors.forEach(c => expect(WUBRG.has(c), `${c} is a WUBRG letter`).toBe(true));
    });

    it(`"${key}" declares the colors its cards actually are`, () => {
      // A colour identity narrower than the list is a deck the player cannot
      // legally cast; wider is a pip on the shelf that nothing in the deck
      // uses. Both are wrong, and both are invisible without this.
      const declared = new Set(preset.colors);
      const symbols = new Set();
      parseDecklist(preset.decklist).forEach(name => {
        // Basic land names are the cheap, offline proxy for "this deck plays
        // this colour" — every one of these decks runs the basics for its
        // identity, and reading real colour identity would need Scryfall.
        const basic = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' }[name];
        if (basic) symbols.add(basic);
      });
      symbols.forEach(c => expect(declared.has(c), `${key} runs basic ${c} but does not declare it`).toBe(true));
    });
  });
});
