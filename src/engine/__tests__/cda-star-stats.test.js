// Star P/T characteristic-defining abilities (CR 604.3).
//
// Reported live (scenarios/cultivator-colossus-loop.json): a Cultivator
// Colossus died to the SBA the moment it was on the battlefield —
// '[SBA] "Cultivator Colossus" has toughness 0 and dies.' — because
// toNumber('*') is 0 and nothing anywhere consulted the CDA sentence.
//
// The layer decision, made once: a readable CDA supplies the real base via
// computeStatics; a star whose CDA the engine CANNOT read gets 0/1-style
// stats — against CR 208.2b (a star with no ability is 0), because that rule
// is about an ability that doesn't exist, not one the engine merely cannot
// read, and rule 9 forbids confidently destroying a permanent over a value
// the engine invented.
//
// Every fixture below is real oracle text (§6), not paraphrase.
//
// 0.7.19 — the `count` DESCRIPTOR SHAPE below changed, and only the shape.
// parseCdaCount's private `{ scope: 'in your graveyard' }` string was merged
// into the engine's one count vocabulary (statics.js `parseCountPhrase`),
// which the "where X is …" resolver in abilities.js calls too, and which
// separates the ZONE from WHOSE it is so that a scope the CDA never prints
// ("their graveyard", sized by whoever an effect addresses) is expressible in
// the same list. Every card below reads the same number it always did; the
// assertions were re-pinned rather than relaxed, and the refusals they guard
// (Tarmogoyf's card types) are pinned in the sibling describe block.

import { describe, it, expect } from 'vitest';
import { computeStatics, staticsFor, parseCdaStats, effectiveStats } from '../statics';
import { runStateBasedActions } from '../sba';
import { applyMutations } from '../mutations';
import { compileAbilities } from '../abilities';
import { getStats } from '../../services/rules';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Creature — Elf',
  manaCost: over.manaCost ?? '{G}',
  cmc: over.cmc ?? 1,
  power: over.power ?? '1',
  toughness: over.toughness ?? '1',
  rulesText: over.rulesText ?? '',
  counters: over.counters ?? {},
  tapped: false,
  summoningSickness: false,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

const forest = (id) => card('Forest', {
  instanceId: id, typeLine: 'Basic Land — Forest', power: null, toughness: null,
  rulesText: '({T}: Add {G}.)'
});
const swamp = (id) => card('Swamp', {
  instanceId: id, typeLine: 'Basic Land — Swamp', power: null, toughness: null,
  rulesText: '({T}: Add {B}.)'
});

// Real oracle texts (verified against Scryfall / the e9a fixture).
const colossus = (over = {}) => card('Cultivator Colossus', {
  instanceId: 'col1', typeLine: 'Creature — Plant', power: '*', toughness: '*',
  rulesText: "Trample\nCultivator Colossus's power and toughness are each equal to the number of lands you control.\nWhen this creature enters, you may put a land card from your hand onto the battlefield tapped. If you do, draw a card and repeat this process.",
  ...over
});
const tarmogoyf = (over = {}) => card('Tarmogoyf', {
  instanceId: 'goyf1', typeLine: 'Creature — Lhurgoyf', power: '*', toughness: '1+*',
  rulesText: "Tarmogoyf's power is equal to the number of different mana values among cards in all graveyards and its toughness is equal to that number plus 1.",
  ...over
});

// (EDHREC cluster 180 reads Tarmogoyf's real count, edhrec-statics-180; the
// unreadable example is a count still outside the vocabulary.)
describe('parseCdaStats — the readable shapes', () => {
  it('reads "each equal to the number of lands you control" (Cultivator Colossus)', () => {
    const cda = parseCdaStats(colossus());
    expect(cda).toMatchObject({
      readable: true, powerOnly: false, toughnessPlus: 0,
      count: { zone: 'battlefield', of: 'you', filter: 'lands' }
    });
  });

  it('reads a subtype count (Nightmare: "the number of Swamps you control")', () => {
    const cda = parseCdaStats(card('Nightmare', {
      typeLine: 'Creature — Nightmare Horse', power: '*', toughness: '*',
      rulesText: "Flying\nNightmare's power and toughness are each equal to the number of Swamps you control."
    }));
    expect(cda).toMatchObject({ readable: true, count: { zone: 'battlefield', of: 'you', filter: 'swamps' } });
  });

  it('reads "<type> cards in your graveyard" (Boneyard Wurm)', () => {
    const cda = parseCdaStats(card('Boneyard Wurm', {
      typeLine: 'Creature — Wurm', power: '*', toughness: '*',
      rulesText: "Boneyard Wurm's power and toughness are each equal to the number of creature cards in your graveyard."
    }));
    expect(cda).toMatchObject({ readable: true, count: { zone: 'graveyard', of: 'you', filter: 'creature' } });
  });

  it('reads the SHORT self-name legendaries use (Kagemaro, First to Suffer)', () => {
    const cda = parseCdaStats(card('Kagemaro, First to Suffer', {
      typeLine: 'Legendary Creature — Demon Spirit', power: '*', toughness: '*',
      rulesText: "Kagemaro's power and toughness are each equal to the number of cards in your hand.\n{B}, Sacrifice Kagemaro: All creatures get -X/-X until end of turn, where X is the number of cards in your hand."
    }));
    expect(cda).toMatchObject({ readable: true, count: { zone: 'hand', of: 'you', filter: null } });
  });

  it('reads "in all graveyards" (Mortivore)', () => {
    const cda = parseCdaStats(card('Mortivore', {
      typeLine: 'Creature — Lhurgoyf', power: '*', toughness: '*',
      rulesText: "Mortivore's power and toughness are each equal to the number of creature cards in all graveyards.\n{B}: Regenerate Mortivore."
    }));
    expect(cda).toMatchObject({ readable: true, count: { zone: 'graveyard', of: 'all', filter: 'creature' } });
  });

  it('reads the split shape with "that number plus 1" (Lhurgoyf)', () => {
    const cda = parseCdaStats(card('Lhurgoyf', {
      typeLine: 'Creature — Lhurgoyf', power: '*', toughness: '1+*',
      rulesText: "Lhurgoyf's power is equal to the number of creature cards in all graveyards and its toughness is equal to that number plus 1."
    }));
    expect(cda).toMatchObject({
      readable: true, toughnessPlus: 1,
      count: { zone: 'graveyard', of: 'all', filter: 'creature' }
    });
  });

  it('reads "each equal to your life total" (Serra Avatar)', () => {
    const cda = parseCdaStats(card('Serra Avatar', {
      typeLine: 'Creature — Avatar', power: '*', toughness: '*',
      rulesText: "Serra Avatar's power and toughness are each equal to your life total.\nWhen Serra Avatar is put into a graveyard from anywhere, shuffle it into its owner's library."
    }));
    expect(cda).toMatchObject({ readable: true, count: { metric: 'lifeTotal' } });
  });

  it('reads a power-only definition, leaving printed toughness alone (Soulsurge Elemental)', () => {
    const cda = parseCdaStats(card('Soulsurge Elemental', {
      typeLine: 'Creature — Elemental', power: '*', toughness: '1',
      rulesText: "First strike\nSoulsurge Elemental's power is equal to the number of creatures on the battlefield."
    }));
    expect(cda).toMatchObject({
      readable: true, powerOnly: true,
      count: { zone: 'battlefield', of: 'all', filter: 'creatures' }
    });
  });

  // Architecture rule 12: match BOTH oracle templatings. No star card has been
  // rewritten to "This creature's …" yet, but triggers already were ("When
  // this creature enters" on the Colossus), so the subject form is a matter of
  // time. Synthetic subject swap of the Colossus line, deliberately.
  it('reads the 2024-style "This creature\'s …" self-reference', () => {
    const cda = parseCdaStats(card('Future Reword', {
      power: '*', toughness: '*',
      rulesText: "This creature's power and toughness are each equal to the number of lands you control."
    }));
    expect(cda).toMatchObject({ readable: true, count: { zone: 'battlefield', of: 'you', filter: 'lands' } });
  });
});

describe('parseCdaStats — refusal discipline', () => {
  it('refuses a count outside the vocabulary (Tarmogoyf\'s card types)', () => {
    const cda = parseCdaStats(tarmogoyf());
    expect(cda).toMatchObject({ readable: false });
  });

  // EDHREC cluster 372 — a compound count is read as the SUM of two counts
  // the vocabulary reads on their own (Abomination of Llanowar; Multani's
  // lands and land cards); a half outside it still refuses the whole.
  it('reads a compound count (Multani\'s "… plus the number of …") as the sum of both halves', () => {
    const cda = parseCdaStats(card("Multani, Yavimaya's Avatar", {
      typeLine: 'Legendary Creature — Elemental Avatar', power: '*', toughness: '*',
      rulesText: "Reach, trample\nMultani, Yavimaya's Avatar's power and toughness are each equal to the number of lands you control plus the number of land cards in your graveyard.\n{1}{G}, Return two lands you control to their owner's hand: Return Multani from your graveyard to your hand."
    }));
    expect(cda).toMatchObject({ readable: true, count: { metric: 'sum' } });
    const half = parseCdaStats(card('Compound Probe', {
      typeLine: 'Creature — Elemental', power: '*', toughness: '*',
      rulesText: "Compound Probe's power and toughness are each equal to the number of lands you control plus the number of card types among cards in all graveyards."
    }));
    expect(half).toMatchObject({ readable: false });
  });

  it('returns null for a non-star creature, whatever its text says', () => {
    // Guard, not a fixture: no printed card pairs numeric P/T with a CDA, and
    // the star gate is what guarantees the layer can never override one.
    expect(parseCdaStats(card('Grizzly Bears', {
      power: '2', toughness: '2',
      rulesText: "Grizzly Bears's power and toughness are each equal to the number of lands you control."
    }))).toBeNull();
  });

  it('returns null for a star stub with no rules text at all', () => {
    expect(parseCdaStats(card('Stub', { power: '*', toughness: '*', rulesText: '' }))).toBeNull();
  });
});

describe('getStats — star bases', () => {
  it('an unreadable or unscanned star reads 0/1-style, not 0/0', () => {
    expect(getStats(colossus())).toEqual({ power: 0, toughness: 1 });
    expect(getStats(tarmogoyf())).toEqual({ power: 0, toughness: 1 });
  });

  it('a statics-provided base replaces the star; counters stack on top', () => {
    const c = colossus({ counters: { '+1/+1': 1 } });
    expect(getStats(c, { basePower: 3, baseToughness: 3 })).toEqual({ power: 4, toughness: 4 });
  });

  it('anthem deltas apply on top of a CDA base (layer order)', () => {
    expect(getStats(colossus(), { basePower: 2, baseToughness: 2, powerDelta: 1, toughnessDelta: 1 }))
      .toEqual({ power: 3, toughness: 3 });
  });

  it('printed numeric stats are untouched by the star handling', () => {
    expect(getStats(card('Grizzly Bears', { power: '2', toughness: '2' })))
      .toEqual({ power: 2, toughness: 2 });
  });
});

describe('computeStatics — CDA bases', () => {
  it('counts lands the CONTROLLER controls, not the opponent\'s', () => {
    const state = baseState({
      playerBattlefield: [colossus(), forest('f1'), forest('f2'), swamp('s1')],
      aiBattlefield: [forest('af1')]
    });
    const rec = staticsFor(computeStatics(state), colossus());
    expect(rec.basePower).toBe(3);
    expect(rec.baseToughness).toBe(3);
  });

  it('counts creature cards in your graveyard (Boneyard Wurm)', () => {
    const wurm = card('Boneyard Wurm', {
      instanceId: 'w1', typeLine: 'Creature — Wurm', power: '*', toughness: '*',
      rulesText: "Boneyard Wurm's power and toughness are each equal to the number of creature cards in your graveyard."
    });
    const state = baseState({
      playerBattlefield: [wurm],
      playerGraveyard: [card('Grizzly Bears', { instanceId: 'g1' }),
        card('Llanowar Elves', { instanceId: 'g2' }),
        card('Shock', { instanceId: 'g3', typeLine: 'Instant', power: null, toughness: null })],
      aiGraveyard: [card('Goblin Guide', { instanceId: 'g4', typeLine: 'Creature — Goblin Scout' })]
    });
    const rec = staticsFor(computeStatics(state), wurm);
    expect(rec.basePower).toBe(2); // own graveyard only, creatures only
    expect(rec.baseToughness).toBe(2);
  });

  it('the split shape adds toughnessPlus (Lhurgoyf is N/N+1)', () => {
    const goyf = card('Lhurgoyf', {
      instanceId: 'l1', typeLine: 'Creature — Lhurgoyf', power: '*', toughness: '1+*',
      rulesText: "Lhurgoyf's power is equal to the number of creature cards in all graveyards and its toughness is equal to that number plus 1."
    });
    const state = baseState({
      playerBattlefield: [goyf],
      playerGraveyard: [card('Grizzly Bears', { instanceId: 'g1' })],
      aiGraveyard: [card('Goblin Guide', { instanceId: 'g2', typeLine: 'Creature — Goblin Scout' })]
    });
    const rec = staticsFor(computeStatics(state), goyf);
    expect(rec.basePower).toBe(2);
    expect(rec.baseToughness).toBe(3);
  });

  it('a power-only CDA leaves the printed toughness in force', () => {
    const elemental = card('Soulsurge Elemental', {
      instanceId: 'se1', typeLine: 'Creature — Elemental', power: '*', toughness: '1',
      rulesText: "First strike\nSoulsurge Elemental's power is equal to the number of creatures on the battlefield."
    });
    const state = baseState({
      playerBattlefield: [elemental, card('Grizzly Bears', { instanceId: 'b1' })],
      aiBattlefield: [card('Goblin Guide', { instanceId: 'b2', typeLine: 'Creature — Goblin Scout' })]
    });
    const rec = staticsFor(computeStatics(state), elemental);
    expect(rec.basePower).toBe(3); // both battlefields, itself included
    expect(rec.baseToughness).toBeUndefined();
    expect(getStats(elemental, rec)).toEqual({ power: 3, toughness: 1 });
  });

  it('life total as the count (Serra Avatar)', () => {
    const avatar = card('Serra Avatar', {
      instanceId: 'sa1', typeLine: 'Creature — Avatar', power: '*', toughness: '*',
      rulesText: "Serra Avatar's power and toughness are each equal to your life total."
    });
    const state = baseState({ playerBattlefield: [avatar], playerLife: 23 });
    const rec = staticsFor(computeStatics(state), avatar);
    expect(rec.basePower).toBe(23);
    expect(rec.baseToughness).toBe(23);
  });

  it('an unreadable CDA stamps NO base (Tarmogoyf)', () => {
    const state = baseState({ playerBattlefield: [tarmogoyf()] });
    const rec = staticsFor(computeStatics(state), tarmogoyf());
    expect(rec.basePower).toBeUndefined();
    expect(rec.baseToughness).toBeUndefined();
  });
});

describe('runStateBasedActions — the reported bug', () => {
  it('Cultivator Colossus with a land in play SURVIVES the SBA', () => {
    const state = baseState({ playerBattlefield: [colossus(), forest('f1')] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield.some(c => c.instanceId === 'col1')).toBe(true);
    expect(next.logHistory.some(l => /\[SBA\]/.test(l))).toBe(false);
  });

  it('Cultivator Colossus with ZERO lands genuinely is 0/0 and dies (CR 704.5f)', () => {
    const state = baseState({ playerBattlefield: [colossus()] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield).toHaveLength(0);
    expect(next.playerGraveyard.some(c => c.instanceId === 'col1')).toBe(true);
    expect(next.logHistory.some(l => /\[SBA\].*toughness 0/.test(l))).toBe(true);
  });

  it('an UNREADABLE CDA survives 0/1-style rather than dying to an invented 0', () => {
    const state = baseState({ playerBattlefield: [tarmogoyf()] });
    const next = runStateBasedActions(state);
    expect(next.playerBattlefield.some(c => c.instanceId === 'goyf1')).toBe(true);
    expect(next.logHistory.some(l => /\[SBA\]/.test(l))).toBe(false);
  });

  it('the SBA reads statics now: an anthem\'s toughness keeps a countered creature alive', () => {
    // 2/2 with two -1/-1 counters under a +1/+1 anthem is a living 1/1. The
    // fixed-point loop's own comment always promised this ("an SBA death can
    // drop an anthem's power, flipping another creature to lethal"), but the
    // stats read never consulted the statics layer until the CDA work forced
    // the question.
    const anthem = card('Glorious Anthem', {
      instanceId: 'a1', typeLine: 'Enchantment', power: null, toughness: null,
      rulesText: 'Creatures you control get +1/+1.'
    });
    const bear = card('Grizzly Bears', {
      instanceId: 'b1', power: '2', toughness: '2', counters: { '-1/-1': 2 }
    });
    const next = runStateBasedActions(baseState({ playerBattlefield: [anthem, bear] }));
    expect(next.playerBattlefield.some(c => c.instanceId === 'b1')).toBe(true);
  });
});

describe('non-combat damage reads the CDA toughness', () => {
  it('a 2-damage hit marks a 3-land Colossus; a 3-damage hit kills it', () => {
    const survives = applyMutations(
      baseState({ playerBattlefield: [colossus(), forest('f1'), forest('f2'), swamp('s1')] }),
      [{ type: 'DAMAGE_CREATURE', cardId: 'col1', amount: 2, sourceName: 'Terror of the Peaks' }],
      'ai', {});
    const col = survives.playerBattlefield.find(c => c.instanceId === 'col1');
    expect(col).toBeDefined();
    expect(col.damageMarked).toBe(2);

    const dies = applyMutations(
      baseState({ playerBattlefield: [colossus(), forest('f1'), forest('f2'), swamp('s1')] }),
      [{ type: 'DAMAGE_CREATURE', cardId: 'col1', amount: 3, sourceName: 'Terror of the Peaks' }],
      'ai', {});
    expect(dies.playerBattlefield.some(c => c.instanceId === 'col1')).toBe(false);
    expect(dies.playerGraveyard.some(c => c.instanceId === 'col1')).toBe(true);
  });
});

describe('effectiveStats — the one-card convenience', () => {
  it('sees CDA bases and anthem deltas together', () => {
    const anthem = card('Glorious Anthem', {
      instanceId: 'a1', typeLine: 'Enchantment', power: null, toughness: null,
      rulesText: 'Creatures you control get +1/+1.'
    });
    const state = baseState({ playerBattlefield: [colossus(), anthem, forest('f1'), forest('f2')] });
    expect(effectiveStats(state, colossus())).toEqual({ power: 3, toughness: 3 });
  });
});

describe('the compiler files a readable CDA under statics.js', () => {
  it('Cultivator Colossus\' CDA clause compiles as kind static, exactly', () => {
    const abilities = compileAbilities(colossus());
    const cdaClause = abilities.find(a => /power and toughness/.test(a.raw));
    expect(cdaClause).toBeDefined();
    expect(cdaClause.kind).toBe('static');
    expect(cdaClause.confidence).toBe('exact');
    // The ETB trigger is untouched by the claim
    expect(abilities.some(a => a.kind === 'triggered')).toBe(true);
  });

  it('Tarmogoyf\'s CDA stays UNPARSED — the report must keep refusing it', () => {
    const abilities = compileAbilities(tarmogoyf());
    const cdaClause = abilities.find(a => /power is equal to/.test(a.raw));
    expect(cdaClause).toBeDefined();
    expect(cdaClause.kind).not.toBe('static');
    expect((cdaClause.effects || []).some(e => e.kind === 'unparsed')).toBe(true);
  });
});
