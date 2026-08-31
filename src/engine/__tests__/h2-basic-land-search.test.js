// 0.6.3 H2 — the basic-land search that offered the whole library.
//
// land-ramp-search knows exactly what the spell is allowed to find: it parses
// { basicOnly, subtype } off the oracle text. It then handed the player's
// picker `basicOnly: true` and nothing else — and `basicOnly` was a field
// LibrarySearchModal read ONLY inside its fetch-land branch. With no
// cardFilter, no subtype and no fetchSubtypes, every heuristic in that picker
// fell through to its last line, `return () => true`.
//
// From a real game log: Migration Path resolved and the search offered
// Arixmethes, Slumbering Isle — a 12/12 Kraken — alongside every other card in
// a 90-card library. Nothing downstream re-checks the pick, so "up to two
// basic land cards" would have put a creature onto the battlefield.
//
// The fix is the channel 0.3.4 V1 already built for exactly this: emit an
// explicit `cardFilter`, in the same descriptor shape the compiled search rung
// uses, so the picker stops guessing. The standalone `basicOnly` guard in the
// picker is the second belt — a producer that sets it must never again fall
// all the way through to "allow any card".
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseLandRamp, matchEffect } from '../effects';
import { matchesSearchFilter } from '../abilities';
import { buildSelectableCheck } from '../../components/librarySearchFilter';

const MIGRATION_PATH =
  'Search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle.\nCycling {2} ({2}, Discard this card: Draw a card.)';
const RAMPANT_GROWTH =
  'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.';
const WOOD_ELVES =
  'When this creature enters, search your library for a Forest card, put that card onto the battlefield, then shuffle.';
const TEMPT_WITH_DISCOVERY =
  'Search your library for a land card, put that card onto the battlefield, then shuffle.';
// Sakura-Tribe Elder reaches the SAME entry as a cost-stripped ABILITY, not a
// spell — `rampTextOf` reads card.rulesText when isAbility is set. It is in
// the very deck the debug log recorded, and the spell-shaped repro never
// touched this path.
const SAKURA_EFFECT =
  'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.';
const DEFENSE_OF_THE_HEART =
  'At the beginning of your upkeep, if an opponent controls three or more creatures than you, sacrifice this enchantment. If you do, search your library for up to two creature cards, put them onto the battlefield, then shuffle.';

const spell = (name, rulesText, typeLine = 'Sorcery') => ({
  instanceId: `h2_${name.replace(/\W/g, '')}`, name, typeLine, rulesText, owner: 'player'
});

/**
 * The player-facing request land-ramp-search builds for this card.
 *
 * 0.7.0 P2 — a PERMANENT reaches the entry through its ETB trigger, never at
 * card level: the scripted rung sits above the compiled one and answers
 * `handled: true`, so while a ramp creature matched on cast, the search ran and
 * the creature never entered. A spell still matches as itself.
 */
const etbTriggerFor = (c) => ({
  instanceId: `${c.instanceId}_trigger`, name: `${c.name} ETB Trigger`,
  typeLine: 'Triggered Ability', isTrigger: true, originalCard: c,
  rulesText: `Enters the battlefield ability of ${c.name}.`
});

const requestFor = (card) => {
  const onStack = /\binstant\b|\bsorcery\b/i.test(card.typeLine || '') ? card : etbTriggerFor(card);
  const entry = matchEffect(onStack);
  expect(entry?.id).toBe('land-ramp-search');
  const out = entry.resolve({
    state: { playerLibrary: [], aiLibrary: [] },
    item: { card: onStack, controller: 'player' },
    controller: 'player'
  });
  return out.requests[0];
};

const lib = {
  forest: { instanceId: 'l1', name: 'Forest', typeLine: 'Basic Land — Forest' },
  island: { instanceId: 'l2', name: 'Island', typeLine: 'Basic Land — Island' },
  breeding: { instanceId: 'l3', name: 'Breeding Pool', typeLine: 'Land — Forest Island' },
  tower: { instanceId: 'l4', name: 'Command Tower', typeLine: 'Land' },
  // The card the log caught being offered
  arixmethes: {
    instanceId: 'l5', name: 'Arixmethes, Slumbering Isle',
    typeLine: 'Legendary Creature — Kraken'
  },
  oracle: { instanceId: 'l6', name: 'Oracle of Mul Daya', typeLine: 'Creature — Elf Shaman' },
  cyclonic: { instanceId: 'l7', name: 'Cyclonic Rift', typeLine: 'Instant' }
};
const allCards = Object.values(lib);

const offered = (filter) => allCards.filter(c => matchesSearchFilter(c, filter)).map(c => c.name);

describe('0.6.3 H2 — parseLandRamp reads the noun it was given', () => {
  it('"up to two basic land cards" is basic-only, two, tapped', () => {
    expect(parseLandRamp(MIGRATION_PATH))
      .toEqual({ basicOnly: true, subtype: 'land', tapped: true, count: 2 });
  });

  it('"a basic land card" is basic-only, one, tapped', () => {
    expect(parseLandRamp(RAMPANT_GROWTH))
      .toEqual({ basicOnly: true, subtype: 'land', tapped: true, count: 1 });
  });

  it('"a Forest card" is a subtype search, untapped', () => {
    expect(parseLandRamp(WOOD_ELVES))
      .toEqual({ basicOnly: false, subtype: 'forest', tapped: false, count: 1 });
  });

  it('a NON-LAND noun is refused outright, not read as a land search', () => {
    // The pattern's "land" is optional, so "up to two CREATURE cards, put them
    // onto the battlefield" matched and the subtype fell back to 'land' —
    // Defense of the Heart was claimed as land ramp, and the AI branch
    // silently fetched two lands off a creature tutor with a log line that
    // read as if it were correct.
    expect(parseLandRamp(DEFENSE_OF_THE_HEART)).toBeNull();
    expect(matchEffect(spell('Defense of the Heart', DEFENSE_OF_THE_HEART, 'Enchantment'))?.id)
      .not.toBe('land-ramp-search');
  });

  it('"a LAND card" is NOT a basic-land card', () => {
    // The bare noun used to set basicOnly, which refused every nonbasic the
    // spell may legally find. Masked until now only because the picker was
    // ignoring basicOnly altogether.
    expect(parseLandRamp(TEMPT_WITH_DISCOVERY).basicOnly).toBe(false);
    expect(parseLandRamp(TEMPT_WITH_DISCOVERY).subtype).toBe('land');
  });
});

describe('0.6.3 H2 — the player request carries an explicit filter', () => {
  it('Migration Path offers basic lands only — not Arixmethes', () => {
    const req = requestFor(spell('Migration Path', MIGRATION_PATH));
    expect(req.cardFilter).toEqual({ types: ['land'], basicOnly: true });
    expect(offered(req.cardFilter)).toEqual(['Forest', 'Island']);
    expect(offered(req.cardFilter)).not.toContain('Arixmethes, Slumbering Isle');
  });

  it('it still asks for two, tapped', () => {
    const req = requestFor(spell('Migration Path', MIGRATION_PATH));
    expect(req.slotConfig).toEqual([
      { id: 'battlefield', label: 'To Battlefield (Basic land, tapped)', count: 2, tapped: true }
    ]);
  });

  it('a Forest search offers Forests — basic or not — and no creatures', () => {
    const req = requestFor(spell('Wood Elves', WOOD_ELVES, 'Creature — Elf Scout'));
    expect(req.cardFilter).toEqual({ types: ['land'], subtypes: ['forest'] });
    expect(offered(req.cardFilter)).toEqual(['Forest', 'Breeding Pool']);
  });

  it('a plain "land card" search offers every land and nothing else', () => {
    const req = requestFor(spell('Tempt with Discovery', TEMPT_WITH_DISCOVERY));
    expect(req.cardFilter).toEqual({ types: ['land'] });
    expect(offered(req.cardFilter)).toEqual(['Forest', 'Island', 'Breeding Pool', 'Command Tower']);
  });

  it('the ABILITY shape gets the same filter as the spell shape', () => {
    const abilityItem = {
      instanceId: 'h2_ste_ability', name: 'Sakura-Tribe Elder Ability',
      isAbility: true, rulesText: SAKURA_EFFECT,
      originalCard: spell('Sakura-Tribe Elder', 'Sacrifice this creature: ' + SAKURA_EFFECT, 'Creature — Snake Shaman')
    };
    expect(matchEffect(abilityItem)?.id).toBe('land-ramp-search');
    const req = matchEffect(abilityItem).resolve({
      state: { playerLibrary: [], aiLibrary: [] },
      item: { card: abilityItem, controller: 'player' },
      controller: 'player'
    }).requests[0];
    expect(req.cardFilter).toEqual({ types: ['land'], basicOnly: true });
    expect(offered(req.cardFilter)).toEqual(['Forest', 'Island']);
  });

  it('the filter agrees with what the AI branch fetches for itself', () => {
    // Both sides answering the same question differently is how a player gets
    // offered a card the engine would then refuse.
    const card = spell('Migration Path', MIGRATION_PATH);
    const entry = matchEffect(card);
    const aiOut = entry.resolve({
      state: { aiLibrary: allCards },
      item: { card, controller: 'ai' },
      controller: 'ai'
    });
    const moved = aiOut.mutations
      .filter(m => m.type === 'MOVE_CARD')
      .map(m => allCards.find(c => c.instanceId === m.cardId).name);
    expect(moved).toEqual(['Forest', 'Island']);
    expect(moved.every(n => offered(requestFor(card).cardFilter).includes(n))).toBe(true);
  });
});

describe('0.6.3 H2 — the picker honours what it was handed', () => {
  const selectable = (props) => allCards.filter(buildSelectableCheck(props)).map(c => c.name);

  it('the request Migration Path now builds offers only basics', () => {
    const req = requestFor(spell('Migration Path', MIGRATION_PATH));
    expect(selectable(req)).toEqual(['Forest', 'Island']);
  });

  it('basicOnly ALONE no longer falls through to "allow any card"', () => {
    // The shipped shape: basicOnly set, nothing else. It used to be read only
    // inside the fetch-land branch, so this returned every card in the library.
    expect(selectable({ basicOnly: true })).toEqual(['Forest', 'Island']);
  });

  it('a search with nothing said still allows anything', () => {
    // Demonic Tutor's "search your library for a card" — the fallback is
    // correct there, and must stay reachable.
    expect(selectable({})).toEqual(allCards.map(c => c.name));
  });

  it('a fetch land still restricts to its subtypes', () => {
    expect(selectable({ fetchSubtypes: ['forest'], basicOnly: false }))
      .toEqual(['Forest', 'Breeding Pool']);
    expect(selectable({ fetchSubtypes: ['forest'], basicOnly: true })).toEqual(['Forest']);
  });
});
