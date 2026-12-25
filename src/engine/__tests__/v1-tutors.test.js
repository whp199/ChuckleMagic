// 0.3.4 V1 — tutors and library search.
//
// Scoped from the play-rate corpus rather than intuition. 31 of the 200
// most-played Commander cards say "search your library", and **22 were already
// covered** — fetchlands by landEntry.js, Cultivate and Rampant Growth by
// named registry entries. Checking that first is what stopped this milestone
// being a pile of templates for cards that already work. The 9 that were left
// are the target.
//
// They differ from each other in exactly one way: WHERE the found card goes.
// Demonic Tutor and Vampiric Tutor have near-identical text and put the card
// in opposite places, so the destination is parsed, never assumed, and a
// search whose destination can't be placed refuses outright.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, compiledSpellEffects, soleSearchSpec, matchesSearchFilter, parseEffectAtoms, searchSelectionLegal
} from '../abilities';
import { policySearchPicks } from '../searchPolicy';
import { buildSelectableCheck } from '../../components/librarySearchFilter';
import { resolveScriptedItem } from '../resolution';
import { matchEffect } from '../effects';

const sorcery = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Sorcery', rulesText
});
const instant = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Instant', rulesText
});

const specOf = (card) => soleSearchSpec(compiledSpellEffects(card));

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [],
  ...over
});

const libCard = (id, name, typeLine, cmc = 0) => ({
  instanceId: id, owner: 'ai', name, typeLine, cmc, counters: {}
});

describe('the destination is parsed, not assumed', () => {
  it('Demonic Tutor goes to HAND', () => {
    const spec = specOf(sorcery('Demonic Tutor',
      'Search your library for a card, put that card into your hand, then shuffle.'));
    expect(spec).toMatchObject({ destination: 'hand', filter: { any: true } });
  });

  it('Vampiric Tutor goes ON TOP — near-identical text, opposite result', () => {
    const spec = specOf(instant('Vampiric Tutor',
      'Search your library for a card, then shuffle and put that card on top.'));
    expect(spec).toMatchObject({ destination: 'top', filter: { any: true } });
  });

  it('finds the destination on either side of the shuffle', () => {
    // "…put that card into your hand, then shuffle" vs
    // "…then shuffle and put that card on top" — position is not a signal.
    expect(specOf(sorcery('A', 'Search your library for a card, put that card into your hand, then shuffle.')).destination).toBe('hand');
    expect(specOf(sorcery('B', 'Search your library for a card, then shuffle and put that card on top.')).destination).toBe('top');
  });

  it('reads "onto the battlefield tapped"', () => {
    const spec = specOf(sorcery('Rampant Growth',
      'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.'));
    expect(spec).toMatchObject({ destination: 'battlefield', tapped: true });
  });

  it('distinguishes untapped entry', () => {
    const spec = specOf(sorcery("Nature's Lore",
      'Search your library for a Forest card, put that card onto the battlefield, then shuffle.'));
    expect(spec).toMatchObject({ destination: 'battlefield', tapped: false });
  });

  it('REFUSES a search with no placeable destination', () => {
    expect(parseEffectAtoms('Search your library for a card, reveal it, then shuffle.')
      .map(a => a.kind)).toEqual(['unparsed']);
  });
});

describe('the filter', () => {
  it('keeps ALL of Farseek\'s land types', () => {
    // The capture used to stop at the first comma, silently reducing Farseek
    // to Plains alone — a tutor fetching the wrong land is the confident wrong
    // answer this engine refuses everywhere else.
    const spec = specOf(sorcery('Farseek',
      'Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.'));
    expect(spec.filter.subtypes).toEqual(['plains', 'island', 'swamp', 'mountain']);
  });

  it('reads a multi-TYPE filter', () => {
    const spec = specOf(instant('Enlightened Tutor',
      'Search your library for an artifact or enchantment card, reveal it, then shuffle and put that card on top.'));
    expect(spec.filter.types).toEqual(['artifact', 'enchantment']);
    expect(spec.destination).toBe('top');
  });

  it('reads basic-land-only', () => {
    const spec = specOf(sorcery('Ramp',
      'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.'));
    expect(spec.filter).toMatchObject({ types: ['land'], basicOnly: true });
  });

  it('treats a bare "a card" as unrestricted', () => {
    // The article strip needs a word boundary, not trailing whitespace — the
    // filter phrase here is the single word "a".
    expect(specOf(sorcery('T', 'Search your library for a card, put that card into your hand, then shuffle.')).filter)
      .toEqual({ any: true });
  });

  it('refuses a restriction it cannot represent', () => {
    // EDHREC cluster 119 — "legendary" and the mana-value cap are both
    // represented now; a keyword restriction outside the either-of phrases
    // ("a creature card with flying") and a total of anything but mana
    // value are not, and refuse.
    expect(parseEffectAtoms('Search your library for a legendary creature card with mana value 3 or less, put it into your hand, then shuffle.')
      .map(a => [a.kind, a.filter])).toEqual([['search', { types: ['creature'], basicOnly: false, legendary: true, mvMax: 3 }]]);
    expect(parseEffectAtoms('Search your library for a creature card with flying, reveal it, put it into your hand, then shuffle.')
      .map(a => a.kind)).toEqual(['unparsed']);
    expect(parseEffectAtoms('Search your library for any number of creature cards with total power 6 or less, put them onto the battlefield, then shuffle.')
      .map(a => a.kind)).toEqual(['unparsed']);
    // EDHREC cluster 151 — "nonlegendary" is represented now (Unmarked Grave).
    expect(parseEffectAtoms('Search your library for a nonlegendary creature card, put it into your hand, then shuffle.')
      .map(a => [a.kind, a.filter])).toEqual([['search', { types: ['creature'], basicOnly: false, nonlegendary: true }]]);
  });

  it('reads the either-of filters whole (Waterlogged Teachings, Moonsilver Key), and the picker agrees', () => {
    const teachings = parseEffectAtoms('Search your library for an instant card or a card with flash, reveal it, put it into your hand, then shuffle.')[0];
    expect(teachings).toMatchObject({ kind: 'search', destination: 'hand', filter: { anyOf: [{ types: ['instant'] }, { keyword: 'flash' }] } });
    const bolt = { name: 'Lightning Bolt', typeLine: 'Instant', keywords: [] };
    const snapcaster = { name: 'Snapcaster Mage', typeLine: 'Creature — Human Wizard', keywords: ['Flash'] };
    const rites = { name: 'Unburial Rites', typeLine: 'Sorcery', keywords: ['Flashback'] };
    expect([bolt, snapcaster, rites].map(c => matchesSearchFilter(c, teachings.filter))).toEqual([true, true, false]);
    expect([bolt, snapcaster, rites].map(c => buildSelectableCheck({ cardFilter: teachings.filter })(c))).toEqual([true, true, false]);
    const key = parseEffectAtoms('Search your library for an artifact card with a mana ability or a basic land card, reveal it, put it into your hand, then shuffle.')[0];
    expect(key.filter.anyOf).toHaveLength(2);
    const ring = { name: 'Sol Ring', typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.', keywords: [] };
    const forest = { name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', keywords: [] };
    const ornithopter = { name: 'Ornithopter', typeLine: 'Artifact Creature — Thopter', rulesText: 'Flying', keywords: ['Flying'] };
    const dual = { name: 'Breeding Pool', typeLine: 'Land — Forest Island', rulesText: '({T}: Add {G} or {U}.)', keywords: [] };
    expect([ring, forest, ornithopter, dual].map(c => matchesSearchFilter(c, key.filter))).toEqual([true, true, false, false]);
    expect([ring, forest, ornithopter, dual].map(c => buildSelectableCheck({ cardFilter: key.filter })(c))).toEqual([true, true, false, false]);
  });

  it('caps the whole pick by total mana value (Protean Hulk), for either seat', () => {
    const hulk = parseEffectAtoms('Search your library for any number of creature cards with total mana value 6 or less, put them onto the battlefield, then shuffle.')[0];
    expect(hulk).toMatchObject({ kind: 'search', amount: 'any', destination: 'battlefield', filter: { types: ['creature'], totalMvMax: 6 } });
    const c = (name, cmc) => ({ instanceId: name, name, typeLine: 'Creature — Test', cmc });
    expect(searchSelectionLegal([c('a', 4), c('b', 2)], hulk.filter)).toBe(true);
    expect(searchSelectionLegal([c('a', 4), c('b', 3)], hulk.filter)).toBe(false);
    const picks = policySearchPicks({}, 'ai', [c('big', 7), c('four', 4), c('three', 3), c('two', 2), c('one', 1)], hulk);
    expect(picks.map(p => p.name)).toEqual(['four', 'two']);
  });

  it('reads a printed power or toughness cap (Imperial Recruiter, Recruiter of the Guard)', () => {
    expect(parseEffectAtoms('Search your library for a creature card with power 2 or less, reveal it, put it into your hand, then shuffle.')[0].filter)
      .toMatchObject({ types: ['creature'], powerMax: 2 });
    expect(parseEffectAtoms('Search your library for a creature card with toughness 2 or less, reveal it, put it into your hand, then shuffle.')[0].filter)
      .toMatchObject({ types: ['creature'], toughnessMax: 2 });
    const filter = { types: ['creature'], powerMax: 2 };
    expect(matchesSearchFilter({ typeLine: 'Creature — Human', power: '2', toughness: '1' }, filter)).toBe(true);
    expect(matchesSearchFilter({ typeLine: 'Creature — Dragon', power: '5', toughness: '5' }, filter)).toBe(false);
    expect(matchesSearchFilter({ typeLine: 'Creature — Avatar', power: '*', toughness: '*' }, filter)).toBe(true);
  });
});

describe('matchesSearchFilter', () => {
  it('any matches everything', () => {
    expect(matchesSearchFilter(libCard('a', 'X', 'Creature — Bear'), { any: true })).toBe(true);
  });

  it('types match on the type line', () => {
    const f = { types: ['artifact', 'enchantment'] };
    expect(matchesSearchFilter(libCard('a', 'Sol Ring', 'Artifact'), f)).toBe(true);
    expect(matchesSearchFilter(libCard('b', 'Bear', 'Creature — Bear'), f)).toBe(false);
  });

  it('basicOnly excludes nonbasics', () => {
    const f = { types: ['land'], basicOnly: true };
    expect(matchesSearchFilter(libCard('a', 'Island', 'Basic Land — Island'), f)).toBe(true);
    expect(matchesSearchFilter(libCard('b', 'Command Tower', 'Land'), f)).toBe(false);
  });

  it('subtypes match a dual land by its type line', () => {
    const f = { subtypes: ['island', 'swamp'], types: ['land'] };
    expect(matchesSearchFilter(libCard('a', 'Watery Grave', 'Land — Island Swamp'), f)).toBe(true);
    expect(matchesSearchFilter(libCard('b', 'Mountain', 'Basic Land — Mountain'), f)).toBe(false);
  });
});

describe('soleSearchSpec — a search alongside other effects is refused', () => {
  it('accepts a search-only ability', () => {
    expect(soleSearchSpec(compiledSpellEffects(sorcery('T',
      'Search your library for a card, put that card into your hand, then shuffle.')))).toBeTruthy();
  });

  it('tolerates the trailing shuffle atom', () => {
    const atoms = [{ effects: [{ kind: 'search' }, { kind: 'shuffle' }] }];
    expect(soleSearchSpec(atoms)).toBeTruthy();
  });

  it('carries a plain follow-up past the search, and refuses one that needs an answer', () => {
    // A draw printed after the search is done once the search is finished.
    // A discard asks its own question, which the search request cannot hold.
    const after = e => soleSearchSpec([{ effects: [{ kind: 'search' }, e] }]);
    expect(after({ kind: 'draw', amount: 1 }).afterSearchEffects).toEqual([{ kind: 'draw', amount: 1 }]);
    expect(after({ kind: 'discard', amount: 1 })).toBeNull();
  });

  it('refuses two searches', () => {
    expect(soleSearchSpec([{ effects: [{ kind: 'search' }, { kind: 'search' }] }])).toBeNull();
  });

  it('a search the search rung will not take blocks the SPELL rung too', () => {
    // Found in live play, not by these tests. A search atom emits no
    // mutations, so the spell rung would happily resolve the OTHER half and
    // drop the search — a confident wrong answer that costs the player
    // resources for nothing.
    //
    // A `search` atom is only serviceable by the search rung. If that rung
    // won't take the card, nobody may. 0.4.2 Y3 widened what the rung ACCEPTS
    // (a life rider is now serviceable — see below) but not this rule: a
    // rider it cannot charge still refuses the whole card.
    const withUnservicableRider = instant('Fictional Tutor',
      'Search your library for a card, then shuffle and put that card on top. Each opponent sacrifices a creature.');
    expect(soleSearchSpec(compileAbilities(withUnservicableRider))).toBeNull();
    expect(compiledSpellEffects(withUnservicableRider)).toEqual([]);
  });

  it('0.4.2 Y3 — a life rider IS serviceable, and is charged as a cost', () => {
    // Vampiric Tutor's real text. Before Y3 the rung refused it over the
    // rider and the card executed nothing at all; the fix is to let the rung
    // charge the life itself, through the same `lifeCost` the search request
    // already carries for fetch lands.
    const vampiric = instant('Vampiric Tutor',
      'Search your library for a card, then shuffle and put that card on top. You lose 2 life.');
    const spec = soleSearchSpec(compileAbilities(vampiric));
    expect(spec).toMatchObject({ destination: 'top', lifeCost: 2 });
  });

  it('a life GAIN rider is neither charged nor dropped: it follows the search', () => {
    const gainy = instant('Fictional Tutor',
      'Search your library for a card, then shuffle and put that card on top. You gain 2 life.');
    const spec = soleSearchSpec(compileAbilities(gainy));
    expect(spec.lifeCost ?? 0).toBe(0);
    expect(spec.afterSearchEffects).toMatchObject([{ kind: 'life', amount: 2, who: 'you' }]);
    // Printed before the search it is gained before it (CR 608.2c).
    const first = instant('Fictional Tutor', 'You gain 2 life. Search your library for a card, then shuffle and put that card on top.');
    expect(soleSearchSpec(compileAbilities(first))).toMatchObject({ lifeCost: 0, riderEffects: [{ kind: 'life', amount: 2 }] });
    expect(soleSearchSpec(compileAbilities(first)).afterSearchEffects).toBeUndefined();
  });

  it('a tutor with no rider still reports lifeCost 0', () => {
    const demonic = instant('Demonic Tutor',
      'Search your library for a card, then shuffle and put that card into your hand.');
    expect(soleSearchSpec(compileAbilities(demonic))).toMatchObject({ destination: 'hand', lifeCost: 0 });
  });

  it('…while the same card without the rider still resolves', () => {
    const stripped = instant('Vampiric Tutor',
      'Search your library for a card, then shuffle and put that card on top.');
    expect(specOf(stripped)).toMatchObject({ destination: 'top' });
  });
});

describe('resolution — the player is asked, the AI decides', () => {
  const demonic = sorcery('Demonic Tutor',
    'Search your library for a card, put that card into your hand, then shuffle.');

  it('returns a search REQUEST for the player, mutating nothing', () => {
    const item = { instanceId: 'stk1', card: demonic, controller: 'player' };
    const state = baseState({ stack: [item], playerLibrary: [libCard('l1', 'Bear', 'Creature — Bear')] });
    const res = resolveScriptedItem(state, item, {});

    expect(res.handled).toBe(true);
    expect(res.requests).toHaveLength(1);
    expect(res.requests[0]).toMatchObject({ type: 'search', cardFilter: { any: true } });
    expect(res.requests[0].slotConfig[0]).toMatchObject({ id: 'hand', count: 1 });
    expect(res.state).toBeUndefined(); // nothing applied yet
  });

  it('carries the destination into the slot config', () => {
    const vampiric = instant('Vampiric Tutor',
      'Search your library for a card, then shuffle and put that card on top.');
    const item = { instanceId: 'stk1', card: vampiric, controller: 'player' };
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.requests[0].slotConfig[0].id).toBe('top');
  });

  it('the AI resolves it against its own library, no request', () => {
    const item = { instanceId: 'stk1', card: { ...demonic, owner: 'ai' }, controller: 'ai' };
    const state = baseState({
      stack: [item],
      aiLibrary: [libCard('l1', 'Small', 'Creature — Bear', 1), libCard('l2', 'Bomb', 'Creature — Dragon', 8)]
    });
    const res = resolveScriptedItem(state, item, {});

    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    // Heuristic: for a non-land search it takes the highest mana value.
    expect(res.state.aiHand.map(c => c.name)).toEqual(['Bomb']);
    expect(res.state.aiLibrary).toHaveLength(1);
    expect(res.state.stack).toHaveLength(0);
  });

  // Farseek's text, because "basic land card … onto the battlefield tapped" is
  // claimed by effects.js's land-ramp-search entry BY TEXT — a basic-land
  // fixture silently exercises the registry rung instead of this one. Farseek
  // names four subtypes, which that entry does not parse, so it reaches here.
  it('the AI puts a tutored land onto the battlefield tapped', () => {
    const ramp = { ...sorcery('Farseek',
      'Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.'), owner: 'ai' };
    const item = { instanceId: 'stk1', card: ramp, controller: 'ai' };
    // An Island, not a Forest — Farseek names four subtypes and Forest is not
    // among them, so a Forest library would correctly find nothing.
    const state = baseState({ stack: [item], aiLibrary: [libCard('l1', 'Island', 'Basic Land — Island')] });
    const res = resolveScriptedItem(state, item, {});

    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Island']);
    expect(res.state.aiBattlefield[0].tapped).toBe(true);
  });

  it('will not fetch a land outside the named subtypes', () => {
    const ramp = { ...sorcery('Farseek',
      'Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.'), owner: 'ai' };
    const item = { instanceId: 'stk1', card: ramp, controller: 'ai' };
    const state = baseState({ stack: [item], aiLibrary: [libCard('l1', 'Forest', 'Basic Land — Forest')] });
    const res = resolveScriptedItem(state, item, {});

    expect(res.state.aiBattlefield).toHaveLength(0);
    expect(res.state.logHistory.some(l => /no legal card to find/i.test(l))).toBe(true);
  });

  it('the AI prefers a land it does not already have out', () => {
    const ramp = { ...sorcery('Farseek',
      'Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.'), owner: 'ai' };
    const item = { instanceId: 'stk1', card: ramp, controller: 'ai' };
    const state = baseState({
      stack: [item],
      aiBattlefield: [libCard('bf1', 'Plains', 'Basic Land — Plains')],
      aiLibrary: [libCard('l1', 'Plains', 'Basic Land — Plains'), libCard('l2', 'Island', 'Basic Land — Island')]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.state.aiBattlefield.map(c => c.name).sort()).toEqual(['Island', 'Plains']);
  });

  it('the AI puts a card on top rather than in hand for Vampiric Tutor', () => {
    const vampiric = { ...instant('Vampiric Tutor',
      'Search your library for a card, then shuffle and put that card on top.'), owner: 'ai' };
    const item = { instanceId: 'stk1', card: vampiric, controller: 'ai' };
    const state = baseState({
      stack: [item],
      aiLibrary: [libCard('l1', 'Small', 'Creature — Bear', 1), libCard('l2', 'Bomb', 'Creature — Dragon', 8)]
    });
    const res = resolveScriptedItem(state, item, {});

    expect(res.state.aiHand).toHaveLength(0);
    expect(res.state.aiLibrary[0].name).toBe('Bomb');
  });

  it('says so when the library holds nothing legal', () => {
    const enlightened = { ...instant('Enlightened Tutor',
      'Search your library for an artifact or enchantment card, reveal it, then shuffle and put that card on top.'), owner: 'ai' };
    const item = { instanceId: 'stk1', card: enlightened, controller: 'ai' };
    const state = baseState({ stack: [item], aiLibrary: [libCard('l1', 'Bear', 'Creature — Bear')] });
    const res = resolveScriptedItem(state, item, {});

    expect(res.handled).toBe(true);
    expect(res.state.logHistory.some(l => /no legal card to find/i.test(l))).toBe(true);
    expect(res.state.aiLibrary).toHaveLength(1);
  });

  it('the tutor itself ends up in the graveyard', () => {
    const item = { instanceId: 'stk1', card: { ...demonic, owner: 'ai' }, controller: 'ai' };
    const state = baseState({ stack: [item], aiLibrary: [libCard('l1', 'Bear', 'Creature — Bear')] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Demonic Tutor']);
  });
});

describe('the registry still owns what it owned', () => {
  // EDHREC cluster 314 — the split now compiles (Flare of Cultivation and
  // Navigation Orb print Cultivate's text), and Cultivate itself still
  // resolves through its registry entry.
  it('Cultivate keeps its registry entry — its split compiles for the cards that share its text', () => {
    const cultivate = sorcery('Cultivate',
      'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.');
    expect(compiledSpellEffects(cultivate)[0].effects[0]).toMatchObject({ kind: 'splitSearch', cultivate: true });
    expect(matchEffect(cultivate)?.id).toBe('ramp-search');
  });

  it('a fetchland activation still compiles its search', () => {
    // landEntry.js owns the fetch behaviour; this only checks the compiler
    // does not now mis-handle the text it shares.
    const fetch = {
      instanceId: 'player_l1', owner: 'player', name: 'Flooded Strand', typeLine: 'Land',
      rulesText: '{T}, Pay 1 life, Sacrifice this land: Search your library for a Plains or Island card, put it onto the battlefield, then shuffle.'
    };
    const spec = soleSearchSpec(compileAbilities(fetch).filter(a => a.kind === 'activated'));
    expect(spec).toMatchObject({ destination: 'battlefield', tapped: false });
    expect(spec.filter.subtypes).toEqual(['plains', 'island']);
  });
});
