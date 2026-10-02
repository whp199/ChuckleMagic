// 0.7.19 — THE count vocabulary, and the statics that read it.
//
// Until this cluster the engine held TWO lists of countable phrases that meant
// the same thing: statics.js's CDA scopes and abilities.js's "where X is …"
// descriptors. They disagreed about which zones existed and about how a plural
// noun matches a type line, and the second disagreement was a silent FALSE
// ZERO — "Elves" singularised to "elve", which no type line carries. There is
// one list now, `parseCountPhrase`, and both rungs call it.
//
// Every oracle string below is verbatim from .scryfall-cache (the cache is
// gitignored, so the text is embedded rather than read).

import { describe, it, expect } from 'vitest';
import {
  parseCountPhrase, evaluateCount, computeStatics, effectiveStats,
  parseCdaStats, ownsStaticGrant, staticClauseServed, selfCountBoostServed
} from '../statics';
import { compileAbilities } from '../abilities';
import { wardCost } from '../targeting';
import { runStateBasedActions } from '../sba';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `cv_${name.replace(/\W/g, '')}`,
  name, typeLine,
  rulesText: over.rulesText ?? '',
  manaCost: over.manaCost ?? '',
  power: over.power ?? '2', toughness: over.toughness ?? '2',
  counters: over.counters ?? 0, tapped: over.tapped ?? false,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

// ---------------------------------------------------------------------------
// Real oracle text
// ---------------------------------------------------------------------------

const NIGHTHOWLER = "Bestow {2}{B}{B} (If you cast this card for its bestow cost, it's an Aura spell with enchant creature. It becomes a creature again if it's not attached.)\nThis creature and enchanted creature each get +X/+X, where X is the number of creature cards in all graveyards.";
const ABERRATION = "Consuming Aberration's power and toughness are each equal to the number of cards in your opponents' graveyards.\nWhenever you cast a spell, each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard.";
const CRAWLER = "Psychosis Crawler's power and toughness are each equal to the number of cards in your hand.\nWhenever you draw a card, each opponent loses 1 life.";
const GUARDIAN = 'Double strike\nWard {2} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)\nOther artifacts you control have ward {2}.\nBronze Guardian\'s power is equal to the number of artifacts you control.';
const NEMESIS = "As this creature enters, choose a player.\nSewer Nemesis's power and toughness are each equal to the number of cards in the chosen player's graveyard.\nWhenever the chosen player casts a spell, that player mills a card.";

const nighthowler = (over = {}) =>
  card('Nighthowler', 'Enchantment Creature — Horror',
    { rulesText: NIGHTHOWLER, manaCost: '{1}{B}{B}', power: '0', toughness: '0', ...over });
const aberration = (over = {}) =>
  card('Consuming Aberration', 'Creature — Horror',
    { rulesText: ABERRATION, manaCost: '{3}{U}{B}', power: '*', toughness: '*', ...over });
const crawler = (over = {}) =>
  card('Psychosis Crawler', 'Artifact Creature — Phyrexian Horror',
    { rulesText: CRAWLER, manaCost: '{5}', power: '*', toughness: '*', ...over });
const guardian = (over = {}) =>
  card('Bronze Guardian', 'Artifact Creature — Golem',
    { rulesText: GUARDIAN, manaCost: '{4}{W}', power: '*', toughness: '5', ...over });

// ---------------------------------------------------------------------------
// The parser
// ---------------------------------------------------------------------------

// (EDHREC cluster 180 reads Tarmogoyf's real count, edhrec-statics-180; the
// unreadable example is a count still outside the vocabulary.)
describe('parseCountPhrase — one closed list', () => {
  it('reads the battlefield scopes, with and without the "the number of" head', () => {
    expect(parseCountPhrase('the number of Elves you control'))
      .toMatchObject({ kind: 'count', zone: 'battlefield', of: 'you', filter: 'elves' });
    expect(parseCountPhrase('Elf on the battlefield'))
      .toMatchObject({ zone: 'battlefield', of: 'all', filter: 'elf' });
    expect(parseCountPhrase('attacking Elf you control'))
      .toMatchObject({ zone: 'battlefield', of: 'you', filter: 'elf', attacking: true });
    expect(parseCountPhrase('the number of tapped artifacts you control'))
      .toMatchObject({ zone: 'battlefield', of: 'you', filter: 'artifacts', tapped: true });
  });

  it('reads the zone scopes, including both apostrophe glyphs', () => {
    expect(parseCountPhrase('creature cards in all graveyards'))
      .toMatchObject({ zone: 'graveyard', of: 'all', filter: 'creature' });
    expect(parseCountPhrase('cards in your hand'))
      .toMatchObject({ zone: 'hand', of: 'you', filter: null });
    expect(parseCountPhrase("cards in your opponents' graveyards"))
      .toMatchObject({ zone: 'graveyard', of: 'opponent', filter: null });
    // Scryfall prints the curly one; the offline fallback prints the straight
    // one. Architecture rule 12's sibling — match both templatings, forever.
    expect(parseCountPhrase('cards in your opponents’ graveyards'))
      .toMatchObject({ zone: 'graveyard', of: 'opponent', filter: null });
    expect(parseCountPhrase('card in their graveyard'))
      .toMatchObject({ zone: 'graveyard', of: 'subject', filter: null });
    expect(parseCountPhrase("cards in the chosen player's graveyard"))
      .toMatchObject({ zone: 'graveyard', of: 'chosenPlayer', filter: null });
  });

  it('reads the two scalar metrics', () => {
    expect(parseCountPhrase('the greatest number of creatures you control that have a creature type in common'))
      .toEqual({ kind: 'count', metric: 'tribalMax' });
    expect(parseCountPhrase('your life total')).toEqual({ kind: 'count', metric: 'lifeTotal' });
  });

  // The refusals are the load-bearing half: a phrase this cannot express must
  // return null so the caller stamps and emits NOTHING, rather than counting a
  // confident zero out of words nobody read.
  it('refuses everything outside the list', () => {
    // Tarmogoyf — four-word noun, the compound where the lies live.
    expect(parseCountPhrase('the number of different mana values among cards in all graveyards')).toBeNull();
    // A qualifier this vocabulary has no reader for (a keyword is read since
    // EDHREC cluster 248: Winged Portent's "creature you control with flying").
    expect(parseCountPhrase('creatures your opponents control with power 4 or greater')).toBeNull();
    expect(parseCountPhrase('creatures your opponents control with flying')).toMatchObject({ qualifiers: [{ keyword: 'flying' }] });
    expect(parseCountPhrase("cards in the chosen player's hand")).toBeNull();
    // A qualifier outside the closed three.
    expect(parseCountPhrase('blocking Elf you control')).toBeNull();
    // A qualifier that describes nothing in the zone it is applied to.
    expect(parseCountPhrase('tapped cards in your hand')).toBeNull();
    // A conjunction is two nouns.
    expect(parseCountPhrase('artifacts and enchantments you control')).toBeNull();
    expect(parseCountPhrase('')).toBeNull();
    expect(parseCountPhrase(null)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// The evaluator
// ---------------------------------------------------------------------------

describe('evaluateCount — the one resolver', () => {
  const board = () => baseState({
    playerBattlefield: [
      card('E1', 'Creature — Elf Druid'),
      card('E2', 'Token Creature — Elf Warrior', { instanceId: 'cv_e2', attacking: true }),
      card('B1', 'Creature — Bear')
    ],
    aiBattlefield: [card('E3', 'Creature — Elf Shaman')],
    playerGraveyard: [card('G1', 'Creature — Zombie'), card('G2', 'Sorcery')],
    aiGraveyard: [card('G3', 'Creature — Elf'), card('G4', 'Instant'), card('G5', 'Land')],
    playerHand: [card('H1', 'Instant')]
  });
  const ev = (phrase, opts) => evaluateCount(parseCountPhrase(phrase), board(), 'player', opts);

  it('counts the plural nouns the old parse-time singulariser could not', () => {
    // "Elves" -> "elve" matched no type line at all before this list existed.
    expect(ev('the number of Elves you control')).toBe(2);
    expect(ev('Elf on the battlefield')).toBe(3);
  });

  it('applies the attacking qualifier', () => {
    expect(ev('attacking Elf you control')).toBe(1);
  });

  it('counts the graveyard and hand scopes from the right side', () => {
    expect(ev('creature cards in all graveyards')).toBe(2);
    expect(ev("cards in your opponents' graveyards")).toBe(3);
    expect(ev('cards in your hand')).toBe(1);
  });

  it('refuses a subject-scoped count with no addressed player, and answers with one', () => {
    // An unreadable qualifier NARROWS: without a subject this is not a small
    // number, it is no number, and the caller must emit nothing.
    expect(ev('card in their graveyard')).toBeNull();
    expect(ev('card in their graveyard', { subjectSide: 'ai' })).toBe(3);
    expect(ev('card in their graveyard', { subjectSide: 'player' })).toBe(2);
  });

  it('computes the tribal max over one battlefield', () => {
    // Elf Druid, Elf Warrior, Bear -> Elf is the biggest shared type.
    expect(ev('the greatest number of creatures you control that have a creature type in common')).toBe(2);
    const empty = parseCountPhrase('the greatest number of creatures you control that have a creature type in common');
    expect(evaluateCount(empty, baseState(), 'player')).toBe(0);
    expect(evaluateCount(empty, baseState({
      playerBattlefield: [card('Solo', 'Creature — Elf')]
    }), 'player')).toBe(1);
  });

  it('returns null rather than zero when there is no board to read', () => {
    expect(evaluateCount(parseCountPhrase('the number of Elves you control'), null, 'player')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// The CDA rung, now reading the shared list
// ---------------------------------------------------------------------------

describe('CDA bases through the shared vocabulary', () => {
  it('reads the opponents\'-graveyards scope the old list had no row for', () => {
    expect(parseCdaStats(aberration())).toMatchObject({ readable: true });
    const st = baseState({
      playerBattlefield: [aberration()],
      aiGraveyard: [card('a', 'Instant'), card('b', 'Land'), card('c', 'Creature — Bear'),
        card('d', 'Sorcery'), card('e', 'Instant')]
    });
    expect(effectiveStats(st, st.playerBattlefield[0])).toEqual({ power: 5, toughness: 5 });
  });

  it('reads the chosen-player scope and uses zero before a player is chosen', () => {
    const nemesis = card('Sewer Nemesis', 'Creature — Horror',
      { rulesText: NEMESIS, power: '*', toughness: '*' });
    expect(parseCdaStats(nemesis)).toMatchObject({ readable: true });
    expect(ownsStaticGrant(nemesis)).toBe(true);
    expect(effectiveStats(baseState(), nemesis)).toEqual({ power: 0, toughness: 0 });
  });

  it('is unmoved on the scopes the old list already had', () => {
    const st = baseState({
      playerBattlefield: [crawler()],
      playerHand: [card('h1', 'Instant'), card('h2', 'Instant'), card('h3', 'Instant'), card('h4', 'Instant')]
    });
    expect(effectiveStats(st, st.playerBattlefield[0])).toEqual({ power: 4, toughness: 4 });

    const gst = baseState({
      playerBattlefield: [guardian(), card('A1', 'Artifact'), card('A2', 'Artifact — Equipment')]
    });
    // Power from the count, toughness printed — powerOnly is preserved.
    expect(effectiveStats(gst, gst.playerBattlefield[0])).toEqual({ power: 3, toughness: 5 });
  });

  // The report-truth half. These CDAs have executed correctly for releases;
  // ownsStaticGrant never asked about them, so the coverage report filed the
  // clause DEAD for a rung that was serving it.
  it('ownsStaticGrant now sees the base this module stamps', () => {
    expect(ownsStaticGrant(crawler())).toBe(true);
    expect(ownsStaticGrant(guardian())).toBe(true);
    expect(ownsStaticGrant(aberration())).toBe(true);
    expect(staticClauseServed(crawler(),
      "Psychosis Crawler's power and toughness are each equal to the number of cards in your hand.")).toBe(true);
    // …and still refuses a clause it does not serve.
    expect(staticClauseServed(crawler(), 'Whenever you draw a card, each opponent loses 1 life.')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Bronze Guardian's ward grant
// ---------------------------------------------------------------------------

describe('the keyword-grant path merges keyword parameters', () => {
  it('gives other artifacts a ward that wardCost actually charges', () => {
    const a1 = card('A1', 'Artifact');
    const a2 = card('A2', 'Artifact Creature — Golem');
    const st = baseState({ playerBattlefield: [guardian(), a1, a2] });
    const map = computeStatics(st);
    expect(map.get('cv_A1').keywordParams).toEqual({ ward: 2 });
    expect(map.get('cv_A2').keywordParams).toEqual({ ward: 2 });
    expect(wardCost(a1, map)).toBe(2);
    // "OTHER artifacts" — the Guardian gets nothing from its own sentence. Its
    // wardCost of 2 comes from the ward it PRINTS, so drop the printed line to
    // see the grant alone.
    const bare = guardian({ instanceId: 'cv_bare', rulesText: 'Other artifacts you control have ward {2}.' });
    const bmap = computeStatics(baseState({ playerBattlefield: [bare, a1] }));
    expect(bmap.get('cv_bare')?.keywordParams ?? {}).toEqual({});
  });

  it('refuses the same grant when a condition governs the sentence', () => {
    // A conditional tail stays a WHOLE-CLAUSE veto: reducing it to an
    // unconditional ward is the silent over-claim the file exists to prevent.
    const conditional = card('Conditional Guardian', 'Artifact Creature — Golem',
      { rulesText: 'Other artifacts you control have ward {2} as long as you control a Golem.' });
    const a1 = card('A1', 'Artifact');
    const map = computeStatics(baseState({ playerBattlefield: [conditional, a1] }));
    expect(map.get('cv_A1')?.keywordParams ?? {}).toEqual({});
    expect(wardCost(a1, map)).toBe(0);
  });

  it('still refuses a ward printed inside a granted ability', () => {
    const quoted = card('Quoted', 'Artifact Creature — Golem',
      { rulesText: 'Other artifacts you control have "Whenever this artifact is targeted, it gains ward {3}."' });
    const a1 = card('A1', 'Artifact');
    const map = computeStatics(baseState({ playerBattlefield: [quoted, a1] }));
    expect(map.get('cv_A1')?.keywordParams ?? {}).toEqual({});
  });
});

// ---------------------------------------------------------------------------
// Nighthowler's count-sized self boost
// ---------------------------------------------------------------------------

describe('the count-sized self boost', () => {
  it('boosts the source, and the bestow host too', () => {
    expect(selfCountBoostServed(
      'This creature and enchanted creature each get +X/+X, where X is the number of creature cards in all graveyards.')).toBe(true);

    const st = baseState({
      playerBattlefield: [nighthowler()],
      playerGraveyard: [card('g1', 'Creature — Zombie'), card('g2', 'Sorcery')],
      aiGraveyard: [card('g3', 'Creature — Elf')]
    });
    expect(effectiveStats(st, st.playerBattlefield[0])).toEqual({ power: 2, toughness: 2 });

    const host = card('Host', 'Creature — Bear', { instanceId: 'cv_host' });
    const bestowed = baseState({
      playerBattlefield: [nighthowler({ attachedTo: 'cv_host' }), host],
      playerGraveyard: [card('g1', 'Creature — Zombie')],
      aiGraveyard: [card('g3', 'Creature — Elf'), card('g4', 'Creature — Ogre')]
    });
    // Both subjects of the sentence, or neither — no half-claim.
    expect(effectiveStats(bestowed, bestowed.playerBattlefield[0])).toEqual({ power: 3, toughness: 3 });
    expect(effectiveStats(bestowed, host)).toEqual({ power: 5, toughness: 5 });
  });

  it('grants nothing when the count is zero, which is the printed card', () => {
    const st = baseState({ playerBattlefield: [nighthowler()] });
    expect(effectiveStats(st, st.playerBattlefield[0])).toEqual({ power: 0, toughness: 0 });
  });

  it('keeps its static boost alongside its bestow alternative cost', () => {
    const abilities = compileAbilities(nighthowler());
    const kinds = abilities.map(a => a.kind);
    expect(kinds).toContain('static');
    expect(abilities.some(a => a.kind === 'altCast' && a.bestowCost)).toBe(true);
    expect(ownsStaticGrant(nighthowler())).toBe(true);
  });

  it('refuses a self boost whose count is outside the vocabulary', () => {
    expect(selfCountBoostServed(
      'This creature gets +X/+X, where X is the number of different mana values among cards in all graveyards.')).toBe(false);
    expect(selfCountBoostServed(
      'This creature gets +X/+X, where X is the number of creatures your opponents control with power 4 or greater.')).toBe(false);
    const refused = nighthowler({
      instanceId: 'cv_refused',
      rulesText: 'This creature gets +X/+X, where X is the number of different mana values among cards in all graveyards.'
    });
    const st = baseState({
      playerBattlefield: [refused],
      playerGraveyard: [card('g1', 'Creature — Zombie'), card('g2', 'Sorcery')]
    });
    expect(effectiveStats(st, st.playerBattlefield[0])).toEqual({ power: 0, toughness: 0 });
  });
});

// ---------------------------------------------------------------------------
// The CDA/SBA interaction (CR 704.5f through the statics layer)
// ---------------------------------------------------------------------------
//
// sba.js reads stats THROUGH computeStatics, so a P/T that moves with the board
// must not strand a creature alive at 0 toughness, nor kill one the board just
// grew. Both directions are pinned here because both are silent: the first is a
// creature that should be in the graveyard and is not, the second is a creature
// the engine destroys over a number it computed a moment too early.

describe('a count-sized P/T and the state-based actions', () => {
  it('SHRINKS to lethal: emptying the count kills it', () => {
    const alive = baseState({
      playerBattlefield: [aberration()],
      aiGraveyard: [card('a', 'Instant'), card('b', 'Land'), card('c', 'Sorcery')]
    });
    expect(effectiveStats(alive, alive.playerBattlefield[0])).toEqual({ power: 3, toughness: 3 });
    expect(runStateBasedActions(alive).playerBattlefield).toHaveLength(1);

    // The same creature, the same text, an opponent's graveyard exiled away.
    const shrunk = { ...alive, aiGraveyard: [] };
    expect(effectiveStats(shrunk, shrunk.playerBattlefield[0])).toEqual({ power: 0, toughness: 0 });
    const after = runStateBasedActions(shrunk);
    expect(after.playerBattlefield).toHaveLength(0);
    expect(after.playerGraveyard.map(c => c.name)).toContain('Consuming Aberration');
  });

  it('GROWS out of lethal: a bigger count outruns the -1/-1 counters', () => {
    const counters = { '-1/-1': 2 };
    const small = baseState({
      playerBattlefield: [aberration({ instanceId: 'cv_ab', counters })],
      aiGraveyard: [card('a', 'Instant')]
    });
    // 1/1 base, two -1/-1 counters -> lethal.
    expect(effectiveStats(small, small.playerBattlefield[0]).toughness).toBeLessThanOrEqual(0);
    expect(runStateBasedActions(small).playerBattlefield).toHaveLength(0);

    const grown = {
      ...small,
      playerBattlefield: [aberration({ instanceId: 'cv_ab', counters })],
      aiGraveyard: [card('a', 'Instant'), card('b', 'Land'), card('c', 'Sorcery'), card('d', 'Instant')]
    };
    // 4/4 base, two -1/-1 counters -> 2/2, and it lives.
    expect(effectiveStats(grown, grown.playerBattlefield[0])).toEqual({ power: 2, toughness: 2 });
    expect(runStateBasedActions(grown).playerBattlefield).toHaveLength(1);
  });

  it('a star whose CDA the engine CANNOT read is still not destroyed', () => {
    // The 0.6.x decision, re-pinned because the vocabulary just grew: widening
    // the list must never turn an unreadable star into a confident 0/0.
    const goyf = card('Tarmogoyf', 'Creature — Lhurgoyf', {
      power: '*', toughness: '1+*',
      rulesText: "Tarmogoyf's power is equal to the number of different mana values among cards in all graveyards and its toughness is equal to that number plus 1."
    });
    const st = baseState({ playerBattlefield: [goyf] });
    expect(parseCdaStats(goyf)).toMatchObject({ readable: false });
    expect(runStateBasedActions(st).playerBattlefield).toHaveLength(1);
  });
});
