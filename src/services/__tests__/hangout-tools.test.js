// 0.96.0 — what a Brew Night guest is dealt, and the one thing it may look up
// (services/hangoutTools.js).
//
// A guest never remembers cards: the app deals a spread and the guest picks
// by ref. So everything a guest can be right or wrong about starts here, and
// what is pinned is what the dealing promises, on the real black-green pool:
//
//   - a card is shown as one line of facts, and a fact nobody knows is
//     printed as unknown rather than left for a model to fill in;
//   - a revealed pack IS a spread: the cards as they were turned, c1 to cN;
//   - a dealt spread is nine solid cards and three fresh ones, and every one
//     of them would be let in if a guest offered it — under a price cap, a
//     rarity cap, "no top thousand" and the commander's colours alike — and
//     none is in the deck, passed on, set aside or already on offer;
//   - the question put to Scryfall is exactly the one `buildSearchQuery`
//     writes inside the room's own clauses, asked again in plain text when a
//     tag brings nothing back, and one page deeper when the first page holds
//     no fresh cards;
//   - once a commander is crowned the spread is seasoned from EDHREC's
//     synergy list — and dealt just the same when EDHREC has nothing to say;
//   - when Scryfall does not answer, the table is dealt from the cards
//     already opened, and says so;
//   - a guest's search adds cards under refs that carry on from the table's.
//
// The catalogue here is the pool itself, answering as Scryfall's search does:
// most played first, 175 a page. It reads the fragments a query is made of
// and throws on one it does not know, so no test passes by having part of
// its question ignored. No network, no model, no clock.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CARD_LINE_TEXT, SPREAD_LIMITS, askIn, cardLine, dealSpread, describeAsk, freshFloorOf, isFreshCard, normalizeAsk,
  runReadTool, spreadFromPack
} from '../hangoutTools';
import { ROLE_QUERIES, THEMES, buildSearchQuery, matchesTheme, matchesTribe, roleOf } from '../cardQuery';
import { catalogueCard, catalogueFromLegacy, isBasicLand, isLand, priceOf } from '../cardCatalogue';
import { admitCard, constraintClauses } from '../hangoutConstraints';
import { FRESH_RANK } from '../deckRules';
import { supportOf } from '../engineSupport';
import { mulberry32 } from '../packCollation';
import { extractCardProperties } from '../scryfall';
import { canLeadDeck } from '../../engine/commanderPermission';
import { fixtureCard, fixtureCards, fixtureRaw } from './hangout-fixture';

const DATA = JSON.parse(readFileSync(new URL('./fixtures/hangout-tools.json', import.meta.url), 'utf8'));
const POOL = fixtureCards();
const GRIZZLY_BEARS = catalogueCard(DATA.cards[0]);

/** The engine index, cut down to the rows that name a card of the pool. */
const support = (one) => supportOf(one, DATA.support);

const frozen = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

/** One real card by its full or front-face name, frozen. */
const card = (name) => frozen(fixtureCard(name));

/** The same card as the match cache hands it back: no price, no rank, no legality. */
const fromTheMatchCache = (name) => frozen(catalogueFromLegacy(extractCardProperties(fixtureRaw().find(raw => raw.name === name))));

const rule = (kind, params = {}, by = 'brief') => ({ kind, params, by });

/** A room as the reducer would hold it, frozen all the way down. `main` items are a card or `[card, qty, role]`. */
const roomOf = ({
  commander = null, main = [], rules = [], pool = [], maybe = [], offers = [], dislikes = [], rankFloor = 0,
  spread = null, seed = 7, beat = 3, cards: more = []
} = {}) => {
  const cards = {};
  const keep = (one) => {
    cards[one.id] = one;
    return one.id;
  };
  more.forEach(keep);
  const entries = main.map(item => {
    const [one, qty = 1, role = 'other'] = Array.isArray(item) ? item : [item];
    return { cardId: keep(one), qty, role, by: 'player', why: '', beat: 0 };
  });
  return frozen({
    v: 1, id: 'room-1', seed, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z', beat, view: 'build',
    guests: ['liliana'],
    brief: { title: '', constraints: rules, exceptions: [], probe: { state: 'idle', commanders: null, cards: null } },
    cards, packs: [], pool: pool.map(keep), spread,
    deck: { name: '', commanderId: commander ? keep(commander) : null, backgroundId: null, entries },
    maybe: maybe.map(one => ({ cardId: keep(one), reason: '' })),
    offers: offers.map(([one, status = 'open', kind = 'add'], index) => ({
      id: `offer-${index}`, beat: 1, by: 'jace', kind, cardId: keep(one), rule: null, name: null, why: '', role: null, votes: {}, status, refusal: null
    })),
    transcript: [], wishes: [],
    steer: { likes: [], dislikes, rankFloor },
    ai: { calls: 0, cap: 60, scripted: false, fails: {}, demoted: [] },
    refusal: null, undo: [], saved: null
  });
};

const packOf = (names, { id = 'pack-1', slot = 'theme' } = {}) => {
  const cards = names.map(card);
  return { cards, pack: { id, kind: 'brew', label: 'Brew pack', by: null, setCode: null, seed: 1, slots: cards.map(one => ({ cardId: one.id, slot })), revealed: cards.length } };
};

const MEREN = card('Meren of Clan Nel Toth');
const SOL_RING = card('Sol Ring');

// ─── The pool as a catalogue ────────────────────────────────────────────────

const mostPlayedFirst = (a, b) => (a.edhrecRank ?? Infinity) - (b.edhrecRank ?? Infinity);
const RARITIES = ['common', 'uncommon', 'rare', 'special', 'mythic', 'bonus'];

// Whether a card answers a query, read fragment by fragment. Each fragment
// read is taken out of the query; whatever is left at the end is a fragment
// this catalogue does not know, and that is an error, not a pass.
const answers = (one, query) => {
  let rest = ` ${query} `;
  const said = (fragment) => {
    if (!rest.includes(` ${fragment} `)) return false;
    rest = rest.replace(` ${fragment} `, ' ');
    return true;
  };
  const read = (pattern) => {
    const found = rest.match(pattern);
    if (found) rest = rest.replace(found[0], ' ');
    return found;
  };
  let fits = true;
  if (said('legal:commander') && one.legalCommander !== 'legal') fits = false;
  // Rule 0's pool (0.97.0): only what the format keeps out, and somebody to
  // lead that may be a planeswalker with no commander line.
  if (said('-legal:commander') && one.legalCommander !== 'banned' && one.legalCommander !== 'not_legal') fits = false;
  // "Somebody only Rule 0 lets lead": a commander the list keeps out, or a planeswalker with no commander line.
  if (said('((-legal:commander is:commander) or (t:planeswalker -is:commander))')
    && !(canLeadDeck(one) ? one.legalCommander !== 'legal' : /\bPlaneswalker\b/.test(one.typeLine))) fits = false;
  if (said('(is:commander or t:planeswalker)') && !canLeadDeck(one) && !/\bPlaneswalker\b/.test(one.typeLine)) fits = false;
  said('prefer:usd-low');
  if (said('-t:basic') && isBasicLand(one)) fits = false;
  if (said('is:commander') && !canLeadDeck(one)) fits = false;
  for (const [role, { tag, text }] of Object.entries(ROLE_QUERIES)) {
    if ((said(tag) || said(text)) && roleOf(one) !== role) fits = false;
  }
  for (const theme of THEMES) {
    if (((theme.tag && said(theme.tag)) || said(theme.text)) && !matchesTheme(one, theme.key)) fits = false;
  }
  const identity = read(/ id<=([wubrgc]+) /);
  if (identity && !one.colorIdentity.every(colour => identity[1].toUpperCase().includes(colour))) fits = false;
  const price = read(/ usd<=([\d.]+) /);
  // Scryfall matches a price cap on any of a card's three prices.
  if (price && ![one.usd, one.usdFoil, one.usdEtched].some(usd => usd !== null && usd <= Number(price[1]))) fits = false;
  const rarity = read(/ r<=([a-z]+) /);
  if (rarity && RARITIES.indexOf(one.rarity) > RARITIES.indexOf(rarity[1])) fits = false;
  const manaValue = read(/ mv<=(\d+) /);
  if (manaValue && one.cmc > Number(manaValue[1])) fits = false;
  const tribe = read(/ \(t:\/\\b([a-z ]+)\\b\/ or o:\/\\b[a-z ]+\\b\/ or o:\/\\b[a-z ]+\\b\/\) /);
  if (tribe && !matchesTribe(one, tribe[1])) fits = false;
  for (let type = read(/ t:([a-z-]+) /); type; type = read(/ t:([a-z-]+) /)) {
    if (!one.typeLine.toLowerCase().includes(type[1])) fits = false;
  }
  const text = read(/ o:"([^"]+)" /);
  if (text && !`${one.rulesText}\n${one.backRulesText}`.toLowerCase().includes(text[1])) fits = false;
  if (rest.trim()) throw new Error(`The test catalogue cannot read "${rest.trim()}" in: ${query}`);
  return fits;
};

/** A `searchCatalogue` over the pool, with every question it was asked. */
const catalogue = (cards = POOL) => {
  const asked = [];
  const searchCatalogue = async (query, options = {}) => {
    asked.push({ query, page: options.page, options });
    const found = cards.filter(one => answers(one, query)).sort(mostPlayedFirst);
    const start = ((options.page || 1) - 1) * 175;
    return { ok: true, cards: found.slice(start, start + 175), total: found.length, hasMore: start + 175 < found.length };
  };
  return { searchCatalogue, asked };
};

/** A `resolveNames` over the pool: exact full or front-face names, in the order asked. */
const lookup = (cards = POOL) => {
  const asked = [];
  const resolveNames = async (names) => {
    asked.push([...names]);
    const byName = Object.create(null);
    const notFound = [];
    names.forEach(name => {
      const found = cards.find(one => one.name === name || one.frontName === name);
      if (found) byName[name] = found;
      else notFound.push(name);
    });
    return { ok: true, cards: names.map(name => byName[name]).filter(Boolean), notFound, byName };
  };
  return { resolveNames, asked };
};

const namesOf = (dealt) => dealt.cards.map(one => one.frontName);
const guestAdmits = (room, one, as = 'main') => admitCard(one, room, { source: 'guest', as, supportOf: support }).ok;

// The first card of every draw, so a deal is the head of each list.
const FIRST = () => 0;

// ─── One line a card ────────────────────────────────────────────────────────

describe('a card as one line of a prompt', () => {
  const room = roomOf();

  it('prints the ref, name and cost, type, rarity, price, rank, engine support and the start of the text', () => {
    expect(cardLine(card('Blood Artist'), room, { ref: 'c3', supportOf: support })).toBe(
      'c3 | Blood Artist {1}{B} | Creature — Vampire | U | $3.59 | #140 | engine:full | Whenever this creature or another creature dies, target player loses 1 life and you gain…'
    );
    expect(cardLine(SOL_RING, room, { ref: 'c1', supportOf: support })).toBe(
      'c1 | Sol Ring {1} | Artifact | U | $1.47 | #1 | engine:full | {T}: Add {C}{C}.'
    );
  });

  it('shows ninety characters of rules text and no more, on one line', () => {
    const line = cardLine(card('Nazgûl'), room, { ref: 'c6', supportOf: support });
    const text = line.split(' | ').pop();
    expect(text).toBe('Deathtouch When this creature enters, the Ring tempts you. Whenever the Ring tempts you,…');
    expect(text.length).toBeLessThanOrEqual(CARD_LINE_TEXT);
    expect(CARD_LINE_TEXT).toBe(90);
    expect(line).not.toMatch(/\n/);
    // A text that fits is shown whole, with no ellipsis after it.
    expect(cardLine(card('Fell the Profane'), room, { ref: 'c7' })).toMatch(/\| Destroy target creature or planeswalker\.$/);
  });

  it('marks a fresh card with a tilde after its ref — by the flag, or by the room\'s own fresh line when no flag is given', () => {
    const rats = card('Rotting Rats');
    expect(cardLine(rats, room, { ref: 'c8', fresh: true })).toMatch(/^c8~ \| Rotting Rats \{1\}\{B\} \|/);
    expect(cardLine(rats, room, { ref: 'c8', fresh: false })).toMatch(/^c8 \| Rotting Rats/);
    // Rank 8,611: fresh past the usual line, not past a line the player has pushed out to 9,000.
    expect(cardLine(rats, room, { ref: 'c8' })).toMatch(/^c8~ \|/);
    expect(cardLine(rats, roomOf({ rankFloor: 9000 }), { ref: 'c8' })).toMatch(/^c8 \|/);
    expect(cardLine(SOL_RING, room, { ref: 'c1' })).toMatch(/^c1 \|/);
  });

  it('prints an unknown price, rank or measurement as unknown', () => {
    // A real printing with no price at all.
    expect(cardLine(card('Overgrown Tomb'), room, { ref: 'c9', supportOf: support }))
      .toBe('c9 | Overgrown Tomb | Land — Swamp Forest | R | $? | #71 | engine:full | ({T}: Add {B} or {G}.) As this land enters, you may pay 2 life. If you don\'t, it enters t…');
    // Read back from the match cache: nothing known but the card itself.
    expect(cardLine(fromTheMatchCache('Blood Artist'), room, { ref: 'c2', supportOf: support }))
      .toBe('c2 | Blood Artist {1}{B} | Creature — Vampire | U | $? | #? | engine:? | Whenever this creature or another creature dies, target player loses 1 life and you gain…');
    // No index to ask, and one that throws, say the same thing.
    expect(cardLine(SOL_RING, room, { ref: 'c1' })).toContain('| engine:? |');
    expect(cardLine(SOL_RING, room, { ref: 'c1', supportOf: () => { throw new Error('no index'); } })).toContain('| engine:? |');
    expect(cardLine({ ...SOL_RING, rarity: undefined }, room, { ref: 'c1' })).toContain('| Artifact | ? | $1.47 |');
  });

  it('says how much of a card the engine runs, as the index has it', () => {
    expect(cardLine(card('Starscream, Power Hungry'), room, { ref: 'c4', supportOf: support }))
      .toMatch(/^c4~ \| Starscream, Power Hungry \/\/ Starscream, Seeker Leader \{3\}\{B\} \| Legendary Artifact Creature — Robot \| M \| \$4\.26 \| #6760 \| engine:4\/7 \|/);
    expect(cardLine(card('Master Chef'), room, { ref: 'c5', supportOf: support })).toContain('| #4329 | engine:none |');
    // A bare level is as good as the index's own answer.
    expect(cardLine(SOL_RING, room, { ref: 'c1', supportOf: () => 'partial' })).toContain('| engine:partial |');
  });

  it('says so when a card has no rules text, rather than leaving a blank', () => {
    expect(cardLine(GRIZZLY_BEARS, room, { ref: 'c1', supportOf: support }))
      .toBe('c1~ | Grizzly Bears {1}{G} | Creature — Bear | C | $0.19 | #8403 | engine:full | (no rules text)');
  });

  it('starts at the name when it is given no ref, and is empty for anything that is not a card', () => {
    expect(cardLine(card('Blood Artist'), room)).toMatch(/^Blood Artist \{1\}\{B\} \| Creature — Vampire \| U \|/);
    // With no ref there is nowhere to put the mark.
    expect(cardLine(card('Rotting Rats'), room)).toMatch(/^Rotting Rats \{1\}\{B\} \|/);
    expect(cardLine(null, room, { ref: 'c1' })).toBe('');
    expect(cardLine('Sol Ring', room, { ref: 'c1' })).toBe('');
    expect(cardLine(SOL_RING, null, { ref: 'c1' })).toMatch(/^c1 \| Sol Ring/);
  });
});

describe('what counts as fresh', () => {
  it('is a card ranked past the thousand, or past wherever the player has pushed the line', () => {
    expect(freshFloorOf(roomOf())).toBe(FRESH_RANK);
    expect(freshFloorOf(roomOf({ rankFloor: 6000 }))).toBe(6000);
    // A line below the thousand is not a line: "weirder" never makes the table plainer.
    expect(freshFloorOf(roomOf({ rankFloor: 200 }))).toBe(1000);
    expect(freshFloorOf(null)).toBe(1000);

    expect(isFreshCard(card('The Gitrog Monster'), roomOf())).toBe(false);   // rank 907
    expect(isFreshCard(card('Midgar, City of Mako'), roomOf())).toBe(true);  // rank 1,220
    expect(isFreshCard(card('Rat Colony'), roomOf({ rankFloor: 5000 }))).toBe(false);      // rank 4,668
    expect(isFreshCard(card('Prophetic Prism'), roomOf({ rankFloor: 5000 }))).toBe(true);  // rank 5,004
  });

  it('never calls an unknown rank a discovery', () => {
    // Unranked because nobody plays it: as fresh as a card gets.
    const sheet = card('Happy Dead Squirrel');
    expect(sheet.edhrecRank).toBe(null);
    expect(isFreshCard(sheet, roomOf())).toBe(true);
    // Unranked because nobody may play it, because the record never carried a rank, or because it is a basic land.
    expect(isFreshCard(card('Mana Crypt'), roomOf())).toBe(false);
    expect(isFreshCard(fromTheMatchCache('Rotting Rats'), roomOf())).toBe(false);
    expect(isFreshCard({ ...sheet, known: { price: true, rank: false, legality: true } }, roomOf())).toBe(false);
    expect(isFreshCard(card('Swamp'), roomOf())).toBe(false);
    expect(isFreshCard(null, roomOf())).toBe(false);
  });
});

// ─── A pack as a spread ─────────────────────────────────────────────────────

describe('a revealed pack as a spread', () => {
  const NAMES = ['Blood Artist', 'Viscera Seer', 'Rhystic Study', 'Rotting Rats', 'Mana Crypt', 'Sheoldred, the Apocalypse'];

  it('deals the pack\'s cards as c1 to cN in the order they were turned', () => {
    const { cards, pack } = packOf(NAMES);
    const room = roomOf({ commander: MEREN, pool: cards, beat: 9 });
    const spread = spreadFromPack(room, pack, { id: 'spread-a' });
    expect(spread).toEqual({
      id: 'spread-a', beat: 9, ask: null, source: 'pack',
      cards: cards.map((one, index) => ({ ref: `c${index + 1}`, cardId: one.id, fresh: one.frontName === 'Rotting Rats' }))
    });
  });

  it('leaves in the cards the brief would refuse: the table saw them, so a guest may talk about them', () => {
    const { cards, pack } = packOf(NAMES);
    const room = roomOf({ commander: MEREN, pool: cards, rules: [rule('perCard', { max: 1 })] });
    const spread = spreadFromPack(room, pack, { id: 'spread-a' });
    expect(spread.cards).toHaveLength(6);
    // Off-colour, banned and a hundred dollars over, and all three are on the table.
    expect(['Rhystic Study', 'Mana Crypt', 'Sheoldred, the Apocalypse'].every(name => !guestAdmits(room, card(name)))).toBe(true);
  });

  it('takes its id from a generator, from a string, or from the beat and the pack', () => {
    const { cards, pack } = packOf(NAMES.slice(0, 2), { id: 'pack-7' });
    const room = roomOf({ pool: cards, beat: 4 });
    expect(spreadFromPack(room, pack, { id: () => 'made' }).id).toBe('made');
    expect(spreadFromPack(room, pack, { id: 'given' }).id).toBe('given');
    expect(spreadFromPack(room, pack).id).toBe('spread-4-pack-7');
    expect(spreadFromPack(room, pack, { id: () => { throw new Error('no ids today'); } }).id).toBe('spread-4-pack-7');
  });

  it('stops at fifteen refs, and never shows a card twice or a card the room holds no record of', () => {
    const twenty = POOL.filter(one => !isLand(one)).slice(0, 20);
    const slots = twenty.map(one => ({ cardId: one.id, slot: 'wildcard' }));
    const room = roomOf({ pool: twenty });
    const spread = spreadFromPack(room, { id: 'p', slots }, { id: 's' });
    expect(spread.cards.map(entry => entry.ref)).toEqual(Array.from({ length: 15 }, (_unused, index) => `c${index + 1}`));
    expect(SPREAD_LIMITS.refs).toBe(15);

    const odd = [{ cardId: twenty[0].id, slot: 'a' }, { cardId: 'no-such-card', slot: 'b' }, { cardId: twenty[0].id, slot: 'c' }, { cardId: twenty[1].id, slot: 'd' }, null];
    expect(spreadFromPack(room, { id: 'p', slots: odd }, { id: 's' }).cards).toEqual([
      { ref: 'c1', cardId: twenty[0].id, fresh: false },
      { ref: 'c2', cardId: twenty[1].id, fresh: false }
    ]);
    expect(spreadFromPack(room, null, { id: 's' })).toEqual({ id: 's', beat: 3, ask: null, cards: [], source: 'pack' });
  });
});

// ─── What was asked for ─────────────────────────────────────────────────────

describe('an ask, whoever wrote it', () => {
  it('keeps what it can read and leaves the rest out', () => {
    expect(normalizeAsk({ role: 'Draw', type: 'Instant', text: 'draw a card', tribe: 'Zombies', deep: true })).toEqual({
      role: 'draw', tribe: 'zombie', type: 'instant', text: 'draw a card', deep: true
    });
    expect(normalizeAsk({ theme: 'Aristocrats', maxUsd: '$2', commander: true, lands: true })).toEqual({
      theme: 'sacrifice', maxUsd: 2, commander: true, lands: true
    });
    // The other words people use for a row.
    expect(normalizeAsk({ role: 'card draw' })).toEqual({ role: 'draw' });
    expect(normalizeAsk({ role: 'Board wipes' })).toEqual({ role: 'wipe' });
    expect(normalizeAsk({ role: 'wincon' })).toEqual({ role: 'win' });
    // "Other" is not a thing to look for, and neither is a role nobody has heard of.
    expect(normalizeAsk({ role: 'other' })).toEqual({});
    expect(normalizeAsk({ role: 'vibes', type: 42, text: '"):(', tribe: 'creatures', maxUsd: -3, deep: 'yes' })).toEqual({});
  });

  it('reads anything that is not an ask as the empty one', () => {
    for (const junk of [null, undefined, 'ramp', 7, ['ramp'], () => {}]) expect(normalizeAsk(junk)).toEqual({});
  });

  it('cannot carry search syntax into a query', () => {
    const ask = normalizeAsk({ text: 'flying" or id:wubrg or o:"', type: 'instant) or (t:creature', tribe: 'elf or t:goblin' });
    const query = buildSearchQuery(ask, ['id<=bg']);
    // One quoted phrase, opened and closed once, with the colons and brackets gone from inside it.
    expect(query.match(/"/g)).toHaveLength(2);
    expect(query).toContain('o:"flying or id wubrg or o"');
    expect(query).not.toMatch(/id:wubrg|\) or \(t:creature|t:goblin/);
    expect(query.startsWith('legal:commander id<=bg ')).toBe(true);
  });

  it('is said in the words a person would use', () => {
    expect(describeAsk({ role: 'draw', type: 'instant', deep: true })).toBe('card draw, instant, deep cuts');
    expect(describeAsk({ theme: 'sacrifice', tribe: 'zombies', text: 'dies', maxUsd: 2 })).toBe('sacrifice, zombie tribe, "dies", under $2');
    expect(describeAsk({ commander: true })).toBe('commanders');
    expect(describeAsk({})).toBe('anything for the deck');
    expect(describeAsk(null)).toBe('anything for the deck');
  });
});

// ─── Dealing ────────────────────────────────────────────────────────────────

describe('dealing a spread', () => {
  it('deals nine solid cards and three fresh ones, the fresh ones last', async () => {
    const room = roomOf({ commander: MEREN });
    const { searchCatalogue } = catalogue();
    const dealt = await dealSpread(room, {}, { searchCatalogue, supportOf: support, rng: FIRST, id: 'spread-1' });

    expect(dealt.ok).toBe(true);
    expect(dealt.notice).toBe(null);
    expect(dealt.spread.id).toBe('spread-1');
    expect(dealt.spread.beat).toBe(3);
    expect(dealt.spread.ask).toBe(null);
    expect(dealt.spread.source).toBe('scryfall');
    expect(dealt.spread.cards.map(entry => entry.ref)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12']);
    expect(dealt.spread.cards.map(entry => entry.fresh)).toEqual([...Array(9).fill(false), ...Array(3).fill(true)]);
    // The cards handed back are the spread's own, ref for ref.
    expect(dealt.spread.cards.map(entry => entry.cardId)).toEqual(dealt.cards.map(one => one.id));
    // With the first card of every draw: the nine most played, then the first three past the thousand.
    expect(namesOf(dealt)).toEqual([
      'Sol Ring', 'Command Tower', 'Arcane Signet', 'Exotic Orchard', 'Reliquary Tower', 'Swiftfoot Boots', 'Lightning Greaves', 'Path of Ancestry', 'Fellwar Stone',
      'Midgar, City of Mako', 'Summon: Bahamut', 'Sephiroth, Fabled SOLDIER'
    ]);
    expect(dealt.cards.slice(9).every(one => one.edhrecRank > FRESH_RANK)).toBe(true);
    expect(SPREAD_LIMITS).toMatchObject({ solid: 9, fresh: 3 });
  });

  it('deals only cards a guest could offer', async () => {
    const briefs = [
      [],
      [rule('perCard', { max: 1 })],
      [rule('rarity', { max: 'common' })],
      [rule('deepCuts', { minRank: 1000 })],
      [rule('budget', { total: 5 }), rule('mvCap', { max: 3 })],
      [rule('engineOnly')]
    ];
    for (const rules of briefs) {
      const room = roomOf({ commander: MEREN, rules });
      const dealt = await dealSpread(room, {}, { ...catalogue(), supportOf: support });
      expect(dealt.cards.length).toBeGreaterThan(0);
      for (const one of dealt.cards) {
        expect(guestAdmits(room, one)).toBe(true);
        expect(one.colorIdentity.every(colour => ['B', 'G'].includes(colour))).toBe(true);
      }
    }
  });

  it('holds a price cap against the price the room charges, not the one Scryfall matched on', async () => {
    // Scryfall's `usd<=1` is satisfied by a foil price; the room reads the plain one.
    const dearer = { ...card('Viscera Seer'), usd: 4.2, usdFoil: 0.9 };
    const room = roomOf({ commander: MEREN, rules: [rule('perCard', { max: 1 })] });
    const { searchCatalogue } = catalogue([dearer, card('Zulaport Cutthroat'), card('Village Rites')]);
    const dealt = await dealSpread(room, {}, { searchCatalogue, supportOf: support });
    expect(namesOf(dealt)).toEqual(['Village Rites']);
    // Zulaport Cutthroat is $1.21, and a card with no price on record cannot be promised to cost a dollar.
    expect(priceOf(card('Zulaport Cutthroat'))).toBe(1.21);
    const unpriced = await dealSpread(room, {}, { searchCatalogue: async () => ({ ok: true, cards: [card('Mind Stone')], total: 1, hasMore: false }), supportOf: support });
    expect(unpriced).toEqual({ ok: true, spread: null, cards: [], notice: 'The search found nothing that fits the brief.' });
  });

  it('never deals a card that is in the deck, passed on, set aside or already on offer', async () => {
    const room = roomOf({
      commander: MEREN,
      main: [SOL_RING],
      dislikes: [card('Command Tower').oracleId],
      maybe: [card('Arcane Signet')],
      offers: [[card('Exotic Orchard'), 'open'], [card('Reliquary Tower'), 'passed']]
    });
    const dealt = await dealSpread(room, {}, { ...catalogue(), supportOf: support, rng: FIRST });
    // The four are gone and the next most played take their places. An offer
    // the player passed on is only held back through what they dislike.
    expect(namesOf(dealt).slice(0, 4)).toEqual(['Reliquary Tower', 'Swiftfoot Boots', 'Lightning Greaves', 'Path of Ancestry']);
    const names = new Set(namesOf(dealt));
    for (const gone of ['Sol Ring', 'Command Tower', 'Arcane Signet', 'Exotic Orchard', 'Meren of Clan Nel Toth']) expect(names.has(gone)).toBe(false);
  });

  it('never deals the same card in two printings, a basic land, or a card that is not a deck card', async () => {
    const reprint = { ...card('Viscera Seer'), id: 'another-printing-of-viscera-seer' };
    const cards = [card('Viscera Seer'), reprint, card('Swamp'), card('Happy Dead Squirrel'), card('Blood Artist')];
    const searchCatalogue = async () => ({ ok: true, cards, total: cards.length, hasMore: false });
    const dealt = await dealSpread(roomOf({ commander: MEREN }), {}, { searchCatalogue, supportOf: support });
    expect(namesOf(dealt)).toEqual(['Viscera Seer', 'Blood Artist']);
    // A sticker sheet is Commander-legal and unranked; the gate would let it in. It is still not a pick.
    expect(guestAdmits(roomOf({ commander: MEREN }), card('Happy Dead Squirrel'))).toBe(true);
    // An ask for lands that says "basics too" is the one way a basic is dealt.
    const shelf = catalogue([...cards, card('Overgrown Tomb')]);
    const lands = await dealSpread(roomOf({ commander: MEREN }), { role: 'land', lands: true }, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    expect(shelf.asked[0].query).toBe('legal:commander id<=bg t:land -is:transform prefer:usd-low');
    expect(namesOf(lands)).toEqual(['Overgrown Tomb', 'Swamp']);
    const nonbasic = await dealSpread(roomOf({ commander: MEREN }), { role: 'land' }, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    expect(namesOf(nonbasic)).toEqual(['Overgrown Tomb']);

    // A second printing does not take a place in the draw from a card that could have had it:
    // thirteen cards and three reprints among them still deal twelve.
    const thirteen = POOL.filter(one => one.legalCommander === 'legal' && !isLand(one) && one.colorIdentity.every(colour => 'BG'.includes(colour))).sort(mostPlayedFirst).slice(0, 13);
    const withReprints = thirteen.flatMap((one, index) => (index < 3 ? [one, { ...one, id: `${one.id}-reprint` }] : [one]));
    const twelve = await dealSpread(roomOf({ commander: MEREN }), {}, { searchCatalogue: async () => ({ ok: true, cards: withReprints, total: 16, hasMore: false }), supportOf: support, rng: FIRST });
    expect(namesOf(twelve)).toEqual(thirteen.slice(0, 12).map(one => one.frontName));

    // A card a deck may run nine of is still not dealt again once it is in: the player raises a count themselves.
    const colony = card('Rat Colony');
    const seated = roomOf({ commander: MEREN, main: [colony] });
    expect(guestAdmits(seated, colony)).toBe(true);
    const again = await dealSpread(seated, {}, { searchCatalogue: async () => ({ ok: true, cards: [colony, card('Blood Artist')], total: 2, hasMore: false }), supportOf: support });
    expect(namesOf(again)).toEqual(['Blood Artist']);
  });

  it('always deals the most played answers and draws the rest from the cards behind them', async () => {
    const room = roomOf({ commander: MEREN });
    const seen = new Set();
    for (let seed = 1; seed <= 12; seed += 1) {
      const dealt = await dealSpread(room, {}, { ...catalogue(), supportOf: support, rng: mulberry32(seed) });
      expect(dealt.cards).toHaveLength(12);
      // A third of the solid cards is the head of the list, whatever the draw.
      expect(namesOf(dealt).slice(0, 3)).toEqual(['Sol Ring', 'Command Tower', 'Arcane Signet']);
      // The other six come from the eighteen behind them, in order of play.
      const behind = dealt.cards.slice(3, 9);
      expect(behind.every(one => one.edhrecRank >= 9 && one.edhrecRank <= 37)).toBe(true);
      expect(behind.map(one => one.edhrecRank)).toEqual([...behind.map(one => one.edhrecRank)].sort((a, b) => a - b));
      namesOf(dealt).forEach(name => seen.add(name));
    }
    // Twelve deals turned up far more than twelve cards.
    expect(seen.size).toBeGreaterThan(30);
  });

  it('deals the same spread to the same room at the same beat, and another one a beat later', async () => {
    const deal = (beat) => dealSpread(roomOf({ commander: MEREN, beat }), {}, { ...catalogue(), supportOf: support });
    const [first, again, later] = [await deal(3), await deal(3), await deal(4)];
    expect(again).toEqual(first);
    expect(first.spread.id).toBe('spread-3-scryfall-1');
    expect(namesOf(later)).not.toEqual(namesOf(first));
    // A controller's random source is a factory; a pack's is a generator. Both are taken.
    const byFactory = await dealSpread(roomOf({ commander: MEREN }), {}, { ...catalogue(), supportOf: support, rng: () => FIRST });
    const byGenerator = await dealSpread(roomOf({ commander: MEREN }), {}, { ...catalogue(), supportOf: support, rng: FIRST });
    expect(namesOf(byFactory)).toEqual(namesOf(byGenerator));
    // A source that hands back 1, or nothing at all, still deals twelve cards.
    for (const rng of [() => 1, () => NaN, () => undefined]) {
      expect((await dealSpread(roomOf({ commander: MEREN }), {}, { ...catalogue(), supportOf: support, rng })).cards).toHaveLength(12);
    }
  });
});

describe('the question put to Scryfall', () => {
  it('is the one buildSearchQuery writes, inside the room\'s own clauses', async () => {
    const room = roomOf({ commander: MEREN, rules: [rule('perCard', { max: 2 }), rule('rarity', { max: 'uncommon' })] });
    const shelf = catalogue();
    const ask = { role: 'ramp' };
    await dealSpread(room, ask, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    expect(shelf.asked[0].query).toBe(buildSearchQuery(ask, constraintClauses(room)));
    expect(shelf.asked[0].query).toBe('legal:commander id<=bg usd<=2 r<=uncommon otag:ramp -t:land -t:basic prefer:usd-low');
    expect(shelf.asked[0].options).toEqual({ page: 1, order: 'edhrec', unique: 'cards' });
  });

  it('brings back cards that fill the row asked for', async () => {
    const room = roomOf({ commander: MEREN });
    for (const role of ['ramp', 'draw', 'removal', 'wipe']) {
      const dealt = await dealSpread(room, { role }, { ...catalogue(), supportOf: support });
      expect(dealt.spread.ask).toEqual({ role });
      expect(dealt.cards.length).toBeGreaterThanOrEqual(3);
      expect(dealt.cards.every(one => roleOf(one) === role)).toBe(true);
    }
  });

  it('asks once more in plain text when a tag brings nothing back, and only once', async () => {
    const room = roomOf({ commander: MEREN });
    const asked = [];
    const searchCatalogue = async (query, options) => {
      asked.push({ query, page: options.page });
      // The tag has drifted: it matches nothing. The plain-text search still works.
      if (query.includes('otag:')) return { ok: true, cards: [], total: 0, hasMore: false };
      return catalogue().searchCatalogue(query, options);
    };
    const dealt = await dealSpread(room, { role: 'draw' }, { searchCatalogue, supportOf: support });
    expect(asked.map(one => one.query)).toEqual([
      buildSearchQuery({ role: 'draw' }, constraintClauses(room)),
      buildSearchQuery({ role: 'draw' }, constraintClauses(room), { fallback: true })
    ]);
    expect(dealt.cards.length).toBeGreaterThan(0);
    expect(dealt.cards.every(one => roleOf(one) === 'draw')).toBe(true);

    // An ask with no tag in it has no plain-text form to try: one request, and an honest "nothing".
    asked.length = 0;
    const nothing = await dealSpread(room, { text: 'no card says this' }, { searchCatalogue, supportOf: support });
    expect(asked).toHaveLength(1);
    expect(nothing).toEqual({ ok: true, spread: null, cards: [], notice: 'The search found nothing that fits the brief.' });
  });

  it('goes one page deeper when the first holds no fresh cards, and never further', async () => {
    const room = roomOf({ commander: MEREN });
    const shelf = catalogue();
    const dealt = await dealSpread(room, {}, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    // The 175 most played black-green cards all sit inside the thousand.
    expect(shelf.asked.map(one => one.page)).toEqual([1, 2]);
    expect(shelf.asked[1].query).toBe(shelf.asked[0].query);
    expect(dealt.cards.filter(one => one.edhrecRank > FRESH_RANK)).toHaveLength(3);

    // A search whose first page already has everything is asked once.
    const narrow = catalogue();
    await dealSpread(room, { role: 'ramp' }, { searchCatalogue: narrow.searchCatalogue, supportOf: support });
    expect(narrow.asked.map(one => one.page)).toEqual([1]);
    // Even when there is more to be had: twelve cards, three of them fresh, is a spread.
    const pagesAsked = [];
    const enough = [...POOL.filter(one => one.edhrecRank <= 300 && !isLand(one)).slice(0, 20), card('Rotting Rats'), card('Nazgûl'), card('Prophetic Prism')];
    await dealSpread(room, {}, {
      searchCatalogue: async (_query, options) => {
        pagesAsked.push(options.page);
        return { ok: true, cards: enough, total: 3000, hasMore: true };
      },
      supportOf: support
    });
    expect(pagesAsked).toEqual([1]);

    // A deeper page that fails costs nothing: the first page is dealt.
    const flaky = async (query, options) => (options.page === 1 ? catalogue().searchCatalogue(query, options) : { ok: false, error: 'Scryfall did not answer.', paused: false });
    const shallow = await dealSpread(room, {}, { searchCatalogue: flaky, supportOf: support });
    expect(shallow.ok).toBe(true);
    expect(shallow.cards).toHaveLength(12);
    expect(shallow.cards.every(one => one.edhrecRank <= FRESH_RANK)).toBe(true);
  });

  it('guesses which page holds the cards it is short of from how far down they should be', async () => {
    // A search of three thousand cards, most played first, whose first page has nothing fresh in it.
    const pageAsked = async (room, total = 3000) => {
      const pages = [];
      const searchCatalogue = async (_query, options) => {
        pages.push(options.page);
        return { ok: true, cards: [SOL_RING, card('Arcane Signet')], total, hasMore: true };
      };
      await dealSpread(room, {}, { searchCatalogue, supportOf: support });
      return pages;
    };
    // Past rank 1,000 of some 30,000 is a thirtieth of the way down: still the second page.
    expect(await pageAsked(roomOf({ commander: MEREN }))).toEqual([1, 2]);
    // The player has pushed the line out to 12,000: two fifths of the way down, the eighth page of eighteen.
    expect(await pageAsked(roomOf({ commander: MEREN, rankFloor: 12000 }))).toEqual([1, 8]);
    // A brief that rules out the top 12,000 needs the same page, whatever the player has said.
    expect(await pageAsked(roomOf({ commander: MEREN, rules: [rule('deepCuts', { minRank: 12000 })] }))).toEqual([1, 8]);
    expect(await pageAsked(roomOf({ commander: MEREN, rankFloor: 20000, rules: [rule('deepCuts', { minRank: 6000 })] }))).toEqual([1, 13]);
    // Never past the last page, and never the first one again.
    expect(await pageAsked(roomOf({ commander: MEREN, rankFloor: 20000 }), 400)).toEqual([1, 3]);
    expect(await pageAsked(roomOf({ commander: MEREN, rankFloor: 20000 }), 280)).toEqual([1, 2]);
    expect(await pageAsked(roomOf({ commander: MEREN }), 176)).toEqual([1, 2]);
    expect(await pageAsked(roomOf({ commander: MEREN }), NaN)).toEqual([1, 2]);
  });

  it('deals past the thousand when the brief rules the thousand out', async () => {
    const room = roomOf({ commander: MEREN, rules: [rule('deepCuts', { minRank: 1000 })] });
    const shelf = catalogue();
    const dealt = await dealSpread(room, {}, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    // The rule has no search fragment, so the first page is all refused and the second is what is dealt.
    expect(shelf.asked[0].query).toBe('legal:commander id<=bg -t:basic prefer:usd-low');
    expect(shelf.asked.map(one => one.page)).toEqual([1, 2]);
    expect(dealt.cards).toHaveLength(12);
    expect(dealt.cards.every(one => one.edhrecRank > 1000)).toBe(true);
    expect(dealt.spread.cards.every(entry => entry.fresh)).toBe(true);
  });

  it('follows the player past the line they pushed out, and a guest that asks for deep cuts', async () => {
    const weirder = roomOf({ commander: MEREN, rankFloor: 6000 });
    const dealt = await dealSpread(weirder, {}, { ...catalogue(), supportOf: support });
    const fresh = dealt.cards.filter((_one, index) => dealt.spread.cards[index].fresh);
    expect(fresh).toHaveLength(3);
    expect(fresh.every(one => one.edhrecRank > 6000)).toBe(true);
    // The solid cards are still dealt: weirder is a lean, not a wall.
    expect(dealt.cards.filter(one => one.edhrecRank <= 1000)).toHaveLength(9);

    const deep = await dealSpread(roomOf({ commander: MEREN }), { deep: true }, { ...catalogue(), supportOf: support });
    expect(deep.spread.ask).toEqual({ deep: true });
    expect(deep.cards.length).toBeGreaterThan(0);
    expect(deep.cards.every(one => one.edhrecRank > FRESH_RANK)).toBe(true);
  });

  it('asks about the brief\'s own theme when a question about the theme names none', async () => {
    const tribal = roomOf({ commander: MEREN, rules: [rule('tribe', { type: 'zombie', goal: 25 })] });
    const shelf = catalogue();
    const dealt = await dealSpread(tribal, { role: 'theme' }, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    expect(shelf.asked[0].query).toBe(buildSearchQuery({ role: 'theme', tribe: 'zombie' }, constraintClauses(tribal)));
    expect(dealt.cards.length).toBeGreaterThan(0);
    expect(dealt.cards.every(one => matchesTribe(one, 'zombie'))).toBe(true);
    // What the guest asked is what the spread records; the tribe was the room's to add.
    expect(dealt.spread.ask).toEqual({ role: 'theme' });

    // Two meters: the one further from full is asked about. One sacrifice card of twenty, no Zombies of five.
    const both = roomOf({
      commander: MEREN, main: [card('Viscera Seer')],
      rules: [rule('tribe', { type: 'zombie', goal: 5 }), rule('theme', { key: 'sacrifice', goal: 20 })]
    });
    const second = catalogue();
    await dealSpread(both, {}, { searchCatalogue: second.searchCatalogue, supportOf: support });
    expect(second.asked[0].query).toBe(buildSearchQuery({ tribe: 'zombie' }, constraintClauses(both)));
    // Five Zombies in: that meter is full, and the theme is what the deck is short of.
    const zombies = ['Rotting Rats', 'Murderous Rider', 'Jarad, Golgari Lich Lord', 'Carrion Feeder', 'Stitcher\'s Supplier'].map(card);
    expect(zombies.every(one => matchesTribe(one, 'zombie'))).toBe(true);
    const filled = roomOf({
      commander: MEREN, main: zombies,
      rules: [rule('tribe', { type: 'zombie', goal: 5 }), rule('theme', { key: 'sacrifice', goal: 20 })]
    });
    const third = catalogue();
    await dealSpread(filled, {}, { searchCatalogue: third.searchCatalogue, supportOf: support });
    expect(third.asked[0].query).toBe(buildSearchQuery({ theme: 'sacrifice' }, constraintClauses(filled)));

    // A question with words of its own is asked as it stands.
    const own = catalogue();
    await dealSpread(tribal, { type: 'instant' }, { searchCatalogue: own.searchCatalogue, supportOf: support });
    expect(own.asked[0].query).toBe(buildSearchQuery({ type: 'instant' }, constraintClauses(tribal)));
    // And a job in the deck is not a question about its theme.
    const job = catalogue();
    await dealSpread(tribal, { role: 'ramp' }, { searchCatalogue: job.searchCatalogue, supportOf: support });
    expect(job.asked[0].query).not.toMatch(/zombie/);
  });

  it('looks for a card to lead the deck as a commander is looked for', async () => {
    const room = roomOf({ rules: [rule('colors', { identity: ['B', 'G'] }), rule('rarity', { max: 'common' })] });
    const shelf = catalogue();
    const dealt = await dealSpread(room, { commander: true }, { searchCatalogue: shelf.searchCatalogue, supportOf: support });
    // The brief's colours, and no rarity cap: a commander is exempt from that.
    expect(shelf.asked[0].query).toBe(buildSearchQuery({ commander: true }, constraintClauses(room, { commander: true })));
    expect(shelf.asked[0].query).toBe('legal:commander id<=bg is:commander -t:basic prefer:usd-low');
    expect(dealt.cards.length).toBeGreaterThan(0);
    expect(dealt.cards.every(one => canLeadDeck(one) && guestAdmits(room, one, 'commander'))).toBe(true);
    expect(dealt.cards.some(one => one.rarity !== 'common')).toBe(true);
  });

  it('hands every search the caller\'s "is this still wanted", and stops when the answer is no', async () => {
    const room = roomOf({ commander: MEREN });
    const shouldRun = () => true;
    const shelf = catalogue();
    await dealSpread(room, {}, { searchCatalogue: shelf.searchCatalogue, supportOf: support, shouldRun });
    expect(shelf.asked.every(one => one.options.shouldRun === shouldRun)).toBe(true);

    const calledOff = await dealSpread(room, {}, { searchCatalogue: async () => ({ ok: false, cards: [], total: 0, hasMore: false, error: 'cancelled', paused: false, cancelled: true }) });
    expect(calledOff).toEqual({ ok: false, spread: null, cards: [], notice: null, cancelled: true });
    // Called off on the deeper page: still called off, not half dealt.
    const midway = async (query, options) => (options.page === 1 ? catalogue().searchCatalogue(query, options) : { ok: false, cancelled: true });
    expect(await dealSpread(room, {}, { searchCatalogue: midway, supportOf: support })).toEqual({ ok: false, spread: null, cards: [], notice: null, cancelled: true });
  });
});

describe('seasoning from the commander\'s own decks', () => {
  const pageDeps = (page = DATA.synergy) => {
    const asked = [];
    const fetchCommanderPage = async (name, options) => {
      asked.push({ name, options });
      return typeof page === 'function' ? page(options) : structuredClone(page);
    };
    return { fetchCommanderPage, asked };
  };

  it('deals up to six of the nine from EDHREC\'s synergy list, in synergy order, and says where they came from', async () => {
    const room = roomOf({ commander: MEREN });
    const edhrec = pageDeps();
    const names = lookup();
    const dealt = await dealSpread(room, {}, { ...catalogue(), ...names, fetchCommanderPage: edhrec.fetchCommanderPage, supportOf: support, rng: FIRST });

    expect(edhrec.asked).toEqual([{ name: 'Meren of Clan Nel Toth', options: {} }]);
    // One lookup, for the names with synergy above nothing: the basics and the three staples below zero are not asked for.
    expect(names.asked).toEqual([[
      'Spore Frog', 'Plaguecrafter', 'Sakura-Tribe Elder', 'Victimize', 'Accursed Marauder', 'Entomb', 'Reanimate',
      'Ashnod\'s Altar', 'Llanowar Elves', 'Command Tower', 'Malakir Rebirth'
    ]]);
    expect(dealt.spread.source).toBe('edhrec');
    // Spore Frog is on EDHREC's list and not in the pool: it resolves to nothing and is simply not there.
    expect(namesOf(dealt)).toEqual([
      'Plaguecrafter', 'Sakura-Tribe Elder', 'Victimize', 'Accursed Marauder', 'Entomb', 'Reanimate',
      'Sol Ring', 'Command Tower', 'Arcane Signet',
      'Midgar, City of Mako', 'Summon: Bahamut', 'Sephiroth, Fabled SOLDIER'
    ]);
    expect(SPREAD_LIMITS.season).toBe(6);
    expect(dealt.cards.every(one => guestAdmits(room, one))).toBe(true);
  });

  it('keeps the two strongest synergies on the table and draws the other four', async () => {
    const room = roomOf({ commander: MEREN });
    const synergy = new Set(['Plaguecrafter', 'Sakura-Tribe Elder', 'Victimize', 'Accursed Marauder', 'Entomb', 'Reanimate', 'Ashnod\'s Altar', 'Llanowar Elves', 'Command Tower', 'Malakir Rebirth']);
    const seen = new Set();
    for (let seed = 1; seed <= 10; seed += 1) {
      const dealt = await dealSpread(room, {}, { ...catalogue(), ...lookup(), ...pageDeps(), supportOf: support, rng: mulberry32(seed) });
      expect(namesOf(dealt).slice(0, 2)).toEqual(['Plaguecrafter', 'Sakura-Tribe Elder']);
      const seasoned = namesOf(dealt).filter(name => synergy.has(name));
      expect(seasoned.length).toBeGreaterThanOrEqual(6);
      seasoned.forEach(name => seen.add(name));
      expect(dealt.cards).toHaveLength(12);
    }
    expect(seen.size).toBeGreaterThan(6);
  });

  it('puts the synergy cards through the same gate and the same ask', async () => {
    // A dollar a card: Entomb ($17.78) and Reanimate ($10.29) are EDHREC's picks and not this table's.
    const capped = roomOf({ commander: MEREN, rules: [rule('perCard', { max: 1 })] });
    const cheap = await dealSpread(capped, {}, { ...catalogue(), ...lookup(), ...pageDeps(), supportOf: support, rng: FIRST });
    expect(cheap.spread.source).toBe('edhrec');
    expect(namesOf(cheap).slice(0, 5)).toEqual(['Plaguecrafter', 'Sakura-Tribe Elder', 'Accursed Marauder', 'Llanowar Elves', 'Command Tower']);
    expect(cheap.cards.every(one => priceOf(one) <= 1)).toBe(true);

    // "Instants for this deck": of the synergy list only Entomb and the front of Malakir Rebirth are instants.
    const room = roomOf({ commander: MEREN });
    const instants = await dealSpread(room, { type: 'instant' }, { ...catalogue(), ...lookup(), ...pageDeps(), supportOf: support, rng: FIRST });
    expect(namesOf(instants).slice(0, 2)).toEqual(['Entomb', 'Malakir Rebirth']);
    expect(instants.cards.every(one => /Instant/.test(one.typeLine))).toBe(true);

    // Already in the deck, or passed on: not dealt again because EDHREC likes it.
    const held = roomOf({ commander: MEREN, main: [card('Plaguecrafter')], dislikes: [card('Sakura-Tribe Elder').oracleId] });
    const rest = await dealSpread(held, {}, { ...catalogue(), ...lookup(), ...pageDeps(), supportOf: support, rng: FIRST });
    expect(namesOf(rest).slice(0, 2)).toEqual(['Victimize', 'Accursed Marauder']);
  });

  it('asks for the budget page first when the brief caps a price, and the plain page when there is none', async () => {
    const capped = roomOf({ commander: MEREN, rules: [rule('budget', { total: 50 })] });
    const both = pageDeps((options) => (options.tier === 'budget' ? { ok: false, reason: 'missing' } : structuredClone(DATA.synergy)));
    const dealt = await dealSpread(capped, {}, { ...catalogue(), ...lookup(), fetchCommanderPage: both.fetchCommanderPage, supportOf: support });
    expect(both.asked.map(one => one.options)).toEqual([{ tier: 'budget' }, {}]);
    expect(dealt.spread.source).toBe('edhrec');

    const budget = pageDeps();
    await dealSpread(capped, {}, { ...catalogue(), ...lookup(), fetchCommanderPage: budget.fetchCommanderPage, supportOf: support });
    expect(budget.asked.map(one => one.options)).toEqual([{ tier: 'budget' }]);

    // The road to EDHREC is down: asking a second time would only wait a second time.
    const down = pageDeps(() => ({ ok: false, reason: 'network' }));
    const plain = await dealSpread(capped, {}, { ...catalogue(), ...lookup(), fetchCommanderPage: down.fetchCommanderPage, supportOf: support });
    expect(down.asked).toHaveLength(1);
    expect(plain.spread.source).toBe('scryfall');
  });

  it('deals the spread just the same when EDHREC, or the name lookup, has nothing to say', async () => {
    const room = roomOf({ commander: MEREN });
    const plain = await dealSpread(room, {}, { ...catalogue(), supportOf: support, rng: FIRST });
    const failures = [
      { fetchCommanderPage: async () => ({ ok: false, reason: 'missing' }), ...lookup() },
      { fetchCommanderPage: async () => ({ ok: false, reason: 'shape' }), ...lookup() },
      { fetchCommanderPage: async () => { throw new Error('offline'); }, ...lookup() },
      { fetchCommanderPage: async () => null, ...lookup() },
      { fetchCommanderPage: async () => ({ ok: true, numDecks: 1, themes: [], lists: [] }), ...lookup() },
      { ...pageDeps(), resolveNames: async () => { throw new Error('offline'); } },
      { ...pageDeps(), resolveNames: async () => ({ ok: false, cards: [], notFound: [], byName: Object.create(null), unchecked: ['Plaguecrafter'], error: 'Scryfall did not answer.', paused: false }) },
      { ...pageDeps() }
    ];
    for (const deps of failures) {
      const dealt = await dealSpread(room, {}, { ...catalogue(), ...deps, supportOf: support, rng: FIRST });
      expect(dealt).toEqual(plain);
      expect(dealt.spread.source).toBe('scryfall');
    }
    // With no way to look a name up, EDHREC is not asked for names at all.
    const unasked = pageDeps();
    await dealSpread(room, {}, { ...catalogue(), fetchCommanderPage: unasked.fetchCommanderPage, supportOf: support });
    expect(unasked.asked).toEqual([]);
    // A lookup that failed part-way is used as far as it went.
    const partial = { ...pageDeps(), resolveNames: async () => ({ ok: false, cards: [card('Plaguecrafter')], notFound: [], byName: Object.create(null), unchecked: [], error: 'Scryfall did not answer.', paused: false }) };
    const some = await dealSpread(room, {}, { ...catalogue(), ...partial, supportOf: support, rng: FIRST });
    expect(some.spread.source).toBe('edhrec');
    expect(namesOf(some)[0]).toBe('Plaguecrafter');
  });

  it('is not asked before a commander is crowned, for a job in the deck, or for a commander', async () => {
    const edhrec = pageDeps();
    const deps = () => ({ ...catalogue(), ...lookup(), fetchCommanderPage: edhrec.fetchCommanderPage, supportOf: support });
    await dealSpread(roomOf({ rules: [rule('colors', { identity: ['B', 'G'] })] }), {}, deps());
    await dealSpread(roomOf({ commander: MEREN }), { role: 'ramp' }, deps());
    await dealSpread(roomOf({ commander: MEREN }), { commander: true }, deps());
    expect(edhrec.asked).toEqual([]);
    // "On theme" is a question about the deck, and is.
    await dealSpread(roomOf({ commander: MEREN }), { role: 'theme' }, deps());
    expect(edhrec.asked).toHaveLength(1);
  });
});

describe('when Scryfall is not answering', () => {
  const DOWN = async () => ({ ok: false, cards: [], total: 0, hasMore: false, error: 'Scryfall did not answer.', paused: false });
  const OPENED = ['Blood Artist', 'Viscera Seer', 'Cultivate', 'Sakura-Tribe Elder', 'Rotting Rats', 'Rhystic Study', 'Sol Ring', 'Swamp', 'Night\'s Whisper'];

  it('deals from the cards already opened, most played first, and says so', async () => {
    const room = roomOf({ commander: MEREN, pool: OPENED.map(card) });
    const dealt = await dealSpread(room, {}, { searchCatalogue: DOWN, supportOf: support, rng: FIRST });
    expect(dealt.ok).toBe(true);
    expect(dealt.offline).toBe(true);
    expect(dealt.notice).toBe('Scryfall is not answering, so these are from the cards already opened.');
    expect(dealt.spread.source).toBe('pool');
    // Off-colour Rhystic Study and the basic land are not dealt; the one fresh card comes last.
    expect(namesOf(dealt)).toEqual(['Sol Ring', 'Cultivate', 'Sakura-Tribe Elder', 'Blood Artist', 'Night\'s Whisper', 'Viscera Seer', 'Rotting Rats']);
    expect(dealt.spread.cards.map(entry => entry.fresh)).toEqual([false, false, false, false, false, false, true]);
  });

  it('answers the ask from the pool as the search would have', async () => {
    const room = roomOf({ commander: MEREN, pool: OPENED.map(card), rules: [rule('theme', { key: 'sacrifice', goal: 20 })] });
    const deal = async (ask) => namesOf(await dealSpread(room, ask, { searchCatalogue: DOWN, supportOf: support, rng: FIRST }));
    expect(await deal({ role: 'ramp' })).toEqual(['Sol Ring', 'Cultivate', 'Sakura-Tribe Elder']);
    expect(await deal({ role: 'draw' })).toEqual(['Night\'s Whisper']);
    // "On theme" is the brief's theme; Sakura-Tribe Elder sacrifices itself, which is not what a sacrifice deck is about.
    expect(await deal({ role: 'theme' })).toEqual(['Blood Artist', 'Viscera Seer']);
    expect(await deal({ theme: 'sacrifice' })).toEqual(['Blood Artist', 'Viscera Seer']);
    expect(await deal({ theme: 'graveyard' })).toEqual(['Rotting Rats']);
    expect(await deal({ tribe: 'vampire' })).toEqual(['Blood Artist', 'Viscera Seer']);
    expect(await deal({ type: 'sorcery' })).toEqual(['Cultivate', 'Night\'s Whisper']);
    // Two words are both asked of the type line, anywhere in it — as Scryfall's `t:` reads them.
    expect(await deal({ type: 'Vampire Wizard' })).toEqual(['Viscera Seer']);
    expect(await deal({ type: 'vamp' })).toEqual(['Blood Artist', 'Viscera Seer']);
    expect(await deal({ text: 'scry 1' })).toEqual(['Viscera Seer']);
    expect(await deal({ maxUsd: 0.45 })).toEqual(['Cultivate', 'Sakura-Tribe Elder', 'Viscera Seer']);
    // "Under forty-five cents" cannot be said of a card with no price on record, though it is ramp like the others.
    const unpriced = roomOf({ commander: MEREN, pool: [...OPENED, 'Mind Stone'].map(card) });
    const from = async (ask) => namesOf(await dealSpread(unpriced, ask, { searchCatalogue: DOWN, supportOf: support, rng: FIRST }));
    expect(await from({ role: 'ramp' })).toEqual(['Sol Ring', 'Cultivate', 'Mind Stone', 'Sakura-Tribe Elder']);
    expect(await from({ role: 'ramp', maxUsd: 0.45 })).toEqual(['Cultivate', 'Sakura-Tribe Elder']);
    expect(await deal({ role: 'land', lands: true })).toEqual(['Swamp']);
  });

  it('says there is nothing when the pool is no help either', async () => {
    const bare = { ok: false, spread: null, cards: [], notice: 'Scryfall is not answering, and nothing opened so far fits.', offline: true };
    expect(await dealSpread(roomOf({ commander: MEREN }), {}, { searchCatalogue: DOWN })).toEqual(bare);
    expect(await dealSpread(roomOf({ commander: MEREN, pool: OPENED.map(card) }), { role: 'wipe' }, { searchCatalogue: DOWN })).toEqual(bare);
    // No catalogue at all, one that throws and one that answers nonsense are all "not answering".
    const room = roomOf({ commander: MEREN, pool: [card('Blood Artist')] });
    for (const searchCatalogue of [undefined, async () => { throw new Error('offline'); }, async () => 'nonsense']) {
      const dealt = await dealSpread(room, {}, { searchCatalogue });
      expect(dealt.spread.source).toBe('pool');
      expect(namesOf(dealt)).toEqual(['Blood Artist']);
    }
    expect((await dealSpread(room, {})).spread.source).toBe('pool');
    expect((await dealSpread(room, {}, null)).spread.source).toBe('pool');
  });

  it('deals from the pool without asking anybody under "only what we opened"', async () => {
    const room = roomOf({ commander: MEREN, pool: OPENED.map(card), rules: [rule('opened', {}, 'player')] });
    const shelf = catalogue();
    const dealt = await dealSpread(room, { role: 'ramp' }, { searchCatalogue: shelf.searchCatalogue, supportOf: support, rng: FIRST });
    expect(shelf.asked).toEqual([]);
    // It is the rule working, so there is nothing to apologise for.
    expect(dealt).toMatchObject({ ok: true, notice: null });
    expect(dealt.offline).toBeUndefined();
    expect(dealt.spread.source).toBe('pool');
    expect(namesOf(dealt)).toEqual(['Sol Ring', 'Cultivate', 'Sakura-Tribe Elder']);
    expect(await dealSpread(room, { role: 'wipe' }, { searchCatalogue: shelf.searchCatalogue })).toEqual({
      ok: true, spread: null, cards: [], notice: 'Nothing opened so far fits that.'
    });
  });

  it('never throws, whatever it is handed', async () => {
    for (const room of [null, undefined, {}, { cards: 7, deck: 'no', brief: null, pool: 'x', steer: 3, offers: {}, maybe: 9 }]) {
      const dealt = await dealSpread(room, { role: 'ramp' }, { ...catalogue(), supportOf: support });
      expect(dealt.ok).toBe(true);
      expect(dealt.cards.length).toBeGreaterThan(0);
    }
    const hostile = await dealSpread(roomOf({ commander: MEREN }), {}, {
      searchCatalogue: catalogue().searchCatalogue,
      supportOf: () => { throw new Error('no index'); },
      rng: () => { throw new Error('no dice'); },
      id: () => { throw new Error('no ids'); }
    });
    expect(hostile.cards).toHaveLength(12);
  });
});

// ─── The read tool ──────────────────────────────────────────────────────────

describe('a guest\'s search', () => {
  const NAMES = ['Blood Artist', 'Viscera Seer', 'Sol Ring', 'Cultivate', 'Rhystic Study', 'Nazgûl', 'Fell the Profane', 'Rotting Rats',
    'Overgrown Tomb', 'Sheoldred, the Apocalypse', 'Murderous Rider', 'Funeral Room', 'Night\'s Whisper', 'Toxic Deluge', 'Hired Muscle'];
  const tableOf = () => {
    const { cards, pack } = packOf(NAMES);
    const bare = roomOf({ commander: MEREN, pool: cards });
    const spread = spreadFromPack(bare, pack, { id: 'spread-pack' });
    return { cards, spread, room: roomOf({ commander: MEREN, pool: cards, spread }) };
  };

  it('adds what it finds under refs that carry on from the table\'s', async () => {
    const { room, spread, cards } = tableOf();
    const found = await runReadTool(room, { tool: 'search', args: { role: 'draw' } }, { ...catalogue(), supportOf: support, rng: FIRST });

    expect(found.spread.id).toBe('spread-pack');
    expect(found.spread.source).toBe('pack');
    expect(found.spread.cards.slice(0, 15)).toEqual(spread.cards);
    const added = found.spread.cards.slice(15);
    expect(added.map(entry => entry.ref)).toEqual(found.cards.map((_one, index) => `c${16 + index}`));
    expect(added.map(entry => entry.cardId)).toEqual(found.cards.map(one => one.id));
    // Six solid and two fresh at most; card draw, and nothing that is already on the table.
    expect(found.cards.length).toBeGreaterThan(0);
    expect(found.cards.length).toBeLessThanOrEqual(SPREAD_LIMITS.searchSolid + SPREAD_LIMITS.searchFresh);
    expect(SPREAD_LIMITS).toMatchObject({ searchSolid: 6, searchFresh: 2 });
    expect(found.cards.every(one => roleOf(one) === 'draw')).toBe(true);
    const onTable = new Set(cards.map(one => one.id));
    expect(found.cards.some(one => onTable.has(one.id))).toBe(false);
    // Night's Whisper is card draw, is on the table, and is not dealt a second time.
    expect(roleOf(card('Night\'s Whisper'))).toBe('draw');
  });

  it('shows the guest one line a card, under what was asked', async () => {
    const { room } = tableOf();
    const found = await runReadTool(room, { tool: 'search', args: { role: 'draw', type: 'instant' } }, { ...catalogue(), supportOf: support, rng: FIRST });
    const lines = found.text.split('\n');
    expect(lines[0]).toBe(`search (card draw, instant) found ${found.cards.length} cards:`);
    expect(lines.slice(1)).toEqual(found.cards.map((one, index) => cardLine(one, room, { ref: `c${16 + index}`, supportOf: support })));
    expect(lines[1]).toBe('c16 | Deadly Dispute {1}{B} | Instant | C | $0.33 | #130 | engine:full | As an additional cost to cast this spell, sacrifice an artifact or creature. Draw two car…');
  });

  it('starts at c1 when nothing is on the table, and searches from the spread it is handed', async () => {
    const room = roomOf({ commander: MEREN });
    const found = await runReadTool(room, { tool: 'search', args: { role: 'ramp' } }, { ...catalogue(), supportOf: support, rng: FIRST, id: 'spread-search' });
    expect(found.spread.id).toBe('spread-search');
    expect(found.spread.source).toBe('scryfall');
    expect(found.spread.ask).toEqual({ role: 'ramp' });
    expect(found.spread.cards[0]).toEqual({ ref: 'c1', cardId: SOL_RING.id, fresh: false });

    // The spread in `deps` is the table, whatever the room still holds.
    const { spread, cards } = tableOf();
    const stale = roomOf({ commander: MEREN, pool: cards });
    const next = await runReadTool(stale, { tool: 'search', args: { role: 'ramp' } }, { ...catalogue(), supportOf: support, rng: FIRST, spread });
    expect(next.spread.cards[15].ref).toBe('c16');
    // Sol Ring is on that table, so the best ramp left is the next one down.
    expect(next.cards[0].frontName).toBe('Arcane Signet');
    // Refs follow the highest on the table, not how many cards it has.
    const gapped = { ...spread, cards: [{ ref: 'c4', cardId: cards[0].id, fresh: false }, { ref: 'c9', cardId: cards[1].id, fresh: false }] };
    expect((await runReadTool(stale, { tool: 'search', args: {} }, { ...catalogue(), supportOf: support, spread: gapped })).spread.cards[2].ref).toBe('c10');
  });

  it('says so, and changes nothing, when it finds nothing', async () => {
    const { room, spread } = tableOf();
    const found = await runReadTool(room, { tool: 'search', args: { text: 'no card says this' } }, { ...catalogue(), supportOf: support });
    expect(found).toEqual({ text: 'search ("no card says this") found nothing. The search found nothing that fits the brief.', spread, cards: [] });

    const down = await runReadTool(roomOf({ commander: MEREN }), { tool: 'search', args: { role: 'wipe' } }, {
      searchCatalogue: async () => ({ ok: false, error: 'Scryfall did not answer.', paused: false })
    });
    expect(down).toEqual({ text: 'search (board wipes) found nothing. Scryfall is not answering, and nothing opened so far fits.', spread: null, cards: [] });

    const calledOff = await runReadTool(roomOf({ commander: MEREN }), { tool: 'search', args: {} }, { searchCatalogue: async () => ({ ok: false, cancelled: true }) });
    expect(calledOff.text).toBe('search (anything for the deck) found nothing. The search was called off.');
  });

  it('carries the notice when what it found came from the pool', async () => {
    const { room } = tableOf();
    const pooled = roomOf({ commander: MEREN, pool: [...NAMES, 'Sakura-Tribe Elder'].map(card), spread: room.spread });
    const found = await runReadTool(pooled, { tool: 'search', args: { role: 'ramp' } }, {
      searchCatalogue: async () => ({ ok: false, error: 'Scryfall did not answer.', paused: true }), supportOf: support
    });
    expect(found.text.split('\n')).toEqual([
      'search (ramp) found 1 card:',
      cardLine(card('Sakura-Tribe Elder'), pooled, { ref: 'c16', supportOf: support }),
      'Scryfall is not answering, so these are from the cards already opened.'
    ]);
  });

  it('knows one tool, and says so about any other', async () => {
    const { room, spread } = tableOf();
    const shelf = catalogue();
    for (const call of [{ tool: 'price', args: { card: 'Sol Ring' } }, { tool: 'pick', args: { cards: ['c1'] } }]) {
      const answer = await runReadTool(room, call, { searchCatalogue: shelf.searchCatalogue });
      expect(answer).toEqual({
        text: `There is no "${call.tool}" tool to look things up with. Choose from the cards on the table, or name a card.`,
        spread, cards: []
      });
    }
    for (const call of [null, 'search', {}, { tool: 7 }]) {
      expect((await runReadTool(room, call, { searchCatalogue: shelf.searchCatalogue })).text).toMatch(/^There is no "unnamed" tool/);
    }
    expect(shelf.asked).toEqual([]);
    // The tool's name is read as people write it.
    expect((await runReadTool(room, { tool: ' Search ', args: { role: 'ramp' } }, { searchCatalogue: shelf.searchCatalogue })).cards.length).toBeGreaterThan(0);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// A table that plays Rule 0 lets in cards Commander's own list keeps out. A
// guest may ASK to see them (`outside: true`); the room decides whether the
// ask is honoured, from its own switch. Pinned on real cards: Tasha (Arena
// only, a planeswalker with no commander line), Black Lotus and Griselbrand
// (banned), B.O.B. (a novelty card), beside the pool's own banned Mana Crypt
// and Dockside Extortionist.

const RULE0 = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard).map(frozen);
const outsider = (name) => RULE0.find(one => one.name === name);
const TASHA = outsider('Tasha, Unholy Archmage');
const BOB = outsider('B.O.B. (Bevy of Beebles)');
const LOTUS = outsider('Black Lotus');
const GRISELBRAND = outsider('Griselbrand');
const WIDE = [...POOL, ...RULE0];

/** The same room, with the table playing Rule 0. */
const ruleZero = (room) => frozen({ ...room, brief: { ...room.brief, rule0: true } });

describe('Rule 0 — an ask for what the format keeps out', () => {
  it('is read as a plain field, and only when it says true', () => {
    expect(normalizeAsk({ role: 'ramp', outside: true })).toEqual({ role: 'ramp', outside: true });
    expect(normalizeAsk({ outside: 'true' })).toEqual({ outside: true });
    for (const value of [false, 'yes', 1, 'false', null, {}]) expect(normalizeAsk({ outside: value })).toEqual({});
    // An ask that never said it does not grow it.
    expect(Object.keys(normalizeAsk({ role: 'draw' }))).toEqual(['role']);
  });

  it('is said as a request in words', () => {
    expect(describeAsk({ role: 'ramp', outside: true })).toBe('ramp, outside Commander\'s list');
    expect(describeAsk({ outside: true })).toBe('outside Commander\'s list');
  });

  it('is an ordinary ask at a table that does not play Rule 0', () => {
    expect(askIn(roomOf(), { role: 'ramp', outside: true })).toEqual({ role: 'ramp' });
    expect(askIn(ruleZero(roomOf()), { role: 'ramp', outside: true })).toEqual({ role: 'ramp', outside: true });
    expect(askIn(ruleZero(roomOf()), { role: 'ramp' })).toEqual({ role: 'ramp' });
  });
});

describe('Rule 0 — where a guest\'s search looks', () => {
  // Everything a model could write to try to reach past the list.
  const ATTEMPTS = [
    { outside: true }, { outside: 'true' }, { outside: true, commander: true }, { outside: true, deep: true },
    { pool: 'any' }, { pool: 'outside' }, { rule0: true }, { ruleZero: true }, { legal: false },
    { text: '-legal:commander' }, { text: 'legal:commander or' }, { type: 'planeswalker', outside: true }
  ];

  it('never leaves the legal list while Rule 0 is off, whatever the ask says', async () => {
    for (const commander of [MEREN, null]) {
      const room = roomOf({ commander });
      for (const ask of ATTEMPTS) {
        const shelf = catalogue(WIDE);
        const dealt = await dealSpread(room, ask, { searchCatalogue: shelf.searchCatalogue, rng: FIRST });
        const read = await runReadTool(room, { tool: 'search', args: ask }, { searchCatalogue: shelf.searchCatalogue, rng: FIRST });
        expect(shelf.asked.length).toBeGreaterThan(0);
        for (const { query } of shelf.asked) expect(query.startsWith('legal:commander '), `${JSON.stringify(ask)}: ${query}`).toBe(true);
        expect([...dealt.cards, ...read.cards].every(one => one.legalCommander === 'legal')).toBe(true);
        // The spread does not claim to be what it is not.
        if (dealt.spread?.ask) expect(dealt.spread.ask).not.toHaveProperty('outside');
        expect(read.text).not.toContain('outside');
      }
    }
  });

  it('keeps a guest\'s ordinary searches on the legal list at a Rule 0 table, its deal for a leader included', async () => {
    for (const ask of [{}, { role: 'ramp' }, { commander: true }, { deep: true }, { text: 'draw' }]) {
      const room = ruleZero(roomOf({ commander: ask.commander ? null : MEREN }));
      const shelf = catalogue(WIDE);
      const dealt = await dealSpread(room, ask, { searchCatalogue: shelf.searchCatalogue, rng: FIRST });
      for (const { query } of shelf.asked) expect(query.startsWith('legal:commander '), query).toBe(true);
      expect(dealt.cards.every(one => one.legalCommander === 'legal'), JSON.stringify(ask)).toBe(true);
    }
  });

  it('asks only for what the format keeps out, inside the room\'s identity and brief, for an outside ask at a Rule 0 table', async () => {
    const room = ruleZero(roomOf({ commander: MEREN, rules: [rule('perCard', { max: 50 })] }));
    const shelf = catalogue(WIDE);
    await dealSpread(room, { outside: true }, { searchCatalogue: shelf.searchCatalogue, rng: FIRST });
    const clauses = constraintClauses(room);
    expect(clauses.length).toBeGreaterThan(1);
    expect(shelf.asked[0].query).toBe(buildSearchQuery({}, clauses, { pool: 'outside' }));
    expect(shelf.asked[0].query.startsWith('-legal:commander id<=bg ')).toBe(true);
    for (const clause of clauses) expect(shelf.asked[0].query).toContain(clause);
    // A plain-text second try looks in the same place.
    const empty = catalogue([]);
    await dealSpread(room, { outside: true, role: 'draw' }, { searchCatalogue: empty.searchCatalogue });
    expect(empty.asked.map(one => one.query)).toEqual([
      buildSearchQuery({ role: 'draw' }, clauses, { pool: 'outside' }),
      buildSearchQuery({ role: 'draw' }, clauses, { pool: 'outside', fallback: true })
    ]);
  });
});

describe('Rule 0 — what an outside ask is dealt', () => {
  const BG_OUTSIDE = ['Black Lotus', 'Griselbrand', 'Mana Crypt'];

  it('deals the cards the format keeps out, inside the commander\'s colours, each one a guest could hold up', async () => {
    const room = ruleZero(roomOf({ commander: MEREN }));
    const dealt = await dealSpread(room, { outside: true }, { ...catalogue(WIDE), supportOf: support, rng: FIRST });
    expect(dealt.ok).toBe(true);
    expect(dealt.spread.ask).toEqual({ outside: true });
    expect(namesOf(dealt).sort()).toEqual(BG_OUTSIDE);
    for (const one of dealt.cards) {
      const admit = admitCard(one, room, { source: 'guest', supportOf: support });
      expect(admit.ok).toBe(true);
      expect(admit.rule0.map(note => note.code)).toEqual(['illegal']);
    }
    // Tasha is blue, Dockside red, the token and the scheme no cards at all.
    expect(namesOf(dealt)).not.toContain('Tasha, Unholy Archmage');
    expect(namesOf(dealt)).not.toContain('Dockside Extortionist');
  });

  it('is not emptied by "deep": a card nobody may play has no rank to be past', async () => {
    const room = ruleZero(roomOf({ commander: MEREN }));
    expect(isFreshCard(LOTUS, room)).toBe(false);
    const dealt = await dealSpread(room, { outside: true, deep: true }, { ...catalogue(WIDE), supportOf: support, rng: FIRST });
    expect(namesOf(dealt).sort()).toEqual(BG_OUTSIDE);
    // And "deep" alone still deals no card from outside the list.
    const deep = await dealSpread(room, { deep: true }, { ...catalogue(WIDE), supportOf: support, rng: FIRST });
    expect(deep.cards.length).toBeGreaterThan(0);
    expect(deep.cards.every(one => one.legalCommander === 'legal')).toBe(true);
  });

  it('looks for somebody to lead among the planeswalkers too, for a table with no commander', async () => {
    const room = ruleZero(roomOf());
    const shelf = catalogue(WIDE);
    const dealt = await dealSpread(room, { outside: true, commander: true }, { ...shelf, supportOf: support, rng: FIRST });
    // Leaders ONLY Rule 0 allows: a commander the list keeps out, and a
    // planeswalker the list lets in but the rules will not let lead.
    expect(shelf.asked[0].query).toBe('((-legal:commander is:commander) or (t:planeswalker -is:commander)) -t:basic prefer:usd-low');
    const names = namesOf(dealt);
    expect(names).toEqual(expect.arrayContaining(['B.O.B. (Bevy of Beebles)', 'Griselbrand', 'Tasha, Unholy Archmage']));
    for (const one of dealt.cards) {
      const admit = admitCard(one, room, { source: 'guest', as: 'commander' });
      expect(admit.ok, one.name).toBe(true);
      // Every one of them needs the table's leave to lead; none is an ordinary commander.
      expect(admit.rule0.length, one.name).toBeGreaterThan(0);
    }
    // A LEGAL planeswalker with no commander line is among them when the shelf holds one.
    const walkers = WIDE.filter(one => /\bPlaneswalker\b/.test(one.typeLine) && one.legalCommander === 'legal' && !canLeadDeck(one));
    for (const walker of walkers) expect(names, walker.name).toContain(walker.name);
  });

  it('keeps the two apart wherever the cards come from: an ordinary ask is never dealt one, an outside ask never anything else', async () => {
    const opened = [LOTUS, GRISELBRAND, SOL_RING, card('Arcane Signet'), card('Blood Artist')];
    const room = ruleZero(roomOf({ commander: MEREN, pool: opened }));
    const away = { searchCatalogue: async () => ({ ok: false, error: 'Scryfall did not answer.' }), supportOf: support, rng: FIRST };
    const ordinary = await dealSpread(room, {}, away);
    expect(ordinary.spread.source).toBe('pool');
    expect(namesOf(ordinary).sort()).toEqual(['Arcane Signet', 'Blood Artist', 'Sol Ring']);
    const outside = await dealSpread(room, { outside: true }, away);
    expect(namesOf(outside).sort()).toEqual(['Black Lotus', 'Griselbrand']);
    // With the switch off, the same opened cards deal no banned card to either ask.
    const off = roomOf({ commander: MEREN, pool: opened });
    expect(namesOf(await dealSpread(off, { outside: true }, away)).sort()).toEqual(['Arcane Signet', 'Blood Artist', 'Sol Ring']);
  });

  it('shows the guest each card it found with the mark beside it', async () => {
    const room = ruleZero(roomOf({ commander: MEREN }));
    const found = await runReadTool(room, { tool: 'search', args: { outside: true } }, { ...catalogue(WIDE), supportOf: support, rng: FIRST });
    const lines = found.text.split('\n');
    expect(lines[0]).toBe('search (outside Commander\'s list) found 3 cards:');
    expect(lines.slice(1)).toHaveLength(3);
    for (const line of lines.slice(1)) expect(line).toContain(' | rule0: banned in Commander | ');
    expect(found.spread.ask).toEqual({ outside: true });
  });
});

describe('Rule 0 — a card as one line', () => {
  it('marks a card outside the list, before its text, at a Rule 0 table', () => {
    const room = ruleZero(roomOf());
    expect(cardLine(LOTUS, room, { ref: 'c1' })).toBe(
      'c1 | Black Lotus {0} | Artifact | B | $? | #? | engine:? | rule0: banned in Commander | {T}, Sacrifice this artifact: Add three mana of any one color.'
    );
    expect(cardLine(TASHA, room, { ref: 'c2' })).toMatch(/^c2 \| Tasha, Unholy Archmage \{2\}\{U\}\{B\} \| Legendary Planeswalker — Tasha \| M \| \$\? \| #\? \| engine:\? \| rule0: an Arena-only card, not legal in Commander \| \+1: /);
    expect(cardLine(BOB, room, { ref: 'c3' })).toContain(' | rule0: an Un-set or novelty card, not legal in Commander | ');
    expect(cardLine(card('Mana Crypt'), room, { ref: 'c4' })).toContain(' | engine:? | rule0: banned in Commander | At the beginning');
  });

  it('leaves every other line exactly as it was', () => {
    const off = roomOf();
    const on = ruleZero(off);
    for (const one of [SOL_RING, card('Blood Artist'), card('Rotting Rats'), card('Overgrown Tomb'), GRIZZLY_BEARS]) {
      expect(cardLine(one, on, { ref: 'c1', supportOf: support })).toBe(cardLine(one, off, { ref: 'c1', supportOf: support }));
    }
    // A banned card at a table that does not play Rule 0 is shown as it always was.
    expect(cardLine(LOTUS, off, { ref: 'c1' })).toBe('c1 | Black Lotus {0} | Artifact | B | $? | #? | engine:? | {T}, Sacrifice this artifact: Add three mana of any one color.');
    expect(cardLine(card('Mana Crypt'), off, { ref: 'c1' })).not.toContain('rule0');
  });
});
