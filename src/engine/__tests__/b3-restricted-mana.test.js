// 0.5.0 B3 — "Spend this mana only to …".
//
// Found by measurement rather than by a player, which is what made it the
// worst kind of bug. Cavern of Souls was offering ALL FIVE COLOURS at cost 0
// with no restriction, because nothing in the codebase had ever read the
// sentence — a grep for "spend this mana only" returned nothing. It was a
// five-colour land that paid for anything: the Ruinous Ultimatum failure
// again, and unlike a card that does nothing, nobody playing it would notice.
//
// Architecture rule 6a governs this file: solveManaPayment owns both halves of
// a payment, and the last bug here passed nine tests because every one of them
// asked only whether a cost COULD be paid. So these assert what is refused,
// not just what is allowed.

import { describe, it, expect } from 'vitest';
import {
  parseManaRestriction, manaRestrictionAllows, getManaProduction,
  solveManaPayment, parseManaCost
} from '../../services/rules';

const CAVERN = 'As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can\'t be countered.';
const HALFLING = '{T}: Add {G}.\n{T}: Add one mana of any color. Spend this mana only to cast a legendary spell. If that spell is a legendary creature spell, it can\'t be countered.';

const cavern = (chosenType = 'Elf') => ({
  instanceId: 'L_cavern', name: 'Cavern of Souls', typeLine: 'Land',
  rulesText: CAVERN, chosenType, counters: {}, tapped: false, owner: 'player'
});

const halfling = () => ({
  instanceId: 'C_half', name: 'Delighted Halfling', typeLine: 'Creature — Halfling Citizen',
  rulesText: HALFLING, counters: {}, tapped: false, summoningSickness: false, owner: 'player'
});

const spell = (name, typeLine, manaCost = '{1}{G}') => ({ name, typeLine, manaCost });

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

describe('reading the sentence', () => {
  it('reads Cavern\'s restriction, including "of the chosen type"', () => {
    const r = parseManaRestriction(CAVERN);
    expect(r).toMatchObject({ chosenType: true, types: ['creature'] });
  });

  it('reads Delighted Halfling\'s', () => {
    expect(parseManaRestriction(HALFLING)).toMatchObject({ legendary: true });
  });

  it('is null for ordinary mana text', () => {
    expect(parseManaRestriction('{T}: Add {G}.')).toBeNull();
  });

  it('marks a restriction it cannot express as UNREADABLE, not as absent', () => {
    // The whole bug being fixed was an unread restriction becoming no
    // restriction. Anything this cannot parse must refuse the mana instead.
    const r = parseManaRestriction('{T}: Add {U}. Spend this mana only to cast spells with flashback.');
    expect(r.unreadable).toBe(true);
    expect(manaRestrictionAllows(r, spell('X', 'Instant'))).toBe(false);
  });
});

describe('the predicate', () => {
  it('allows a creature of the chosen type', () => {
    const r = parseManaRestriction(CAVERN);
    expect(manaRestrictionAllows(r, spell('Llanowar Elves', 'Creature — Elf Druid'), cavern('Elf'))).toBe(true);
  });

  it('refuses a creature of the WRONG type', () => {
    const r = parseManaRestriction(CAVERN);
    expect(manaRestrictionAllows(r, spell('Grizzly Bears', 'Creature — Bear'), cavern('Elf'))).toBe(false);
  });

  it('refuses a non-creature entirely', () => {
    const r = parseManaRestriction(CAVERN);
    expect(manaRestrictionAllows(r, spell('Counterspell', 'Instant', '{U}{U}'), cavern('Elf'))).toBe(false);
  });

  it('refuses when there is NO spell to check against', () => {
    // The safe direction: refusing can only make a payment fail, allowing lets
    // a spell be cast that could not legally be paid for.
    expect(manaRestrictionAllows(parseManaRestriction(CAVERN), null, cavern('Elf'))).toBe(false);
  });

  it('handles legendary', () => {
    const r = parseManaRestriction(HALFLING);
    expect(manaRestrictionAllows(r, spell('Lathril', 'Legendary Creature — Elf Noble'), halfling())).toBe(true);
    expect(manaRestrictionAllows(r, spell('Bears', 'Creature — Bear'), halfling())).toBe(false);
  });
});

describe('getManaProduction tags the option', () => {
  it('leaves the unrestricted {C} alone and restricts the colours', () => {
    const opts = getManaProduction(cavern()).options;
    const colourless = opts.find(o => o.bundle.C === 1);
    const green = opts.find(o => o.bundle.G === 1);
    expect(colourless.restriction).toBeUndefined();
    expect(green.restriction).toMatchObject({ chosenType: true });
  });
});

describe('the solver — what it REFUSES, which is the half that shipped broken', () => {
  const sources = () => [cavern('Elf')];

  it('will not pay for a non-creature with Cavern\'s restricted mana', () => {
    // This is the reported over-claim: it used to succeed.
    const res = solveManaPayment(parseManaCost('{U}'), emptyPool(), sources(), 0, {
      battlefield: sources(), spell: spell('Counterspell', 'Instant', '{U}')
    });
    expect(res.ok).toBe(false);
  });

  it('will not pay for a creature of the wrong type', () => {
    const res = solveManaPayment(parseManaCost('{G}'), emptyPool(), sources(), 0, {
      battlefield: sources(), spell: spell('Grizzly Bears', 'Creature — Bear', '{G}')
    });
    expect(res.ok).toBe(false);
  });

  it('DOES pay for a creature of the chosen type', () => {
    const res = solveManaPayment(parseManaCost('{G}'), emptyPool(), sources(), 0, {
      battlefield: sources(), spell: spell('Llanowar Elves', 'Creature — Elf Druid', '{G}')
    });
    expect(res.ok).toBe(true);
    // Rule 6a: assert the POOL, not just `ok`. The last bug here passed nine
    // tests that all stopped at `ok`.
    expect(res.tapPlan.map(t => t.name)).toEqual(['Cavern of Souls']);
  });

  it('still pays colourless for anything — that ability has no restriction', () => {
    const res = solveManaPayment(parseManaCost('{1}'), emptyPool(), sources(), 0, {
      battlefield: sources(), spell: spell('Counterspell', 'Instant', '{U}')
    });
    expect(res.ok).toBe(true);
  });

  it('refuses restricted mana when the caller names no spell at all', () => {
    const res = solveManaPayment(parseManaCost('{G}'), emptyPool(), sources(), 0, {
      battlefield: sources()
    });
    expect(res.ok).toBe(false);
  });

  it('leaves an ordinary land completely unaffected', () => {
    const forest = { instanceId: 'F', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', counters: {}, tapped: false };
    const res = solveManaPayment(parseManaCost('{G}'), emptyPool(), [forest], 0, { battlefield: [forest] });
    expect(res.ok).toBe(true);
  });
});

describe('0.5.1 — restriction phrasings beyond "only to cast" refuse rather than vanish', () => {
  // Real Scryfall text. Before this, both parsed as NO restriction — the
  // exact pre-B3 bug class: an unread qualifier widening instead of
  // narrowing. The first two are read now (engine/manaSpend.js).
  it('an unknown use ("only to cast the last card exiled with this artifact") is a restriction, not a free-for-all', () => {
    const r = parseManaRestriction('{T}: Add {C}{C}. Spend this mana only to cast the last card exiled with this artifact.');
    expect(r).not.toBeNull();
    expect(r.unreadable).toBe(true);
    expect(manaRestrictionAllows(r, { typeLine: 'Sorcery' }, {})).toBe(false);
  });

  it('Rosheen Meanderer ("only on costs that contain {X}") pays for those and for nothing else', () => {
    const r = parseManaRestriction('{T}: Add {C}{C}. Spend this mana only on costs that contain {X}.');
    expect(manaRestrictionAllows(r, { typeLine: 'Sorcery', manaCost: '{X}{R}' }, {}, { costHasX: true })).toBe(true);
    expect(manaRestrictionAllows(r, { typeLine: 'Sorcery' }, {})).toBe(false);
  });

  it('"only to activate abilities" likewise refuses', () => {
    const r = parseManaRestriction('{T}: Add {C}. Spend this mana only to activate abilities.');
    expect(r).not.toBeNull();
    expect(manaRestrictionAllows(r, { typeLine: 'Creature — Elf' }, {})).toBe(false);
  });

  it('text with no restriction sentence still parses as null', () => {
    expect(parseManaRestriction('{T}: Add {G}.')).toBeNull();
  });
});

describe('0.5.1 — a floated restriction survives: the source tag IS the restriction', () => {
  // Review finding: the restriction rides on the source, so it holds only
  // while every solve sees the floated source and its reservation. A tapped
  // Cavern's floated mana left out of the source list counted as anonymous
  // pool mana and paid for anything.
  const floated = () => ({ ...cavern('Elf'), tapped: true, floatingFrom: { G: 1 } });

  it('floated Cavern mana cannot pay a colored pip for a non-matching spell', () => {
    const src = floated();
    const res = solveManaPayment(parseManaCost('{G}'), { ...emptyPool(), G: 1 }, [src], 0,
      { spell: spell('Opt', 'Instant'), battlefield: [src] });
    expect(res.ok).toBe(false);
  });

  it('the same float pays a creature spell of the chosen type — and the pool is CHARGED (rule 6a)', () => {
    const src = floated();
    const res = solveManaPayment(parseManaCost('{G}'), { ...emptyPool(), G: 1 }, [src], 0,
      { spell: spell('Llanowar Elves', 'Creature — Elf Druid', '{G}'), battlefield: [src] });
    expect(res.ok).toBe(true);
    expect(res.poolSpend.G).toBe(1);
  });

  it('ordinary anonymous pool mana still pays anything', () => {
    const res = solveManaPayment(parseManaCost('{G}'), { ...emptyPool(), G: 1 }, [], 0,
      { spell: spell('Opt', 'Instant') });
    expect(res.ok).toBe(true);
  });
});
