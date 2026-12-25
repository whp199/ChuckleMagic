// 0.7.7 O1/O2/O3 — Overlord of the Balemurk's "enters or attacks" trigger,
// which fired four times in one logged game and moved zero cards.
//
// The trigger itself was never the defect: `triggerEventsOf` returns
// ['etb','attack'] for the compound, both catalog rows accept the self-noun,
// and the bus reached the card on all four events. The EFFECT half was the
// defect, in three linked places:
//
//   O1  "mill four cards, then you may return a non-Avatar creature card or a
//       planeswalker card from your graveyard to your hand" — the regrowth
//       template's filter slot is one 3-word run followed by `card`, which
//       cannot reach across eight words and an `or`. The failed half took the
//       readable half down with it: the whole clause became one `unparsed`
//       atom, so the compiled rung refused whole and the enactor narrated.
//
//   O2  Widening the regex ALONE is worse than leaving it broken. The scripted
//       `recursion-to-hand` entry runs a rung ABOVE the may-gate, matches on
//       the recursion phrase alone, and would have served the return while
//       silently dropping the mill and making the optional return mandatory —
//       and built its pool from the pre-mill graveyard, so the four cards the
//       mill just put there would have been illegally excluded.
//
//   O3  Even reaching the may-gate is not enough: `toMutations` has never had
//       a case for `regrowth`, so the rung would have asked "you may return a
//       card", taken yes for an answer, and emitted []. That is the 0.7.1 Q6b
//       class exactly.
//
// CORRECTED by the whole-diff review. This header used to claim "six corpus
// cards, every sibling `unparsed` or `conditional`". Measured over all 761
// cards, it is TEN — and two of them (Incarnation Technique, Extract from
// Darkness) have EMITTING siblings and were still dropping their mill through
// the `reanimate` entry, because O2 wired the guard into `recursion-to-hand`
// alone. The O2b block at the bottom of this file is that correction. Two
// further errors in the old sentence: The Cruelty of Gix has no sibling at all,
// and Neyam Shai Murad takes `recursion-to-hand`, not `reanimate`.
//
// The lesson is the one worth keeping: a population claim written from the
// cards you happened to look at is a guess wearing a number. The corpus is
// right there — sweep it.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleMayGateShape, toMutations, MAY_GATE_PICKER_KINDS } from '../abilities';
import { matchesFilter } from '../abilityCosts';
import { matchEffect, recursionHandFilter } from '../effects';

const OVERLORD_TEXT = 'Whenever this permanent enters or attacks, mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.';

const overlord = {
  instanceId: 'p_ov', owner: 'player', name: 'Overlord of the Balemurk',
  typeLine: 'Enchantment Creature — Avatar Horror', manaCost: '{3}{B}{B}',
  power: 5, toughness: 5, rulesText: OVERLORD_TEXT, counters: {}
};

const triggerOf = (card) => compileAbilities(card).find(a => (a.trigger || '').includes('enters or attacks'));

describe('O1 — the clause parses, both halves', () => {
  it('compiles to mill 4 then an OPTIONAL filtered return, not one unparsed atom', () => {
    const effects = triggerOf(overlord).effects;
    expect(effects.map(e => e.kind)).toEqual(['mill', 'regrowth']);
    expect(effects[0].amount).toBe(4);
    expect(effects[1].optional).toBe(true);
    expect(effects[1].filter).toBe('non-Avatar creature or planeswalker');
  });

  it('reads that filter the way the card means it', () => {
    const f = 'non-Avatar creature or planeswalker';
    expect(matchesFilter({ typeLine: 'Creature — Human Wizard' }, f)).toBe(true);
    expect(matchesFilter({ typeLine: 'Legendary Planeswalker — Liliana' }, f)).toBe(true);
    // The exclusion the card is printed for: the Overlord itself is an Avatar.
    expect(matchesFilter({ typeLine: 'Enchantment Creature — Avatar Horror' }, f)).toBe(false);
    expect(matchesFilter({ typeLine: 'Artifact' }, f)).toBe(false);
  });

  it('handles the "nonland" spelling too, and keeps the rest of the filter', () => {
    expect(matchesFilter({ typeLine: 'Basic Land — Swamp' }, 'nonland permanent')).toBe(false);
    expect(matchesFilter({ typeLine: 'Creature — Zombie' }, 'nonland permanent')).toBe(true);
    expect(matchesFilter({ typeLine: 'Creature — Human' }, 'non-Human creature')).toBe(false);
  });

  it('leaves an unfiltered recursion unrestricted — Eternal Witness', () => {
    expect(recursionHandFilter('When this creature enters, you may return target card from your graveyard to your hand.')).toBeNull();
  });
});

describe('O2 — routing: the scripted rung refuses what it can only half-serve', () => {
  const wrapper = (card, ability) => ({
    isTrigger: true, name: `${card.name} Trigger`, typeLine: 'Trigger',
    originalCard: card, ability, rulesText: ability?.effectText || card.rulesText
  });

  it('does NOT claim the Overlord — the mill would be dropped', () => {
    const t = triggerOf(overlord);
    expect(matchEffect(wrapper(overlord, t))).toBeNull();
  });

  it('still claims a bare recursion — Eternal Witness', () => {
    const witness = {
      instanceId: 'p_ew', owner: 'player', name: 'Eternal Witness',
      typeLine: 'Creature — Human Shaman', counters: {},
      rulesText: 'When this creature enters, you may return target card from your graveyard to your hand.'
    };
    const t = compileAbilities(witness).find(a => (a.trigger || '').includes('enters'));
    expect(matchEffect(wrapper(witness, t))?.id).toBe('recursion-to-hand');
  });

  // The refusal is narrow ON PURPOSE: only a sibling an emitter would actually
  // produce mutations for counts. A card whose rider is merely unreadable keeps
  // the rung it has.
  it('keeps the rung it has today — Golbez, Crystal Collector', () => {
    const card = {
      instanceId: 'p_x', owner: 'player', name: 'Golbez, Crystal Collector',
      typeLine: 'Legendary Creature — Human Wizard', counters: {},
      rulesText: 'At the beginning of your end step, if you control four or more artifacts, return target creature card from your graveyard to your hand. Then if you control eight or more artifacts, each opponent loses life equal to that card\'s power.'
    };
    const t = compileAbilities(card).find(a => a.kind === 'triggered');
    expect(matchEffect(wrapper(card, t))?.id).toBe('recursion-to-hand');
  });

  it('refuses Spit Flame — "return THIS card" is not a filter', () => {
    // This assertion INVERTED during the whole-diff review, and the inversion
    // is the finding. O1's filter rewrite made `recursionHandFilter` return the
    // printed word verbatim, so a self-return yielded the filter "this", which
    // matches nothing — the entry claimed the clause and offered an empty
    // picker. Before 0.7.7 it offered the WHOLE graveyard, which at least let a
    // player pick the right card by hand; neither is the printed effect, which
    // returns one specific card. Rule 9: refuse, and let a rung that reads the
    // clause have it. Metalwork Colossus is the same shape and sacrifices two
    // artifacts to activate, which is what made the empty picker expensive.
    const card = {
      instanceId: 'p_sf', owner: 'player', name: 'Spit Flame', typeLine: 'Instant', counters: {},
      rulesText: 'Spit Flame deals 4 damage to target creature.\nWhenever a Dragon you control enters, you may pay {R}. If you do, return this card from your graveyard to your hand.'
    };
    const t = compileAbilities(card).find(a => a.kind === 'triggered');
    expect(matchEffect(wrapper(card, t))).toBeNull();
  });

  it('serves a Dragon-or-Ugin filter, which no type line spells that way', () => {
    // Haven of the Spirit Dragon, the review's most expensive finding. O1's
    // `or` widening made the entry claim "Return target Dragon creature card or
    // Ugin planeswalker card", but `matchesFilter` substring-tested the phrase
    // and no type line reads "Dragon creature" — it reads "Creature — Dragon".
    // The entry claimed, found nothing, and the land had ALREADY been
    // sacrificed to pay for the ability. A multi-word type phrase is now a
    // conjunction of its words.
    const f = 'dragon creature or ugin planeswalker';
    expect(matchesFilter({ typeLine: 'Creature — Dragon' }, f)).toBe(true);
    expect(matchesFilter({ typeLine: 'Legendary Planeswalker — Ugin' }, f)).toBe(true);
    expect(matchesFilter({ typeLine: 'Creature — Bear' }, f)).toBe(false);
    expect(matchesFilter({ typeLine: 'Artifact' }, f)).toBe(false);
  });

  it('judges a negated colour by the colour, not by the type line', () => {
    // "nonblack" names nothing a type line mentions, which once made the
    // negation trivially true — a BLACK creature matching "nonblack". The
    // colour is read from the card (CR 105.2).
    const praetor = manaCost => ({ typeLine: 'Legendary Creature — Phyrexian Praetor', manaCost });
    expect(matchesFilter(praetor('{5}{B}{B}'), 'nonblack creature')).toBe(false);
    expect(matchesFilter(praetor('{5}{G}{G}'), 'nonblack creature')).toBe(true);
    expect(matchesFilter({ typeLine: 'Artifact', manaCost: '{1}' }, 'nonblack creature')).toBe(false);
    // … and what this function cannot see still refuses.
    expect(matchesFilter(praetor('{5}{G}{G}'), 'nonattacking creature')).toBe(false);
    // The type negations it CAN judge are untouched.
    expect(matchesFilter({ typeLine: 'Basic Land — Swamp' }, 'nonland permanent')).toBe(false);
    expect(matchesFilter({ typeLine: 'Creature — Zombie' }, 'nonland permanent')).toBe(true);
  });
});

describe('O3 — the may-gate rung is the one that serves it', () => {
  it('accepts the shape, with the mill as pre and the return as the may', () => {
    const shape = soleMayGateShape(triggerOf(overlord));
    expect(shape).toBeTruthy();
    expect(shape.pre.map(e => e.kind)).toEqual(['mill']);
    expect(shape.may.map(e => e.kind)).toEqual(['regrowth']);
  });

  it('emits the mill as preMutations, so the pick sees the enlarged graveyard', () => {
    const shape = soleMayGateShape(triggerOf(overlord));
    expect(toMutations({ effects: shape.pre })).toEqual([
      { type: 'MILL', controller: 'player', amount: 4 }
    ]);
  });

  it('does NOT try to emit the may — that is the picker\'s job', () => {
    const shape = soleMayGateShape(triggerOf(overlord));
    // The 0.7.1 Q6b trap: an atom the parser knows and the emitter does not.
    // The rung must route it, never emit it, and this asserts the emitter has
    // stayed empty rather than silently growing a half-implementation.
    expect(toMutations({ effects: shape.may })).toEqual([]);
    expect(MAY_GATE_PICKER_KINDS).toContain('regrowth');
  });

  it('refuses a may-half carrying TWO pickers — one prompt, one picker', () => {
    const twoPickers = {
      effects: [
        { kind: 'regrowth', filter: 'creature', optional: true },
        { kind: 'regrowth', filter: 'land', optional: true }
      ]
    };
    expect(soleMayGateShape(twoPickers)).toBeNull();
  });

  it('still refuses a picker kind in the MANDATORY pre half', () => {
    // `pre` goes through toMutations, which has no picker to open — accepting
    // one there is the silent drop this whole fix exists to close.
    const preRegrowth = {
      effects: [
        { kind: 'regrowth', filter: 'creature' },
        { kind: 'draw', amount: 1, optional: true }
      ]
    };
    expect(soleMayGateShape(preRegrowth)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 0.7.7 whole-diff review — the guard belonged in BOTH recursion entries.
//
// O2 wired `dropsAnEmittingSibling` into `recursion-to-hand` only, and the
// commit claimed the affected population was six cards whose siblings were all
// `unparsed` or `conditional`. Measured over the corpus it is ten, and TWO have
// EMITTING siblings — the same defect as Overlord of the Balemurk, one rung
// over. Both were still resolving through `reanimate` with their mill dropped.

describe('O2b — the reanimate entry refuses a half-served clause too', () => {
  const spell = (name, rulesText) => ({
    instanceId: `p_${name.replace(/\W/g, '')}`, owner: 'player', name,
    typeLine: 'Sorcery', rulesText, counters: {}
  });

  it('refuses Incarnation Technique — the mill five was being dropped', () => {
    // "Mill five cards, then return a creature card from your graveyard to the
    // battlefield." Structurally identical to the Overlord.
    expect(matchEffect(spell('Incarnation Technique',
      'Mill five cards, then return a creature card from your graveyard to the battlefield.\nCasualty 2'))).toBeNull();
  });

  it('refuses Extract from Darkness — and its recursion does not even parse', () => {
    // The anchor that makes this one work: "Put a creature card from a
    // graveyard onto the battlefield under your control" has no `target`, so it
    // compiles to `unparsed` and there is no atom to hang the guard on. The
    // entry matches on TEXT, so the guard has to as well, or the two mills
    // printed beside it go on being silently dropped.
    expect(matchEffect(spell('Extract from Darkness',
      'Each player mills two cards. Put a creature card from a graveyard onto the battlefield under your control.'))).toBeNull();
  });

  it('leaves a CLEAN reanimator exactly where it was', () => {
    ['Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to its mana value.',
      'Return target creature card from your graveyard to the battlefield.'
    ].forEach(text => {
      expect(matchEffect(spell('R', text))?.id).toBe('reanimate');
    });
  });

  it('does not read a "condition not met" line as a dropped sibling', () => {
    // Golbez, Crystal Collector's whole clause is `conditional{then:[regrowth]}`
    // — one effect, WRAPPED, not a recursion with a sibling. The first cut of
    // this guard probed with live state, saw the conditional's "condition not
    // met" LOG_MESSAGE, and refused a card that has always resolved here
    // correctly. Found by a corpus-wide routing sweep against v0.7.6, not by
    // the suite, which is why the sweep is worth running on any routing change.
    const golbez = {
      instanceId: 'p_g', owner: 'player', name: 'Golbez, Crystal Collector',
      typeLine: 'Legendary Creature — Human Wizard', counters: {},
      rulesText: 'At the beginning of your end step, if you control four or more artifacts, return target creature card from your graveyard to your hand. Then if you control eight or more artifacts, each opponent loses life equal to that card\'s power.'
    };
    const t = compileAbilities(golbez).find(a => a.kind === 'triggered');
    expect(matchEffect({
      isTrigger: true, name: 'Golbez Trigger', typeLine: 'Trigger',
      originalCard: golbez, ability: t, rulesText: t?.effectText || golbez.rulesText
    })?.id).toBe('recursion-to-hand');
  });
});
