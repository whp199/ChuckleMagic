// src/services/hangoutConstraints.js — the brief's rules, and the one gate a
// card goes through to enter a deck (0.96.0).
//
// THE PROBLEM THIS SOLVES. A Brew Night deck is built by four hands: the
// player's, a guest's offer, the scripted partner's and the auto-filler's.
// Let each of them check a card its own way and they drift, and the drift
// shows at the table: a guest holds up a card the room then refuses, the
// filler slips in a card the brief forbids, the price meter says one thing
// and the refusal another. So there is ONE gate, `admitCard`, and everything
// that puts a card in a deck asks it first.
//
// The gate knows two kinds of rule, and the difference is who may break one:
//
//   * FORMAT rules are Commander's own — legal in the format, inside the
//     commander's colour identity, one copy of a card, a hundred cards. They
//     bind everyone and nobody may let one through, the player included: a
//     deck that breaks one cannot be played.
//
//     0.97.0 — WITH ONE DOOR IN IT: RULE 0. A table may agree to cards the
//     format does not allow — a banned card, an Arena-only one, a commander
//     the rules would not let lead. That is not a creative rule (it loosens,
//     it does not narrow) and not an exception to one, so it is neither a
//     row of `RULES` nor a recorded exception: it is one switch on the
//     brief, `brief.rule0`, which only the player can set. While it is on,
//     two format rules — the legal list, and who may lead — stop refusing
//     and start MARKING (`rule0` on the gate's answer). Colour identity, one
//     copy and a hundred cards are untouched: nobody asked the table about
//     those. Which cards are in under Rule 0 is never written down — it is
//     read off the deck (`ruleZeroCards`), so a save, an undo or a list
//     pasted in cannot disagree with it.
//   * CREATIVE rules are the brief's — a budget, a price cap, a rarity, a
//     letter. They are the game the table agreed to play. A guest and the
//     auto-filler are held to every one. The player alone may "add anyway",
//     and the room writes that down as a counted exception rather than
//     pretend the rule was kept.
//
// Four choices shape the rest:
//
//   * A RULE IS WRITTEN ONCE AND READ FOUR WAYS. Each kind is one row of
//     `RULES`: how its numbers are read and clamped, the Scryfall fragment
//     that brings back cards which fit it, the judgement of one card, and the
//     words for all of them. Write those in four files and the search deals a
//     card its own gate refuses, in a sentence that names a different number.
//   * UNKNOWN IS NOT NO. A card read back from the match cache has no price;
//     a printing can have none at all; the engine index may not have loaded.
//     A rule that cannot be checked is neither kept nor broken: it is
//     `pending`. The player is told and may go on. A guest and the filler may
//     not — an offer is a promise that the card fits, and nobody can promise
//     what nobody could check.
//   * THE SEARCH NARROWS, THE GATE DECIDES. The fragments exist so a search
//     brings back cards that will mostly pass. They are not the rule. Four
//     kinds have no fragment at all — what was opened, the play rank and the
//     engine index, because Scryfall knows none of them, and the banned
//     list, because a handful of names out of a page of 175 is not worth
//     writing a player's typing into a query for. A price cap matches a card
//     on a foil price the room does not charge, and a name typed by a guest
//     arrives without any search. Every card is judged here whatever fetched
//     it.
//   * A THEME IS A GOAL, NOT A FENCE. `tribe` and `theme` count the cards
//     that are on theme, fill a meter and steer what the table is dealt. They
//     never refuse a card: a Zombie deck with no removal in it because the
//     removal was not a Zombie is a worse deck and a worse evening.
//
// THE DECK'S FOUR SIMPLEST QUESTIONS — who leads it, who stands beside them,
// how many cards it holds, how many copies a card may have — are answered
// in this file although `deckRules.js` is where a caller looks for them (it
// hands them on). The gate cannot answer for a card without them, and the
// deck's arithmetic cannot fill a deck without the gate; kept here, the two
// files lean on each other in one direction only.
//
// THE FRAGMENTS are Scryfall's documented forms (`usd<=`, `r<=`, `set:`,
// `mv<=`, `mv:odd`, `name:/^x/`). Each was asked of the live service on
// 2026-11-27 and narrowed the search without a warning — and with
// `prefer:usd-low` a rarity or a set fragment brings back a printing that
// matches it, not merely a card that has one. Even so, a fragment Scryfall
// one day stops taking costs a search its narrowing and nothing else,
// because the gate does not rely on it.
//
// PURE. A card, a room and plain options in; plain objects out. No fetch, no
// storage, no clock and no `Math.random()` — the one random choice, which
// brief to deal, is seeded by the caller. Nothing handed in is written to,
// and a room with a field missing is read as a room with that field empty.

import { COLOR_ORDER } from './hangoutTypes';
import { frontNameOf, isBasicLand, isLand, priceOf } from './cardCatalogue';
import {
  buildSearchQuery, identityClause, matchesTheme, matchesTribe, sanitizeQueryText, themeByKey, tribeWord
} from './cardQuery';
import { mulberry32, seedFrom } from './packCollation';
import { backgroundPair, canLeadDeck, chooseBackground, commandPair, isBackground, pairRefusal, partnerAbility, takesSecondCommander } from '../engine/commanderPermission';

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const clamp = (n, [low, high]) => Math.min(high, Math.max(low, n));

// A name with its accents folded, its typographic apostrophes straightened
// and its quotation marks gone: "Lórien Revealed" as a player types it.
const fold = (text) => String(text ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2018\u2019]/g, "'").replace(/["\u201C\u201D]/g, '')
  .replace(/\s+/g, ' ').trim().toLowerCase();

// What a sentence calls a card: a two-faced card by its front face.
const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || 'That card';

// Singleton is counted on the oracle id — the same card in two printings is
// one card. A record without one answers for itself alone.
const keyOf = (card) => card?.oracleId || card?.id || '';

const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const centsOf = (amount) => Math.round(amount * 100);
const centsText = (cents) => String(Math.abs(cents) % 100).padStart(2, '0');

// A rule's number the way a person says it: $1, $0.50, $1,000.
const dollars = (amount) => {
  const cents = centsOf(amount);
  return cents % 100 === 0 ? `$${grouped(cents / 100)}` : `$${grouped(Math.trunc(cents / 100))}.${centsText(cents)}`;
};

// A card's price, always to the cent: $41.00.
const priced = (amount) => {
  const cents = centsOf(amount);
  return `$${grouped(Math.trunc(cents / 100))}.${centsText(cents)}`;
};

const counted = (n, word) => `${grouped(n)} ${word}${n === 1 ? '' : 's'}`;

const joined = (words, last = 'and') => (words.length < 2
  ? words.join('')
  : `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`);

// Names for a chip: three at most, then a count, so a chip stays a chip.
const listed = (names) => (names.length <= 3 ? joined(names) : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`);

const COLOUR_WORD = Object.freeze({ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' });

const inOrder = (colours) => COLOR_ORDER.filter(colour => listOf(colours).includes(colour));

// An identity in words: 'black-green', 'colourless', 'five-colour'.
const coloursOf = (identity) => {
  const held = inOrder(identity);
  if (!held.length) return 'colourless';
  if (held.length === COLOR_ORDER.length) return 'five-colour';
  return held.map(colour => COLOUR_WORD[colour]).join('-');
};

const within = (inner, outer) => listOf(inner).every(colour => outer.includes(colour));

const capitalised = (text) => text.replace(/(^|[ -])([a-z])/g, (_all, gap, letter) => gap + letter.toUpperCase());
const sentenceCase = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// ─── The deck's four simplest questions ─────────────────────────────────────

/** How many cards a Commander deck holds, the commander among them. */
export const DECK_SIZE = 100;

// A card id can be any string a save file held, "constructor" included.
const cardAt = (room, id) => (typeof id === 'string' && id && isObject(room?.cards) && Object.hasOwn(room.cards, id)
  ? room.cards[id] || null
  : null);

// An entry is at least a card: a quantity nobody can read is one, not none.
const qtyOf = (entry) => (Number.isFinite(entry?.qty) ? Math.max(0, Math.floor(entry.qty)) : 1);

/** The deck's commander as a card, or null before one is crowned. */
export const commanderOf = (room) => cardAt(room, room?.deck?.commanderId);

/** The second commander — a Background or a partner (cluster 550) — as a card, or null. */
export const backgroundOf = (room) => cardAt(room, room?.deck?.backgroundId);

/**
 * Every card of the deck with how many of it there are: the commander, a
 * Background, then the entries. `{ slot, cardId, card, qty, entry }`, where
 * `slot` is 'commander' | 'background' | 'main' and `card` is null for an id
 * the room holds no record of.
 */
export const deckCardsOf = (room) => {
  const deck = isObject(room?.deck) ? room.deck : {};
  const held = [];
  for (const slot of ['commander', 'background']) {
    const cardId = deck[`${slot}Id`];
    if (typeof cardId === 'string' && cardId) held.push({ slot, cardId, card: cardAt(room, cardId), qty: 1, entry: null });
  }
  for (const entry of listOf(deck.entries)) {
    if (!entry || typeof entry.cardId !== 'string' || !entry.cardId) continue;
    const qty = qtyOf(entry);
    if (qty) held.push({ slot: 'main', cardId: entry.cardId, card: cardAt(room, entry.cardId), qty, entry });
  }
  return held;
};

/** How many cards the deck holds: the commander, a Background and every entry's quantity. */
export const deckCount = (room) => deckCardsOf(room).reduce((n, held) => n + held.qty, 0);

const NUMBER_WORDS = Object.freeze({
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20
});

// The two printed ways a card lifts the one-copy rule for itself: "A deck can
// have any number of cards named Rat Colony." and "A deck can have up to nine
// cards named Nazgûl."
const ANY_NUMBER = /\bA deck can have any number of cards named\b/i;
const UP_TO = /\bA deck can have up to (\w+) cards named\b/i;

/**
 * How many copies of a card one deck may run: 1, unless the card is a basic
 * land or says a deck can have any number of it (Infinity), or says how many
 * (nine for Nazgûl, seven for Seven Dwarves).
 */
export const copyLimit = (card) => {
  if (isBasicLand(card)) return Infinity;
  const text = String(card?.rulesText || '');
  if (ANY_NUMBER.test(text)) return Infinity;
  const said = text.match(UP_TO);
  if (!said) return 1;
  const word = said[1].toLowerCase();
  const n = Object.hasOwn(NUMBER_WORDS, word) ? NUMBER_WORDS[word] : Number(word);
  return Number.isInteger(n) && n > 0 ? n : 1;
};

/**
 * The colour identity the deck is held to: the commander's, joined with a
 * Background's, in WUBRG order. null before a commander is crowned — an
 * identity nobody has chosen yet is not the colourless one.
 */
export const identityOf = (room) => {
  const commander = commanderOf(room);
  if (!commander) return null;
  return inOrder([...listOf(commander.colorIdentity), ...listOf(backgroundOf(room)?.colorIdentity)]);
};

// Who a sentence about the identity names: "Wilson, Refined Grizzly and Agent
// of the Iron Throne".
const leadersOf = (room) => joined([commanderOf(room), backgroundOf(room)].filter(Boolean).map(calledOf));

/**
 * What the deck comes to, commander included: `{ total, unpriced }`. Basic
 * lands are free — the room hands them out. `unpriced` names the cards with
 * no price on record, each once; they are left out of the total, not counted
 * as nothing, and a caller should say so beside the number.
 */
export const spendOf = (room) => {
  let cents = 0;
  const unpriced = [];
  for (const { card, qty } of deckCardsOf(room)) {
    if (!card || isBasicLand(card)) continue;
    const cost = priceOf(card);
    if (cost === null) {
      const name = calledOf(card);
      if (!unpriced.includes(name)) unpriced.push(name);
    } else {
      cents += centsOf(cost) * qty;
    }
  }
  return { total: cents / 100, unpriced };
};

// ─── Reading a rule's numbers ───────────────────────────────────────────────

/** How far each rule's numbers may go, and how long its lists may be. */
export const CONSTRAINT_LIMITS = Object.freeze({
  budget: Object.freeze([1, 100000]),
  perCard: Object.freeze([0.01, 10000]),
  minRank: Object.freeze([100, 20000]),
  mvCap: Object.freeze([1, 12]),
  goal: Object.freeze([5, 60]),
  names: 40,
  nameLength: 80,
  codes: 12
});

/** The density a tribe or a theme is asked for when the rule names no number. */
export const DEFAULT_GOALS = Object.freeze({ tribe: 25, theme: 20 });

// A number as a model or a person writes one: 50, "50", "$1,000", "2.50".
const numberOf = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const text = value.replace(/[$,\s]/g, '');
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text) ? Number(text) : null;
};

// An amount of money: nothing, or less than nothing, is not a cap.
const amountOf = (value, range) => {
  const n = numberOf(value);
  return n === null || n <= 0 ? null : clamp(centsOf(n) / 100, range);
};

const wholeOf = (value, range) => {
  const n = numberOf(value);
  return n === null || n < 0 ? null : clamp(Math.round(n), range);
};

const goalOf = (value, fallback) => wholeOf(value, CONSTRAINT_LIMITS.goal) ?? fallback;

const COLOUR_LETTER = Object.freeze({
  w: 'W', white: 'W', u: 'U', blue: 'U', b: 'B', black: 'B', r: 'R', red: 'R', g: 'G', green: 'G'
});
const NO_COLOUR = new Set(['c', 'colorless', 'colourless']);

// An identity from letters or words: ['B', 'G'], 'bg', 'black, green', [].
// One word that is not a colour and the whole thing is unreadable — half an
// identity is a different identity, not a near miss.
const identityFrom = (value) => {
  let given = null;
  if (Array.isArray(value)) given = value;
  else if (typeof value === 'string' && value.trim()) {
    const text = value.trim();
    given = /^[wubrgc]+$/i.test(text) ? [...text] : text.split(/[^a-z]+/i);
  }
  if (!given) return null;
  const held = new Set();
  for (const item of given) {
    const word = String(item ?? '').trim().toLowerCase();
    if (!word || NO_COLOUR.has(word)) continue;
    if (!Object.hasOwn(COLOUR_LETTER, word)) return null;
    held.add(COLOUR_LETTER[word]);
  }
  return inOrder([...held]);
};

// A name is kept as a person would write it on a list: no quotation marks
// round it or inside it, no control characters, one space between words.
const cardNames = (value) => {
  const given = typeof value === 'string' ? [value] : listOf(value);
  const names = [];
  const seen = new Set();
  for (const item of given) {
    if (typeof item !== 'string') continue;
    const name = item.replace(/["\u201C\u201D\\]/g, '').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim();
    const key = fold(name);
    if (!key || name.length > CONSTRAINT_LIMITS.nameLength || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length === CONSTRAINT_LIMITS.names) break;
  }
  return names;
};

// Set codes go into a search as `set:<code>`: plain codes only.
const setCodes = (value) => {
  const given = typeof value === 'string' ? value.split(/[\s,]+/) : listOf(value);
  const codes = [];
  for (const item of given) {
    const code = typeof item === 'string' ? item.trim().toLowerCase() : '';
    if (!/^[a-z0-9]{2,8}$/.test(code) || codes.includes(code)) continue;
    codes.push(code);
    if (codes.length === CONSTRAINT_LIMITS.codes) break;
  }
  return codes;
};

// Scryfall's own order, which is what `r<=` compares on.
const RARITY_ORDER = Object.freeze(['common', 'uncommon', 'rare', 'special', 'mythic', 'bonus']);
// A cap at mythic caps nothing worth a rule, so it is not one.
const RARITY_CAPS = Object.freeze(['common', 'uncommon', 'rare']);
const RARITY_SAID = Object.freeze({
  common: 'a common', uncommon: 'an uncommon', rare: 'a rare', special: 'a special printing',
  mythic: 'a mythic rare', bonus: 'a bonus-sheet card'
});
const RARITY_RULE = Object.freeze({
  common: Object.freeze({ label: 'Commons only', named: 'the commons-only rule' }),
  uncommon: Object.freeze({ label: 'Commons and uncommons', named: 'the commons-and-uncommons rule' }),
  rare: Object.freeze({ label: 'No mythics', named: 'the no-mythics rule' })
});

const rarityCap = (value) => {
  const word = typeof value === 'string' ? value.trim().toLowerCase().replace(/s$/, '') : '';
  return RARITY_CAPS.includes(word) ? word : null;
};

const parityOf = (value) => {
  if (typeof value === 'boolean') return value;
  const word = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return word === 'odd' ? true : word === 'even' ? false : null;
};

const letterOf = (value) => {
  const letters = fold(typeof value === 'string' ? value : '').replace(/[^a-z]/g, '');
  return letters.length === 1 ? letters.toUpperCase() : null;
};

// ─── Judging one card ───────────────────────────────────────────────────────

// A judgement is null when the card fits, and otherwise says in one plain
// sentence that it breaks the rule or that nobody could check.
const broken = (text) => ({ fits: false, text });
const unchecked = (text) => ({ fits: null, text });

const SUPPORT_LEVELS = Object.freeze(['full', 'partial', 'none', 'unknown']);

/**
 * The level the engine index gives a card, through the caller's `supportOf`:
 * 'full' | 'partial' | 'none' | 'unknown'. Callers hand `supportOf` over in
 * two shapes — the index's own answer `{ level }`, or the bare level a
 * reducer was sent with an action — and one that is missing, or throws, or
 * answers anything else, has told us nothing: 'unknown'.
 */
export const supportLevelOf = (card, supportOf) => {
  if (typeof supportOf !== 'function') return 'unknown';
  try {
    const support = supportOf(card);
    const level = typeof support === 'string' ? support : support?.level;
    return SUPPORT_LEVELS.includes(level) ? level : 'unknown';
  } catch {
    return 'unknown';
  }
};

// Opened means opened: this printing, or the same card in another one.
const wasOpened = (room, card) => {
  const pool = listOf(room?.pool);
  if (pool.includes(card.id)) return true;
  const key = keyOf(card);
  return pool.some(id => keyOf(cardAt(room, id)) === key);
};

// What the deck would come to with this card in it, in cents. A card going
// to the command zone takes the place of the one there, and a card crowned
// from the ninety-nine moves — it is not bought twice.
const spendWith = (room, card, slot) => {
  const key = keyOf(card);
  let cents = centsOf(priceOf(card));
  for (const held of deckCardsOf(room)) {
    if (!held.card || isBasicLand(held.card)) continue;
    const cost = priceOf(held.card);
    if (cost === null) continue;
    if (slot !== 'main' && held.slot === slot) continue;
    const moving = slot !== 'main' && held.slot === 'main' && keyOf(held.card) === key;
    cents += centsOf(cost) * (moving ? held.qty - 1 : held.qty);
  }
  return cents;
};

// A card's mana value. Every record carries one; a thing that does not is
// read as costing nothing rather than as costing "undefined".
const manaValueOf = (card) => (Number.isFinite(card?.cmc) ? Math.max(0, card.cmc) : 0);

const firstLetter = (card) => fold(calledOf(card)).replace(/[^a-z0-9]/g, '').charAt(0).toUpperCase();

// One row per kind. `read` turns raw params into clean ones (null when they
// cannot be used); `describe` is the rule as a chip says it; `named` is the
// rule inside a sentence, for the kinds whose sentences name it; `clauses` is
// its Scryfall fragment, where it has one; `judge` is the rule applied to one
// card. `ctx` is `{ room, slot, supportOf, identity, seated }`, `seated`
// being true when the card is already in the deck. The two kinds that never
// refuse have `counts` instead of `judge`, and a `title` for their meter.
//
// Basic lands pass every rule here but the banned list: the room hands them
// out for nothing, every deck needs them, and a brief that could refuse a
// Swamp could leave a deck with no way to be finished.
const RULES = {
  budget: {
    family: 'boundary', label: 'Deck budget', hard: true,
    read: (p) => {
      const total = amountOf(p.total ?? p.max, CONSTRAINT_LIMITS.budget);
      return total === null ? null : { total };
    },
    describe: ({ total }) => `${dollars(total)} deck`,
    named: ({ total }) => `the ${dollars(total)} budget`,
    judge: (card, params, ctx) => {
      // A budget is a fact about the whole deck. Of a card already in it
      // there is nothing to say that is not true of every other card.
      if (ctx.seated || isBasicLand(card)) return null;
      const name = calledOf(card);
      if (priceOf(card) === null) return unchecked(`${name} has no price on record, so ${RULES.budget.named(params)} cannot be checked.`);
      const after = spendWith(ctx.room, card, ctx.slot);
      if (after <= centsOf(params.total)) return null;
      return broken(`${name} is ${priced(priceOf(card))} — that takes the deck to ${priced(after / 100)}, over ${RULES.budget.named(params)}.`);
    }
  },
  perCard: {
    family: 'boundary', label: 'Price cap per card', hard: true,
    read: (p) => {
      const max = amountOf(p.max ?? p.total, CONSTRAINT_LIMITS.perCard);
      return max === null ? null : { max };
    },
    describe: ({ max }) => `${dollars(max)} a card`,
    named: ({ max }) => `the ${dollars(max)}-a-card rule`,
    judge: (card, params) => {
      if (isBasicLand(card)) return null;
      const name = calledOf(card);
      const cost = priceOf(card);
      if (cost === null) return unchecked(`${name} has no price on record, so ${RULES.perCard.named(params)} cannot be checked.`);
      return centsOf(cost) > centsOf(params.max) ? broken(`${name} is ${priced(cost)} — over ${RULES.perCard.named(params)}.`) : null;
    }
  },
  colors: {
    family: 'boundary', label: 'Colours', hard: true,
    read: (p) => {
      const identity = identityFrom(p.identity ?? p.colors ?? p.colours);
      return identity ? { identity } : null;
    },
    describe: ({ identity }) => (identity.length === 1 ? `Mono-${COLOUR_WORD[identity[0]]}` : sentenceCase(coloursOf(identity))),
    judge: (card, { identity }, ctx) => {
      // Once a commander is crowned its identity is the format's rule and
      // this one has nothing left to add — except to the next commander,
      // whose colours would replace the ones the deck is held to.
      if (ctx.identity !== null && ctx.slot === 'main') return null;
      if (within(card.colorIdentity, identity)) return null;
      return broken(`${calledOf(card)} is ${coloursOf(card.colorIdentity)} — the brief keeps to ${coloursOf(identity)}.`);
    }
  },
  banned: {
    family: 'boundary', label: 'Banned cards', hard: true,
    read: (p) => {
      const names = cardNames(p.names ?? p.name ?? p.cards);
      return names.length ? { names } : null;
    },
    describe: ({ names }) => (names.length <= 2 ? `No ${joined(names, 'or')}` : `${names.length} cards banned`),
    judge: (card, { names }) => {
      const banned = new Set(names.map(fold));
      const answers = [card.name, calledOf(card), ...listOf(card.cardFaces).map(face => face?.name)];
      return answers.some(name => name && banned.has(fold(name))) ? broken(`${calledOf(card)} is on the brief's banned list.`) : null;
    }
  },
  sets: {
    family: 'boundary', label: 'Sets', hard: true,
    read: (p) => {
      const codes = setCodes(p.codes ?? p.sets ?? p.code);
      return codes.length ? { codes } : null;
    },
    describe: ({ codes }) => (codes.length <= 3 ? `Only ${joined(codes.map(code => code.toUpperCase()))}` : `Only ${codes.length} sets`),
    named: () => 'the sets rule',
    clauses: ({ codes }) => [codes.length === 1 ? `set:${codes[0]}` : `(${codes.map(code => `set:${code}`).join(' or ')})`],
    judge: (card, params) => {
      if (isBasicLand(card)) return null;
      const name = calledOf(card);
      const set = String(card.set || '').toLowerCase();
      if (!set) return unchecked(`${name} has no set on record, so ${RULES.sets.named(params)} cannot be checked.`);
      // The rule is about the printing in hand: the same card from another
      // set is another search away, and the sentence says which this one is.
      return params.codes.includes(set) ? null : broken(`This ${name} is the ${set.toUpperCase()} printing — outside the sets the brief allows.`);
    }
  },
  rarity: {
    family: 'twist', label: 'Rarity cap', hard: true,
    read: (p) => {
      const max = rarityCap(p.max ?? p.rarity);
      return max ? { max } : null;
    },
    describe: ({ max }) => RARITY_RULE[max].label,
    named: ({ max }) => RARITY_RULE[max].named,
    clauses: ({ max }) => [`r<=${max}`],
    judge: (card, params) => {
      if (isBasicLand(card)) return null;
      const name = calledOf(card);
      const rank = RARITY_ORDER.indexOf(card.rarity);
      if (rank < 0) return unchecked(`${name} has no rarity on record, so ${RULES.rarity.named(params)} cannot be checked.`);
      return rank > RARITY_ORDER.indexOf(params.max) ? broken(`${name} is ${RARITY_SAID[card.rarity]} — over ${RULES.rarity.named(params)}.`) : null;
    }
  },
  opened: {
    family: 'twist', label: 'Only what we opened', hard: true,
    read: () => ({}),
    describe: () => 'Only what we opened',
    judge: (card, _params, ctx) => (isBasicLand(card) || wasOpened(ctx.room, card)
      ? null
      : broken(`${calledOf(card)} is not among the cards we opened.`))
  },
  deepCuts: {
    family: 'twist', label: 'Off the beaten path', hard: true,
    read: (p) => {
      const minRank = wholeOf(p.minRank ?? p.rank, CONSTRAINT_LIMITS.minRank);
      return minRank === null ? null : { minRank };
    },
    describe: ({ minRank }) => `No top ${grouped(minRank)}`,
    named: ({ minRank }) => `the no-top-${grouped(minRank)} rule`,
    judge: (card, params) => {
      if (isBasicLand(card)) return null;
      const name = calledOf(card);
      if (card.edhrecRank === null || card.edhrecRank === undefined) {
        // No rank because nobody plays it is the deepest cut there is. No
        // rank because the record never carried one is a question.
        return card.known?.rank === false
          ? unchecked(`${name} has no play rank on record, so ${RULES.deepCuts.named(params)} cannot be checked.`)
          : null;
      }
      return card.edhrecRank <= params.minRank
        ? broken(`${name} is the #${grouped(card.edhrecRank)} most-played card — inside the top ${grouped(params.minRank)} the brief rules out.`)
        : null;
    }
  },
  engineOnly: {
    family: 'twist', label: 'Engine-run only', hard: true,
    read: () => ({}),
    describe: () => 'Engine-run only',
    named: () => 'the engine-run rule',
    judge: (card, params, ctx) => {
      if (isBasicLand(card)) return null;
      const name = calledOf(card);
      const level = supportLevelOf(card, ctx.supportOf);
      if (level === 'full') return null;
      if (level === 'partial') return broken(`${name} is only partly engine-run — the brief is engine-run cards only.`);
      if (level === 'none') return broken(`${name} needs the AI judge — the brief is engine-run cards only.`);
      return unchecked(`${name} has not been measured against the engine, so ${RULES.engineOnly.named(params)} cannot be checked.`);
    }
  },
  mvCap: {
    family: 'twist', label: 'Mana value cap', hard: true,
    read: (p) => {
      const max = wholeOf(p.max ?? p.mv, CONSTRAINT_LIMITS.mvCap);
      return max === null ? null : { max };
    },
    describe: ({ max }) => `Mana value ${max} or less`,
    clauses: ({ max }) => [`mv<=${max}`],
    // A land needs no exemption written for it: its mana value is nothing,
    // and the lowest cap there is, is one.
    judge: (card, params) => (manaValueOf(card) > params.max
      ? broken(`${calledOf(card)} has mana value ${manaValueOf(card)} — the brief stops at ${params.max}.`)
      : null)
  },
  parity: {
    family: 'twist', label: 'Odd or even', hard: true,
    read: (p) => {
      const odd = parityOf(p.odd ?? p.parity);
      return odd === null ? null : { odd };
    },
    describe: ({ odd }) => `${odd ? 'Odd' : 'Even'} mana values only`,
    clauses: ({ odd }) => [`(mv:${odd ? 'odd' : 'even'} or t:land)`],
    judge: (card, params) => {
      if (isLand(card)) return null;
      const mv = manaValueOf(card);
      // Half a mana is neither: only a whole number is odd or even.
      const fits = Number.isInteger(mv) && (mv % 2 === 1) === params.odd;
      return fits ? null : broken(`${calledOf(card)} has mana value ${mv} — the brief wants ${params.odd ? 'odd' : 'even'} numbers only.`);
    }
  },
  initial: {
    family: 'twist', label: 'One letter', hard: true,
    read: (p) => {
      const letter = letterOf(p.letter ?? p.initial);
      return letter ? { letter } : null;
    },
    describe: ({ letter }) => `Names start with ${letter}`,
    clauses: ({ letter }) => [`(name:/^${letter.toLowerCase()}/ or t:land)`],
    judge: (card, params) => (isLand(card) || firstLetter(card) === params.letter
      ? null
      : broken(`${calledOf(card)} does not start with ${params.letter}.`))
  },
  tribe: {
    family: 'theme', label: 'Tribe', hard: false,
    read: (p) => {
      const type = tribeWord(p.type ?? p.tribe);
      return type ? { type, goal: goalOf(p.goal, DEFAULT_GOALS.tribe) } : null;
    },
    describe: ({ type, goal }) => `${capitalised(type)} tribal — ${goal} or more`,
    title: ({ type }) => `${capitalised(type)} tribal`,
    counts: (card, { type }) => matchesTribe(card, type)
  },
  theme: {
    family: 'theme', label: 'Theme', hard: false,
    read: (p) => {
      const theme = themeByKey(p.key ?? p.theme);
      return theme ? { key: theme.key, goal: goalOf(p.goal, DEFAULT_GOALS.theme) } : null;
    },
    describe: ({ key, goal }) => `${themeByKey(key).label} — ${goal} or more`,
    title: ({ key }) => themeByKey(key).label,
    counts: (card, { key }) => matchesTheme(card, key)
  }
};

const KIND_ORDER = Object.freeze(Object.keys(RULES));

// "per_card", "PerCard" and "percard" are one kind: a model that was shown
// the right spelling still writes all three.
const kindSlug = (kind) => (typeof kind === 'string' ? kind.toLowerCase().replace(/[^a-z]/g, '') : '');
const KIND_BY_SLUG = new Map(KIND_ORDER.map(kind => [kindSlug(kind), kind]));

/**
 * The kinds of rule a brief can hold. `family` is where a rule sits in the
 * brief (a boundary, a theme, a twist), `label` what the kind is called on a
 * menu, `hard` whether it can refuse a card, and `describe(params)` one rule
 * of the kind as a chip says it ("$1 a card", "Commons only").
 */
export const CONSTRAINT_KINDS = Object.freeze(Object.fromEntries(KIND_ORDER.map(kind => {
  const rule = RULES[kind];
  return [kind, Object.freeze({
    family: rule.family,
    label: rule.label,
    hard: rule.hard,
    describe: (params) => {
      const clean = rule.read(isObject(params) ? params : {});
      return clean ? rule.describe(clean) : rule.label;
    }
  })];
})));

/**
 * The kinds a commander is not held to. A deck has one commander and a
 * hundred legends to choose it from: a cap on rarity, mana value, parity or
 * initial letter would mostly decide the commander for the table.
 */
export const COMMANDER_EXEMPT = Object.freeze(['rarity', 'mvCap', 'parity', 'initial']);

/**
 * One rule made safe to keep: `{ kind, params, by }` with the kind spelt as
 * the room spells it and the params read and clamped, or null when the kind
 * is unknown or its params cannot be used.
 */
export const normalizeConstraint = (raw) => {
  if (!isObject(raw)) return null;
  const kind = KIND_BY_SLUG.get(kindSlug(raw.kind));
  if (!kind) return null;
  const params = RULES[kind].read(isObject(raw.params) ? raw.params : {});
  if (!params) return null;
  const by = typeof raw.by === 'string' && raw.by.trim() ? raw.by.trim().slice(0, 64) : 'player';
  return { kind, params, by };
};

/**
 * A brief's rules: every usable one, at most one of a kind (the last said
 * wins), in the room's own order of kinds so a chip does not move when its
 * number changes.
 */
export const normalizeConstraints = (list) => {
  const byKind = new Map();
  for (const raw of listOf(list)) {
    const rule = normalizeConstraint(raw);
    if (rule) byKind.set(rule.kind, rule);
  }
  return KIND_ORDER.filter(kind => byKind.has(kind)).map(kind => byKind.get(kind));
};

const rulesOf = (room) => normalizeConstraints(room?.brief?.constraints);

// Every creative rule against one card: what it breaks, and what nobody
// could check. A commander is not asked the questions it is exempt from.
const judged = (card, { room, slot = 'main', supportOf, seated = false, constraints, identity }) => {
  const ctx = { room, slot, supportOf, seated, identity: identity === undefined ? identityOf(room) : identity };
  const breaks = [];
  const unsure = [];
  for (const { kind, params } of constraints || rulesOf(room)) {
    const rule = RULES[kind];
    if (!rule.hard || (slot !== 'main' && COMMANDER_EXEMPT.includes(kind))) continue;
    const verdict = rule.judge(card, params, ctx);
    if (verdict) (verdict.fits === null ? unsure : breaks).push({ kind, text: verdict.text });
  }
  return { breaks, unsure };
};

// ─── The format's own rules ─────────────────────────────────────────────────

/** Whether the table plays Rule 0 — the switch on the brief that only the player sets. */
export const ruleZeroOn = (room) => room?.brief?.rule0 === true;

// Things Scryfall keeps a record of that no deck holds, whatever a table
// agrees: a token, an emblem, an art card, a plane, a scheme, a dungeon, a
// conspiracy (it starts a draft game in the command zone and is in nobody's
// hundred), a sheet of stickers. Rule 0 lets in cards the format refuses;
// these are not cards of a deck.
const NOT_DECK_LAYOUTS = new Set(['token', 'double_faced_token', 'emblem', 'art_series', 'planar', 'scheme', 'vanguard']);
const NOT_DECK_TYPES = /\b(?:Card|Token|Emblem|Dungeon|Scheme|Plane|Phenomenon|Vanguard|Conspiracy|Stickers)\b/;
const notDeckCard = (card) => NOT_DECK_LAYOUTS.has(card?.layout)
  || NOT_DECK_TYPES.test(String(card?.typeLine || '').split('//')[0]);

/**
 * Why Commander's own list keeps a card out — `{ code: 'illegal', short,
 * reason }` — or null for a card it lets in. Only what Scryfall calls banned
 * or not legal is kept out. A legality nobody knows is not a refusal here —
 * the deck's legality light says "unverified" (deckRules.js) — and
 * "restricted" means one copy, which is every card.
 *
 * `reason` is the gate's sentence and `short` the same in the few words a
 * tile has room for. Where the catalogue knows WHY a card is not legal — it
 * only exists in Arena, it is from a novelty set — the sentence says so: "not
 * legal" alone reads as a mistake to a player who has the card in mind.
 */
export const outsideFormat = (card) => {
  const legality = card?.legalCommander;
  if (legality !== 'banned' && legality !== 'not_legal') return null;
  const name = calledOf(card);
  if (legality === 'banned') return { code: 'illegal', short: 'banned in Commander', reason: `${name} is banned in Commander.` };
  const games = listOf(card.games);
  const kind = card.digital === true
    ? (games.length === 1 && games[0] === 'arena' ? 'an Arena-only card' : 'a digital-only card')
    : card.setType === 'funny' ? 'an Un-set or novelty card' : '';
  return kind
    ? { code: 'illegal', short: `${kind}, not legal in Commander`, reason: `${name} is ${kind} — not legal in Commander.` }
    : { code: 'illegal', short: 'not legal in Commander', reason: `${name} is not legal in Commander.` };
};

const legalityRefusal = (card) => {
  const outside = outsideFormat(card);
  return outside ? { code: outside.code, reason: outside.reason } : null;
};

// Who may lead once the table has waived the rule about it: any card a
// player could cast from the command zone. A land is played, not cast, and
// nothing plays one from there — crowned, it would sit in the zone all game.
const mayLeadByLeave = (card) => !isLand(card) && !notDeckCard(card);

/**
 * Everything about a card in a seat that only Rule 0 allows —
 * `[{ code, short, reason }]`, empty for a card the format takes as it is:
 * the card is outside Commander's list (`illegal`), or it is leading a deck
 * the rules would not let it lead (`not-a-commander`). Whether Rule 0 is ON
 * is not asked here: these are facts about the card and the seat.
 */
export const outsideNotes = (card, slot = 'main') => {
  if (!isObject(card)) return [];
  const notes = [];
  const outside = outsideFormat(card);
  if (outside) notes.push(outside);
  if (slot === 'commander' && !canLeadDeck(card)) {
    notes.push({
      code: 'not-a-commander',
      short: 'not a card the rules let lead',
      reason: `${calledOf(card)} cannot lead a deck by the rules — a commander is a legendary creature, or a card that says it can be one.`
    });
  }
  return notes;
};

/**
 * The cards of the deck that are there by the table's leave and not the
 * format's: `[{ cardId, card, slot, notes }]`, the commander first. Read off
 * the deck every time — nothing records it — so it is true of a deck however
 * it was put together. With Rule 0 off these are the cards the legality
 * light is red about.
 */
export const ruleZeroCards = (room) => deckCardsOf(room).flatMap(seat => {
  const notes = outsideNotes(seat.card, seat.slot);
  return notes.length ? [{ cardId: seat.cardId, card: seat.card, slot: seat.slot, notes }] : [];
});

const identityRefusal = (card, room, identity) => {
  if (identity === null || within(card.colorIdentity, identity)) return null;
  return {
    code: 'identity',
    reason: `${calledOf(card)} is ${coloursOf(card.colorIdentity)} — outside ${leadersOf(room)}'s ${coloursOf(identity)} identity.`
  };
};

// What the second seat is to the card in it: a Background, or a partner.
const secondSeatWords = (card) => (card && !isBackground(card) && canLeadDeck(card) ? 'standing beside the commander' : 'the deck\'s Background');

const commandRefusal = (card, room, slot, waived) => {
  const name = calledOf(card);
  if (slot === 'commander') {
    if (canLeadDeck(card)) return null;
    if (waived) {
      if (mayLeadByLeave(card)) return null;
      return {
        code: 'not-a-commander',
        reason: notDeckCard(card)
          ? `${name} is not a card a deck can hold — Rule 0 or not.`
          : `${name} is a land — nothing casts a land from the command zone, so it cannot lead even under Rule 0.`
      };
    }
    return {
      code: 'not-a-commander',
      reason: isBackground(card)
        ? `${name} is a Background — it stands beside a commander, it does not lead.`
        : `${name} cannot lead a deck — a commander is a legendary creature, or a card that says it can be one.`,
      ...(mayLeadByLeave(card) ? { waivable: true } : {})
    };
  }
  // EDHREC cluster 550 — the 'background' slot (and the room's
  // `backgroundId`, kept by name for the saved nights) holds the second
  // commander of either kind: a Background, or a partner (CR 702.124). A
  // card that is no partner, beside a commander that takes none, is
  // answered as it always was.
  const commander = commanderOf(room);
  if (!isBackground(card) && (partnerAbility(card) || takesSecondCommander(commander) && !chooseBackground(commander))) {
    if (!commander) return { code: 'not-a-background', reason: `${name} needs a commander to stand beside, and none is crowned yet.` };
    return commandPair(commander, card) ? null : { code: 'not-a-background', reason: pairRefusal(commander, card, calledOf) };
  }
  if (!isBackground(card)) return { code: 'not-a-background', reason: `${name} is not a Background.` };
  if (!commander) return { code: 'not-a-background', reason: `${name} needs a commander to stand beside, and none is crowned yet.` };
  if (!chooseBackground(commander)) {
    return { code: 'not-a-background', reason: `${calledOf(commander)} does not choose a Background, so ${name} cannot join it.` };
  }
  return backgroundPair(commander, card) ? null : { code: 'not-a-background', reason: `${name} cannot stand beside ${calledOf(commander)}.` };
};

// In the order a player would want to hear them: a banned card is banned
// whatever else is wrong with it, and "the deck is full" comes last because
// it is the only one the player can fix by taking something out.
//
// `waived` is Rule 0: the legal list and the rule about who may lead do not
// refuse (the gate marks the card instead). With it off, a refusal Rule 0
// WOULD lift says so (`waivable`), so the room can tell the player there is
// a way in rather than only that there is none.
const formatRefusal = (card, room, slot, waived = false) => {
  const illegal = legalityRefusal(card);
  if (illegal) {
    if (notDeckCard(card)) return { code: 'illegal', reason: `${calledOf(card)} is not a card a deck can hold${waived ? ' — Rule 0 or not' : ''}.` };
    // "Rule 0 would let it in" is said only when it would: the seat it is
    // going to is asked as Rule 0 would ask it. A not-legal LAND asked to
    // lead is refused either way, and the room must not promise otherwise.
    if (!waived) return slot === 'main' || !commandRefusal(card, room, slot, true) ? { ...illegal, waivable: true } : illegal;
  }
  if (slot !== 'main') {
    const command = commandRefusal(card, room, slot, waived);
    if (command) return command;
  } else {
    const outside = identityRefusal(card, room, identityOf(room));
    if (outside) return outside;
  }

  const name = calledOf(card);
  const key = keyOf(card);
  const held = deckCardsOf(room);
  const same = held.filter(seat => (seat.card ? keyOf(seat.card) === key : seat.cardId === card.id));
  if (slot === 'main') {
    const have = same.reduce((n, seat) => n + seat.qty, 0);
    const limit = copyLimit(card);
    if (have >= limit) {
      const seat = same.find(one => one.slot !== 'main');
      if (seat) return { code: 'singleton', reason: `${name} is already ${seat.slot === 'commander' ? 'leading the deck' : secondSeatWords(seat.card)}.` };
      return {
        code: 'singleton',
        reason: limit === 1
          ? `${name} is already in the deck — Commander allows one copy of a card.`
          : `The deck already has ${have} copies of ${name} — the most that card allows.`
      };
    }
  } else if (same.some(seat => seat.slot === slot)) {
    return { code: 'singleton', reason: `${name} is already ${slot === 'commander' ? 'leading the deck' : secondSeatWords(card)}.` };
  }

  const count = held.reduce((n, seat) => n + seat.qty, 0);
  // A card for the command zone takes the place of the one there, and one
  // crowned out of the ninety-nine was already counted.
  const after = slot === 'main'
    ? count + 1
    : count + 1 - (held.some(seat => seat.slot === slot) ? 1 : 0) - (same.some(seat => seat.slot === 'main') ? 1 : 0);
  if (after > DECK_SIZE) {
    return { code: 'full', reason: `The deck is already at ${DECK_SIZE} cards — something has to come out before ${name} goes in.` };
  }
  return null;
};

// ─── The gate ───────────────────────────────────────────────────────────────

/**
 * Whether a card may enter the deck — the only place that is decided.
 *
 * `source` is who is asking ('player' | 'guest' | 'auto'; anything that is
 * not exactly the player is held to every rule). `as` is where the card is
 * going: 'main', 'commander' or 'background'. `override` is the player's
 * "add anyway". `supportOf(card)` answers for the engine index.
 *
 * Resolves `{ ok: true, exception, pending }` or `{ ok: false, code, reason,
 * overridable, breaks, pending }`. Format rules come first and are never
 * overridable (codes `illegal`, `not-a-commander`, `not-a-background`,
 * `identity`, `singleton`, `full`). Then the brief: for the player a break
 * is `overridable`, and overriding it admits the card with the kinds it
 * broke in `exception`; for anyone else the first break refuses, with its
 * kind as the code. `pending` lists the kinds nobody could check — that does
 * not stop the player and does stop everyone else (code `unverified`).
 * `reason` is always one plain sentence that names the card and the rule.
 *
 * RULE 0 (0.97.0). While the brief's `rule0` is on, a card outside
 * Commander's list, and a commander the rules would not let lead, are not
 * refused: the answer — admitted, or refused by the brief — carries `rule0`,
 * the notes from `outsideNotes` (`[{ code, short, reason }]`), and the
 * caller shows the card as one the table has to agree to. It is the
 * player's leave to give, so it holds for the player, and for a guest —
 * whose answer here only decides what may be HELD UP, and the player takes
 * an offer or does not — and never for the auto-filler, which seats cards
 * with nobody looking. With Rule 0 off, a format refusal it would lift
 * carries `waivable: true`. Neither field is there when it has nothing to
 * say, so an answer about an ordinary card is exactly what it always was.
 */
export const admitCard = (card, room, { source = 'player', override = false, as = 'main', supportOf } = {}) => {
  const refused = (code, reason, more) => ({ ok: false, code, reason, overridable: false, breaks: [], pending: [], ...more });
  if (!isObject(card) || typeof card.id !== 'string' || !card.id) return refused('no-card', 'That is not a card the room knows.');
  const slot = as === 'commander' || as === 'background' ? as : 'main';

  const waived = ruleZeroOn(room) && source !== 'auto';
  const format = formatRefusal(card, room, slot, waived);
  // "Rule 0 would let it in" is only worth saying while Rule 0 is off.
  if (format) return refused(format.code, format.reason, format.waivable && !ruleZeroOn(room) ? { waivable: true } : null);
  const notes = waived ? outsideNotes(card, slot) : [];
  const marked = notes.length ? { rule0: notes } : null;

  const { breaks, unsure } = judged(card, { room, slot, supportOf });
  const pending = unsure.map(note => note.kind);
  if (source !== 'player') {
    if (breaks.length) return { ok: false, code: breaks[0].kind, reason: breaks[0].text, overridable: false, breaks, pending, ...marked };
    if (unsure.length) return { ok: false, code: 'unverified', reason: unsure[0].text, overridable: false, breaks, pending, ...marked };
    return { ok: true, exception: [], pending, ...marked };
  }
  if (breaks.length && override !== true) {
    return { ok: false, code: breaks[0].kind, reason: breaks[0].text, overridable: true, breaks, pending, ...marked };
  }
  return { ok: true, exception: breaks.map(one => one.kind), pending, ...marked };
};

/**
 * The cards of the ninety-nine the room would no longer let in as things
 * stand — outside a newly crowned commander's identity, not Commander-legal
 * (unless the table plays Rule 0, which is the leave they are in by),
 * or breaking a rule they are not a recorded exception to — each with the
 * reason, for the caller that has to move them to the Maybe board:
 * `[{ cardId, code, reason, overridable, breaks }]`. A budget singles no card
 * out (its chip says the deck is over), and a rule nobody could check moves
 * nothing.
 */
export const deckMisfits = (room, { supportOf } = {}) => {
  const constraints = rulesOf(room);
  const identity = identityOf(room);
  const excused = new Map();
  for (const exception of listOf(room?.brief?.exceptions)) {
    if (typeof exception?.cardId === 'string') excused.set(exception.cardId, new Set(listOf(exception.kinds)));
  }
  const misfits = [];
  const waived = ruleZeroOn(room);
  for (const seat of deckCardsOf(room)) {
    if (seat.slot !== 'main' || !seat.card) continue;
    const format = (waived ? null : legalityRefusal(seat.card)) || identityRefusal(seat.card, room, identity);
    if (format) {
      misfits.push({ cardId: seat.cardId, code: format.code, reason: format.reason, overridable: false, breaks: [] });
      continue;
    }
    const breaks = judged(seat.card, { room, supportOf, seated: true, constraints, identity }).breaks
      .filter(one => !excused.get(seat.cardId)?.has(one.kind));
    if (breaks.length) misfits.push({ cardId: seat.cardId, code: breaks[0].kind, reason: breaks[0].text, overridable: true, breaks });
  }
  return misfits;
};

// ─── The rules as a search ──────────────────────────────────────────────────

// A budget narrows a search by what is LEFT of it, rounded up to one of a few
// round numbers: a query that changed with every card added would never be
// served from the page cache, and one that never changed would deal a
// twenty-dollar card to a deck with two dollars to spend.
const PRICE_STEPS = Object.freeze([0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]);
const stepAbove = (amount) => PRICE_STEPS.find(step => step >= amount) ?? PRICE_STEPS[PRICE_STEPS.length - 1];

const clausesFor = (constraints, { identity = null, commander = false, spent = 0 } = {}) => {
  const clauses = [];
  const colours = constraints.find(rule => rule.kind === 'colors');
  if (identity !== null) clauses.push(identityClause(identity));
  else if (colours) clauses.push(identityClause(colours.params.identity));

  // One price fragment, the tightest: Scryfall would take two, and a reader
  // of the query would have to work out which of them mattered.
  let cap = Infinity;
  for (const { kind, params } of constraints) {
    if (kind === 'perCard') cap = Math.min(cap, params.max);
    if (kind === 'budget') cap = Math.min(cap, params.total, stepAbove(params.total - spent));
  }
  if (cap !== Infinity) clauses.push(`usd<=${centsOf(cap) / 100}`);

  for (const { kind, params } of constraints) {
    const rule = RULES[kind];
    if (!rule.hard || !rule.clauses || (commander && COMMANDER_EXEMPT.includes(kind))) continue;
    clauses.push(...rule.clauses(params));
  }
  return clauses;
};

/**
 * The room's hard rules as Scryfall fragments, for `buildSearchQuery`: the
 * commander's identity once one is crowned (the `colors` rule's before), the
 * tightest price cap, then each rule that has a fragment. `{ commander: true }`
 * is the search for a card to LEAD the deck: the identity is then the brief's
 * own, and the kinds a commander is exempt from are left out.
 */
export const constraintClauses = (room, { commander = false } = {}) => clausesFor(rulesOf(room), {
  identity: commander ? null : identityOf(room),
  commander,
  spent: spendOf(room).total
});

// ─── The rules as chips ─────────────────────────────────────────────────────

// The deck's cards against one rule: who breaks it, and who could not be asked.
const offenders = (room, { kind, params }, supportOf) => {
  const identity = identityOf(room);
  const over = [];
  const unsure = [];
  for (const seat of deckCardsOf(room)) {
    if (!seat.card || (seat.slot !== 'main' && COMMANDER_EXEMPT.includes(kind))) continue;
    const verdict = RULES[kind].judge(seat.card, params, { room, slot: seat.slot, supportOf, identity, seated: true });
    if (!verdict) continue;
    const names = verdict.fits === null ? unsure : over;
    if (!names.includes(calledOf(seat.card))) names.push(calledOf(seat.card));
  }
  return { over, unsure };
};

/**
 * One rule with its live state, as the brief's bar shows it: `{ kind, family,
 * label, detail, state, progress }`. `state` is 'over' when the deck breaks
 * the rule, 'short' when a theme's goal is not yet met, 'ok' otherwise;
 * `progress` is `{ have, want }` for the rules that fill a meter (the budget,
 * a tribe, a theme) and null for the rest. null for a rule that cannot be read.
 */
export const chipFor = (constraint, room, { supportOf } = {}) => {
  const clean = normalizeConstraint(constraint);
  if (!clean) return null;
  const { kind, params } = clean;
  const rule = RULES[kind];
  const chip = (detail, state, progress = null) => ({ kind, family: rule.family, label: rule.describe(params), detail, state, progress });

  if (kind === 'budget') {
    const { total, unpriced } = spendOf(room);
    const over = centsOf(total) - centsOf(params.total);
    // "About": Scryfall's prices are a day old and approximate.
    const detail = `about ${priced(total)} of ${dollars(params.total)}`
      + (over > 0 ? ` — ${priced(over / 100)} over` : '')
      + (unpriced.length ? ` · ${counted(unpriced.length, 'card')} with no price` : '');
    return chip(detail, over > 0 ? 'over' : 'ok', { have: total, want: params.total });
  }

  if (!rule.hard) {
    const have = deckCardsOf(room).reduce((n, seat) => n + (seat.card && rule.counts(seat.card, params) ? seat.qty : 0), 0);
    return chip(`${have} of ${params.goal}`, have >= params.goal ? 'ok' : 'short', { have, want: params.goal });
  }

  if (kind === 'colors') {
    const identity = identityOf(room);
    if (identity !== null) {
      return within(identity, params.identity)
        ? chip(`${leadersOf(room)} sets the colours now`, 'ok')
        : chip(`${leadersOf(room)} is ${coloursOf(identity)} — outside it`, 'over');
    }
  }

  const { over, unsure } = offenders(room, clean, supportOf);
  const unknown = unsure.length ? `${counted(unsure.length, 'card')} could not be checked` : '';
  if (over.length) {
    return chip(`${over.length === 1 ? '1 card breaks' : `${over.length} cards break`} it: ${listed(over)}${unknown ? ` · ${unknown}` : ''}`, 'over');
  }
  return chip(unknown || 'every card fits', 'ok');
};

/**
 * The brief's theme rules folded into the one thing the deck's skeleton asks
 * of them: `{ label, want, counts(card) }` — a card counts when it is on the
 * tribe or on the theme, and the goal is the larger of the two. null when the
 * brief names neither.
 */
export const themeGoalOf = (room) => {
  const rules = rulesOf(room).filter(rule => !RULES[rule.kind].hard);
  if (!rules.length) return null;
  return {
    label: rules.map(rule => RULES[rule.kind].title(rule.params)).join(' and '),
    want: Math.max(...rules.map(rule => rule.params.goal)),
    counts: (card) => rules.some(rule => RULES[rule.kind].counts(card, rule.params))
  };
};

// ─── Dealing a brief ────────────────────────────────────────────────────────

const FAMILIES = Object.freeze(['boundary', 'theme', 'twist']);

const frozen = (value) => {
  if (value && typeof value === 'object') Object.values(value).forEach(frozen);
  return Object.freeze(value);
};

const part = (key, title, blurb, constraints, clash = []) => frozen({
  key,
  title,
  blurb,
  // Kept as the gate would read them, so a part can never deal a rule the
  // room then throws away.
  constraints: normalizeConstraints(constraints.map(rule => ({ ...rule, by: 'brief' }))),
  clash: [...clash]
});

const MONO = Object.freeze({ W: 'mono-white', U: 'mono-blue', B: 'mono-black', R: 'mono-red', G: 'mono-green' });

// The mono-coloured boundaries a part cannot be dealt beside: every one but
// the colours it lives in. A tribe with eleven cards in a colour is not a
// deck in that colour.
const monoBut = (colours) => COLOR_ORDER.filter(colour => !colours.includes(colour)).map(colour => MONO[colour]);

const tribal = (key, title, type, blurb, home, goal = DEFAULT_GOALS.tribe) =>
  part(key, title, blurb, [{ kind: 'tribe', params: { type, goal } }], monoBut(home));

const themed = (key, title, theme, blurb, home = 'WUBRG', goal = DEFAULT_GOALS.theme) =>
  part(key, title, blurb, [{ kind: 'theme', params: { key: theme, goal } }], monoBut(home));

const TRIBE_PARTS = [
  tribal('zombies', 'Zombies', 'zombie', 'The dead, and plenty of them.', 'UB'),
  tribal('goblins', 'Goblins', 'goblin', 'Small, loud, and there are always more.', 'BR'),
  tribal('elves', 'Elves', 'elf', 'A forest full of mana with opinions.', 'BG'),
  tribal('dragons', 'Dragons', 'dragon', 'Big, winged and expensive to feed.', 'R', 18),
  tribal('vampires', 'Vampires', 'vampire', 'Old money and sharp teeth.', 'WBR'),
  tribal('wizards', 'Wizards', 'wizard', 'A faculty meeting that can win a game.', 'WUBR'),
  tribal('cats', 'Cats', 'cat', 'Graceful until something moves.', 'WG', 20),
  tribal('dinosaurs', 'Dinosaurs', 'dinosaur', 'Subtlety went extinct first.', 'WRG', 20),
  tribal('squirrels', 'Squirrels', 'squirrel', 'A small army with a big acorn budget.', 'BG', 15),
  tribal('rats', 'Rats', 'rat', 'One is a pest. Thirty is a plan.', 'BR', 20),
  tribal('spirits', 'Spirits', 'spirit', 'The departed, back with unfinished business.', 'WUBRG'),
  tribal('merfolk', 'Merfolk', 'merfolk', 'The tide comes in and does not go out.', 'UG'),
  tribal('knights', 'Knights', 'knight', 'Oaths, banners and a lot of cavalry.', 'WBR'),
  tribal('angels', 'Angels', 'angel', 'Help from above, arriving late and large.', 'W', 18)
];

const THEME_PARTS = [
  themed('graveyard', 'Graveyard', 'graveyard', 'The discard pile is a second hand.', 'WUBG'),
  themed('aristocrats', 'Aristocrats', 'sacrifice', 'Every creature is worth more on the way out.', 'WBRG'),
  themed('go-wide', 'Go-Wide', 'tokens', 'Why have one creature when you can have nine?'),
  themed('counters', 'Counters', 'counters', 'Small things that will not stay small.'),
  themed('artifacts', 'Artifacts', 'artifacts', 'A workshop of things that do things to things.'),
  themed('enchantress', 'Enchantress', 'enchantments', 'Each enchantment makes the next one better.', 'WUBG'),
  themed('lifegain', 'Lifegain', 'lifegain', 'A life total that only goes one way.', 'WBG'),
  themed('spellslinger', 'Spellslinger', 'spellslinger', 'Instants and sorceries, and something that loves them.', 'UBR'),
  themed('landfall', 'Landfall', 'landfall', 'Every land drop is an event.', 'WRG'),
  themed('blink', 'Blink', 'blink', 'Leave, come straight back, do it all again.', 'WU'),
  themed('voltron', 'Voltron', 'equipment', 'One creature, everything it can carry.'),
  themed('burn', 'Burn', 'burn', 'The shortest route to twenty, three times over.', 'BR'),
  themed('mill', 'Mill', 'mill', 'Their library is a life total too.', 'UB'),
  themed('wheels', 'Wheels', 'wheels', 'New hands for everyone, and you planned for it.', 'UBR'),
  themed('treasure', 'Treasure', 'treasure', 'Gold now, a plan for it later.', 'UBRG'),
  themed('reanimator', 'Reanimator', 'reanimation', 'Death is a way to skip the mana cost.', 'WB'),
  themed('stompy', 'Stompy', 'stompy', 'The biggest creature at the table is yours.', 'WBRG'),
  themed('clones', 'Clones', 'clones', 'The best card on the table, twice.', 'UG'),
  themed('theft', 'Theft', 'theft', 'Their deck is good. You will be borrowing it.', 'UBR'),
  themed('group-hug', 'Group Hug', 'grouphug', 'Cards for everyone, and a reason behind it.', 'WUG'),
  themed('chaos', 'Chaos', 'chaos', 'Nobody knows what happens next, you included.', 'UR', 15)
];

// A whole deck of one letter is hard enough without also asking it to be Elves.
const NOT_WITH_A_TRIBE = TRIBE_PARTS.map(one => one.key);
// A low ceiling leaves no room for the cards these are about.
const NOT_WITH_BIG_THINGS = ['dragons', 'dinosaurs', 'angels', 'stompy', 'reanimator'];

/**
 * What a dealt brief is made of: one boundary, one theme, one twist. Each
 * part is `{ key, title, blurb, constraints, clash }`; `clash` lists the keys
 * of parts in other families it is never dealt beside. No part deals the
 * `opened` rule: packs are the fun on the side, and a dealt brief must not
 * fence the deck into them — that rule is only ever set by the player's hand.
 */
export const BRIEF_PARTS = Object.freeze({
  boundary: Object.freeze([
    part('pocket-change', 'Pocket Change', 'No card over a dollar — the commander included.', [{ kind: 'perCard', params: { max: 1 } }]),
    part('two-dollar', 'Two-Dollar', 'Nothing over two dollars a card.', [{ kind: 'perCard', params: { max: 2 } }]),
    part('shoestring', 'Shoestring', 'The whole hundred for twenty-five dollars.', [{ kind: 'budget', params: { total: 25 } }]),
    part('fifty', 'Fifty-Dollar', 'A whole deck for the price of one staple.', [{ kind: 'budget', params: { total: 50 } }]),
    part('hundred', 'Hundred-Dollar', 'A hundred cards, a hundred dollars.', [{ kind: 'budget', params: { total: 100 } }]),
    part('no-training-wheels', 'No Training Wheels', 'Sol Ring, Arcane Signet and Command Tower sit this one out.',
      [{ kind: 'banned', params: { names: ['Sol Ring', 'Arcane Signet', 'Command Tower'] } }]),
    part(MONO.W, 'Mono-White', 'One colour: white. Plains as far as the eye can see.', [{ kind: 'colors', params: { identity: ['W'] } }]),
    part(MONO.U, 'Mono-Blue', 'One colour: blue. Every answer, eventually.', [{ kind: 'colors', params: { identity: ['U'] } }]),
    part(MONO.B, 'Mono-Black', 'One colour: black. Everything has a price and you will pay it.', [{ kind: 'colors', params: { identity: ['B'] } }]),
    part(MONO.R, 'Mono-Red', 'One colour: red. No patience required.', [{ kind: 'colors', params: { identity: ['R'] } }]),
    part(MONO.G, 'Mono-Green', 'One colour: green. Lands, then things that are too big.', [{ kind: 'colors', params: { identity: ['G'] } }])
  ]),
  theme: Object.freeze([...TRIBE_PARTS, ...THEME_PARTS]),
  twist: Object.freeze([
    part('commons-and-uncommons', 'Commons and Uncommons', 'Nothing rare in the ninety-nine. The commander is excused.',
      [{ kind: 'rarity', params: { max: 'uncommon' } }]),
    part('commons-only', 'Commons Only', 'The ninety-nine at common. The commander is excused.', [{ kind: 'rarity', params: { max: 'common' } }]),
    part('no-staples', 'No Staples', 'None of the three hundred cards every deck already runs.', [{ kind: 'deepCuts', params: { minRank: 300 } }]),
    part('off-the-path', 'Off the Beaten Path', 'Nothing from the thousand most-played cards.', [{ kind: 'deepCuts', params: { minRank: 1000 } }]),
    part('engine-run', 'Engine-Run', 'Only cards the rules engine runs by itself, so the deck plays in Practice Mode.', [{ kind: 'engineOnly', params: {} }]),
    part('low-to-the-ground', 'Low to the Ground', 'Nothing in the ninety-nine costs more than three.',
      [{ kind: 'mvCap', params: { max: 3 } }], NOT_WITH_BIG_THINGS),
    part('four-and-under', 'Four and Under', 'The curve stops at four.', [{ kind: 'mvCap', params: { max: 4 } }], NOT_WITH_BIG_THINGS),
    part('odd-ones', 'Odd Ones Out', 'Odd mana values only. Lands are excused.', [{ kind: 'parity', params: { odd: true } }]),
    part('evens', 'Even Keel', 'Even mana values only. Lands are excused.', [{ kind: 'parity', params: { odd: false } }]),
    part('letter-s', 'The Letter S', 'Every spell starts with S. Lands and the commander are excused.',
      [{ kind: 'initial', params: { letter: 'S' } }], NOT_WITH_A_TRIBE),
    part('letter-c', 'The Letter C', 'Every spell starts with C. Lands and the commander are excused.',
      [{ kind: 'initial', params: { letter: 'C' } }], NOT_WITH_A_TRIBE)
  ])
});

const clashes = (a, b) => a.clash.includes(b.key) || b.clash.includes(a.key);

// A locked part arrives as its key or as the part itself; anything else is
// not a lock, and the family is dealt afresh.
const lockedPart = (family, wanted) => {
  const key = typeof wanted === 'string' ? wanted : wanted?.key;
  return BRIEF_PARTS[family].find(one => one.key === key) || null;
};

/**
 * A brief for a seed: one boundary, one theme and one twist that do not
 * clash, as `{ title, constraints, parts }`. The same seed deals the same
 * brief. `locked` keeps a part — `{ theme: 'zombies' }`, or the part object a
 * previous deal returned — and the rest are dealt round it.
 */
export const dealBrief = (seed, { locked = {} } = {}) => {
  const rng = mulberry32(seedFrom(seed, 'brief'));
  const parts = {};
  for (const family of FAMILIES) parts[family] = lockedPart(family, locked?.[family]);
  for (const family of FAMILIES) {
    // Rolled for every family, locked or not, so a family's roll does not
    // depend on which of the others the player chose to keep.
    const roll = rng();
    if (parts[family]) continue;
    const kept = FAMILIES.map(other => parts[other]).filter(Boolean);
    const open = BRIEF_PARTS[family].filter(one => !kept.some(other => clashes(one, other)));
    const from = open.length ? open : BRIEF_PARTS[family];
    parts[family] = from[Math.floor(roll * from.length)];
  }
  return {
    // The twist is a rule on the chip bar, not part of the name: a deck is
    // called "Pocket Change Zombies", and stays that when the twist is redealt.
    title: `${parts.boundary.title} ${parts.theme.title}`,
    constraints: normalizeConstraints(FAMILIES.flatMap(family => parts[family].constraints)),
    parts
  };
};

/** How many commanders and nonland cards a brief needs within its hard rules to be worth building. */
export const PROBE_FLOOR = Object.freeze({ commanders: 5, cards: 150 });

/**
 * The two searches that say whether a brief can be built: the cards that
 * could lead it (held only to the rules a commander is held to) and the
 * nonland cards that fit every hard rule. Each needs only its total.
 */
export const probeQueries = (constraints) => {
  const rules = normalizeConstraints(constraints);
  return {
    commanders: buildSearchQuery({ commander: true }, clausesFor(rules, { commander: true })),
    cards: buildSearchQuery({}, [...clausesFor(rules), '-t:land'])
  };
};

const isCount = (value) => Number.isFinite(value) && value >= 0;

/**
 * What the probe's two totals say: 'tight' when either is known to be under
 * its floor, 'ok' when both are known and neither is, and 'unknown' when a
 * total that could have settled it is missing — a search that did not answer
 * has not said the brief is buildable.
 */
export const judgeProbe = ({ commanders, cards } = {}) => {
  const short = (isCount(commanders) && commanders < PROBE_FLOOR.commanders) || (isCount(cards) && cards < PROBE_FLOOR.cards);
  if (short) return 'tight';
  return isCount(commanders) && isCount(cards) ? 'ok' : 'unknown';
};

// ─── Practice Mode's ears ───────────────────────────────────────────────────
//
// With no model, what the player types is read HERE. It is a small reader on
// purpose: it listens for the dozen things people say at a deckbuilding table
// and makes nothing of the rest, because a rule proposed from a misheard
// sentence is worse than a guest who did not catch it.
//
// The one judgement in it is ASKING. "More goblins" asks the table to find
// some; "goblins" says what the deck is. So a tribe, a theme or a price named
// with an asking word shapes the search and proposes no rule, and the same
// thing named flat proposes the rule as well.

const WISH_MAX = 400;

// Any of these, as whole words.
const saying = (...phrases) => new RegExp(`\\b(?:${phrases.join('|')})\\b`);

const ASKING = saying(
  'more', 'find', 'need', 'needs', 'any', 'show', 'got', 'give', 'add', 'another', 'some', 'search', 'suggest', 'recommend',
  'where', 'looking for', 'look for', 'what about', 'how about'
);
const WEIRDER = saying(
  'weird(?:er)?', 'stranger', 'odd(?:er)? (?:stuff|cards|ones)', 'jank(?:y|ier)?', 'spic(?:y|ier)', 'off the beaten path',
  'hidden gems?', 'deep(?:er)? cuts?', 'obscure', 'surprise me', 'less (?:obvious|played|popular)', 'nobody plays',
  'fewer staples', 'no staples'
);
const CHEAPER = saying('cheaper', 'cheap', 'less expensive', 'too (?:expensive|pricey|dear)', 'lower prices?', 'costs? less', 'save money');

const AMOUNT_WORDS = Object.freeze({
  'a hundred': 100, 'one hundred': 100, 'two hundred': 200, 'seventy-five': 75, 'twenty-five': 25,
  hundred: 100, fifty: 50, forty: 40, thirty: 30, twenty: 20, fifteen: 15, ten: 10, nine: 9, eight: 8,
  seven: 7, six: 6, five: 5, four: 4, three: 3, two: 2, one: 1, an: 1, a: 1
});
const MONEY = new RegExp(
  `\\$\\s?(\\d+(?:\\.\\d{1,2})?)|\\b(\\d+(?:\\.\\d{1,2})?|${Object.keys(AMOUNT_WORDS).join('|')})[ -]?(dollars?|bucks?|cents?)\\b`, 'g'
);
// "…each", "…a card" after the amount, or "no card over…", "cards under…" before it.
const EACH_AFTER = /^\s*(?:or (?:less|under|below)\s*)?(?:each|apiece|a card|per card|a piece|a pop|\/ ?card)\b/;
const EACH_BEFORE = new RegExp([
  '\\b(?:no|each|every|any|per|a|single) (?:single )?cards? (?:[a-z]+ ){0,3}$',
  '\\bcards? (?:under|over|above|below|cheaper than|costing|that cost|for) (?:[a-z]+ ){0,2}$'
].join('|'));
const WHOLE_DECK = /\b(?:budget|deck|total|whole|altogether|all in)\b/;

const moneyIn = (low) => [...low.matchAll(MONEY)].map(match => {
  const word = match[1] ?? match[2];
  const base = Object.hasOwn(AMOUNT_WORDS, word) ? AMOUNT_WORDS[word] : Number(word);
  const end = match.index + match[0].length;
  return {
    amount: /^cent/.test(match[3] || '') ? base / 100 : base,
    each: EACH_AFTER.test(low.slice(end)) || EACH_BEFORE.test(low.slice(0, match.index))
  };
}).filter(one => Number.isFinite(one.amount) && one.amount > 0);

const COLOUR = '(?:white|blue|black|red|green)';
const COLOUR_JOIN = '(?:\\s*,\\s*(?:or |and |nor )?|\\s+(?:or|and|nor)\\s+)(?:no\\s+)?';
const NO_COLOURS = new RegExp(`\\b(?:no|without|not|drop|skip|anything but|except)\\s+(${COLOUR}(?:${COLOUR_JOIN}${COLOUR})*)\\b`, 'g');
const MONO_COLOUR = new RegExp(`\\bmono[- ]?(${COLOUR})\\b`);
const ONLY_COLOURS = new RegExp(`\\b(?:only|just)\\s+(${COLOUR}(?:(?:\\s*[-/,&+]\\s*|\\s+and\\s+)${COLOUR})*)\\b`);
const COLOUR_PAIR = new RegExp(`\\b${COLOUR}(?:(?:\\s*[-/,&+]\\s*|\\s+and\\s+)${COLOUR})+\\b`);
const NAMED_IDENTITY = Object.freeze({
  azorius: 'WU', dimir: 'UB', rakdos: 'BR', gruul: 'RG', selesnya: 'GW', orzhov: 'WB', izzet: 'UR', golgari: 'BG',
  boros: 'RW', simic: 'GU', bant: 'GWU', esper: 'WUB', grixis: 'UBR', jund: 'BRG', naya: 'RGW', abzan: 'WBG',
  jeskai: 'URW', sultai: 'BGU', mardu: 'RWB', temur: 'GUR'
});
const NAMED = new RegExp(`\\b(${Object.keys(NAMED_IDENTITY).join('|')})\\b`);
const colourLetters = (text) => (text.match(new RegExp(COLOUR, 'g')) || []).map(word => COLOUR_LETTER[word]);

// "No blue" and "mono black" are rules however they are said. Two colours
// named together, or a guild, are a rule only when nothing is being asked
// for: "find me Golgari cards" is a search.
const coloursIn = (low, asking) => {
  const excluded = new Set();
  const rest = low.replace(NO_COLOURS, (all, list) => {
    colourLetters(list).forEach(letter => excluded.add(letter));
    return ' '.repeat(all.length);
  });
  let include = null;
  const mono = rest.match(MONO_COLOUR);
  const only = rest.match(ONLY_COLOURS);
  if (mono) include = colourLetters(mono[1]);
  else if (only) include = colourLetters(only[1]);
  else if (!asking) {
    const pair = rest.match(COLOUR_PAIR);
    const named = rest.match(NAMED);
    if (pair) include = colourLetters(pair[0]);
    else if (named) include = [...NAMED_IDENTITY[named[1]]];
    else if (/\bcolou?rless\b/.test(rest)) include = [];
  }
  if (include) return inOrder(include.filter(letter => !excluded.has(letter)));
  return excluded.size ? COLOR_ORDER.filter(letter => !excluded.has(letter)) : null;
};

// Asked in this order: "only commons and uncommons" has "only commons" in it.
const RARITY_SAID_AS = Object.freeze([
  ['uncommon', saying(
    'commons? (?:and|or|&) uncommons?', 'no rares', 'uncommons? (?:or|and) (?:lower|below|less)',
    'nothing (?:above|over|rarer than) uncommon', '(?:only|just) uncommons', 'peasant'
  )],
  ['common', saying('(?:only|just|all) commons', 'commons only', 'pauper', 'no uncommons', 'nothing (?:above|over|rarer than) common')],
  ['rare', saying('no mythics?', 'nothing (?:above|over|rarer than) rare', 'rares? (?:or|and) (?:lower|below|less)')]
]);

const rarityIn = (low) => RARITY_SAID_AS.find(([, said]) => said.test(low))?.[0] ?? null;

// The tribes people build. A list, because without one every plural noun in
// a sentence is a tribe ("more answers please").
const WISH_TRIBES = new Set((
  'advisor ally angel ape artificer assassin astartes avatar badger barbarian bard bat bear beast berserker bird boar '
  + 'cat centaur changeling citizen cleric construct crab demon detective devil dinosaur djinn dog dragon drake druid '
  + 'dryad dwarf eldrazi elemental elephant elf elk faerie fish fox frog fungus giant gnome goat goblin god golem '
  + 'gorgon griffin halfling horror horse human hydra illusion imp insect knight kobold kor kraken leviathan lizard '
  + 'merfolk mercenary minotaur monk mouse mutant myr necron nightmare ninja noble ogre ooze orc otter ox peasant '
  + 'pegasus phoenix phyrexian pilot pirate plant praetor rabbit raccoon ranger rat rebel robot rogue samurai saproling '
  + 'satyr scarecrow scout serpent shade shaman shapeshifter shark skeleton sliver snake soldier specter sphinx spider '
  + 'spirit squirrel thopter treefolk troll turtle tyranid unicorn vampire vedalken warlock warrior werewolf wizard '
  + 'wolf wraith wurm zombie'
).split(' ').concat(['time lord']));
// Types that are their own plural: "merfolk" names the tribe as it stands.
const SAME_IN_THE_PLURAL = new Set(['merfolk', 'eldrazi', 'myr', 'kor', 'vedalken', 'treefolk', 'samurai', 'fish', 'elk', 'astartes', 'djinn']);
const DECK_WORDS = new Set(['tribal', 'typal', 'kindred', 'deck', 'decks', 'theme', 'themed']);

// A card name is told from a word by its capitals: "no Sol Ring" bans a card,
// "no blue" does not. Words a deckbuilder says after "no" that are not cards
// are listed, so "No Rares" and "No Thanks" ban nothing.
const NAME_WORD = "[\\p{Lu}\\d][\\p{L}\\p{N}'\\-]*";
const NAME = `${NAME_WORD}(?:\\s+(?:(?:of|the|to|in|for|a|an|from|with|at|by|on)\\s+)*${NAME_WORD})*`;
const NAME_JOIN = '\\s*(?:,\\s*(?:(?:or|and|nor)\\s+)?|\\s(?:or|and|nor)\\s+)(?:no\\s+)?';
const NO = '(?:NO|[Nn]o|[Ww]ithout|[Bb]an|[Bb]anning|[Ss]kip|[Dd]rop|[Ee]xcept|[Mm]inus)';
const BANNED_NAMES = new RegExp(`(?<![\\p{L}\\p{N}])${NO}\\s+(${NAME}(?:${NAME_JOIN}${NAME})*)`, 'gu');
const BANNED_QUOTED = /(?<![\p{L}\p{N}])(?:no|without|ban|banning|skip|drop|except|minus)\s+"([^"]{2,80})"/giu;
const NOT_A_CARD = new Set((
  'white blue black red green colorless colourless mono common commons uncommon uncommons rare rares mythic mythics '
  + 'ramp draw removal wipe wipes board lands land basics basic creatures creature instants instant sorceries sorcery '
  + 'artifacts artifact enchantments enchantment planeswalkers planeswalker legends legendary tokens token counters '
  + 'counterspells combos combo infinite tutors tutor staples staple proxies cards card spells spell mana rocks top '
  + 'thanks thank idea way problem worries need more one really wait sorry clue good bad luck kidding doubt matter '
  + 'point reason rush worry comment budget limit limits rules rule twist theme tribe'
).split(' '));

const isCardName = (name) => {
  const words = fold(name).split(/[^a-z0-9']+/).filter(Boolean);
  return words.some(word => !NOT_A_CARD.has(word) && !/^\d+$/.test(word) && !Object.hasOwn(NAMED_IDENTITY, word)
    && !themeByKey(word) && !WISH_TRIBES.has(tribeWord(word)));
};

// Names are read off the text as typed, and blanked out of it afterwards so
// "no Red Elemental Blast" does not also rule out red.
const bannedIn = (said) => {
  const names = [];
  let rest = said;
  const blank = (all) => ' '.repeat(all.length);
  rest = rest.replace(BANNED_QUOTED, (all, name) => {
    names.push(name.trim());
    return blank(all);
  });
  rest = rest.replace(BANNED_NAMES, (all, list) => {
    const found = list.split(new RegExp(NAME_JOIN, 'u')).map(name => name.trim().replace(/[-']+$/, '')).filter(isCardName);
    if (!found.length) return all;
    names.push(...found);
    return blank(all);
  });
  return { names, rest };
};

// Words that are a theme's alias and far more often something else in a
// sentence: "more lands" wants lands, not a landfall deck.
const NOT_A_THEME_ALONE = new Set(['counter', 'counters', 'life', 'spells', 'instants', 'lands', 'land', 'power', 'copy', 'copies', 'random']);
// Card types as people say them, and the ones that are also something a deck
// can be ABOUT: a type when asked for ("more artifacts"), a theme when named
// flat ("artifacts").
const THEME_OF_TYPE = Object.freeze({
  artifact: 'artifacts', enchantment: 'enchantments', equipment: 'equipment', aura: 'auras',
  vehicle: 'vehicles', planeswalker: 'planeswalkers'
});
const TYPE_OF = Object.freeze({
  artifact: 'artifact', artifacts: 'artifact', enchantment: 'enchantment', enchantments: 'enchantment',
  equipment: 'equipment', aura: 'aura', auras: 'aura', vehicle: 'vehicle', vehicles: 'vehicle',
  planeswalker: 'planeswalker', planeswalkers: 'planeswalker', legendary: 'legendary', legends: 'legendary', legend: 'legendary',
  creature: 'creature', creatures: 'creature', instant: 'instant', instants: 'instant', sorcery: 'sorcery', sorceries: 'sorcery'
});

// Each role by the words people use for it. Earliest in the sentence wins,
// which is also why "mass removal" is a wipe: it starts sooner than "removal".
const ROLE_WORDS = Object.freeze([
  ['wipe', /\b(?:board ?wipes?|wipes?|wraths?|sweepers?|mass removal)\b/],
  ['removal', /\b(?:removal|kill spells?|answers?|interaction)\b/],
  ['ramp', /\b(?:ramp|mana rocks?|mana dorks?|acceleration|more mana)\b/],
  ['draw', /\b(?:card draw|card advantage|draw)\b/],
  ['win', /\b(?:win ?cons?|win conditions?|finishers?|ways? to win|a way to win)\b/],
  ['land', /\b(?:lands?|mana base)\b/]
]);

const tribeIn = (words, used) => {
  for (const size of [2, 1]) {
    for (let i = 0; i + size <= words.length; i += 1) {
      if (used.has(i) || (size === 2 && used.has(i + 1))) continue;
      const said = words.slice(i, i + size).join(' ');
      const type = tribeWord(said);
      // `tribeWord` drops the words that are not a tribe, so "giant creature"
      // comes back as "giant": the answer has to be as long as the question.
      if (!WISH_TRIBES.has(type) || type.split(' ').length !== size) continue;
      // The singular is a tribe only when the sentence leaves no doubt:
      // "goblin tribal", or the one word alone. "A giant creature" is not Giants.
      const plural = said.replace(/^['-]+|['-]+$/g, '') !== type;
      const sure = plural || SAME_IN_THE_PLURAL.has(type) || words.length === size || DECK_WORDS.has(words[i + size]);
      if (!sure) continue;
      for (let k = i; k < i + size; k += 1) used.add(k);
      return type;
    }
  }
  return null;
};

const themeIn = (words, used) => {
  for (const size of [3, 2, 1]) {
    for (let i = 0; i + size <= words.length; i += 1) {
      const span = Array.from({ length: size }, (_unused, k) => i + k);
      if (span.some(k => used.has(k))) continue;
      const said = words.slice(i, i + size).join(' ');
      if (size === 1 && (NOT_A_THEME_ALONE.has(said) || Object.hasOwn(TYPE_OF, said))) continue;
      const theme = themeByKey(said);
      if (!theme) continue;
      span.forEach(k => used.add(k));
      return theme.key;
    }
  }
  return null;
};

// Up to two type words, so "legendary creatures" stays the two it is.
const typeIn = (words, used) => {
  const types = [];
  words.forEach((word, i) => {
    if (used.has(i) || !Object.hasOwn(TYPE_OF, word) || types.length === 2 || types.includes(TYPE_OF[word])) return;
    used.add(i);
    types.push(TYPE_OF[word]);
  });
  if (!types.length) return null;
  return { type: types.join(' '), theme: types.length === 1 ? THEME_OF_TYPE[types[0]] || null : null };
};

// "No goblins" names a tribe in order to refuse it. Nothing here can make a
// rule of that, so the word after a refusal — and the next one, where the two
// are one thing ("no board wipes") — is not read as something wanted.
const REFUSING = new Set(['no', 'without', 'fewer', 'less', 'never', 'skip', 'drop', 'minus', 'except']);

const refusedIn = (words) => {
  const refused = new Set();
  words.forEach((word, i) => {
    if (!REFUSING.has(word) || i + 1 >= words.length) return;
    refused.add(i + 1);
    const pair = words.slice(i + 1, i + 3).join(' ');
    if (i + 2 < words.length && (themeByKey(pair) || ROLE_WORDS.some(([, pattern]) => new RegExp(`^(?:${pattern.source})$`).test(pair)))) refused.add(i + 2);
  });
  return refused;
};

const roleIn = (text) => {
  let found = null;
  for (const [role, pattern] of ROLE_WORDS) {
    const at = text.search(pattern);
    if (at >= 0 && (!found || at < found.at)) found = { role, at };
  }
  return found ? found.role : null;
};

const numberIn = (text) => Number(text.replace(/,/g, ''));

const ONLY_OPENED = saying(
  'only (?:what|the cards|cards) (?:we(?:\'ve| have)? |i(?:\'ve| have)? )?(?:opened|open|pulled|cracked)',
  'only (?:from|out of) (?:the |our |my )?packs?', 'pack[- ]only'
);
const ENGINE_ONLY = saying('engine[- ]run(?: cards?)? only', 'only engine[- ]run', 'engine[- ]only');

// The twists a player can say in a sentence.
const twistsIn = (low) => {
  const rules = [];
  if (ONLY_OPENED.test(low)) rules.push({ kind: 'opened', params: {} });
  if (ENGINE_ONLY.test(low)) rules.push({ kind: 'engineOnly', params: {} });
  const cap = low.match(/\b(?:mana value|mv|cmc)\s*(\d+)\s*(?:or|and) (?:less|lower|under|below)\b/)
    || low.match(/\b(\d+)\s*(?:mana|mv|cmc)\s*(?:or|and) (?:less|lower|under|below)\b/)
    || low.match(/\bnothing (?:over|above|more than|costing more than)\s*(\d+)\s*(?:mana|mv|cmc)\b/)
    || low.match(/\bcurve (?:stops|tops out|ends|caps) at\s*(\d+)\b/)
    || low.match(/\bmax(?:imum)? (?:mana value|mv|cmc) (?:of )?(\d+)\b/);
  if (cap) rules.push({ kind: 'mvCap', params: { max: Number(cap[1]) } });
  const parity = low.match(/\b(odd|even)(?:[- ](?:mana values?|costs?|cmc|mv|numbers?))? only\b|\bonly (odd|even)\b|\b(odd|even) (?:mana values?|costs|cmc|mv)\b/);
  if (parity) rules.push({ kind: 'parity', params: { odd: (parity[1] || parity[2] || parity[3]) === 'odd' } });
  const letter = low.match(/\b(?:start|starts|starting|begin|begins|beginning) with (?:the letter |an? )?["']?([a-z])["']?(?![a-z'])/)
    || low.match(/\bthe letter ["']?([a-z])["']?(?![a-z'])/);
  if (letter) rules.push({ kind: 'initial', params: { letter: letter[1] } });
  const top = low.match(/\b(?:no|nothing (?:in|from)|outside|past|beyond|not in)(?: the)? top[- ]?(\d[\d,]*)(k)?\b/);
  if (top) rules.push({ kind: 'deepCuts', params: { minRank: numberIn(top[1]) * (top[2] ? 1000 : 1) } });
  return rules;
};

/**
 * What the player asked for, read without a model: `{ constraints, ask,
 * weirder, cheaper }`. `constraints` are rules the sentence proposes (clean,
 * `by: 'player'`), `ask` is a search for `buildSearchQuery` — a role, a
 * tribe, a theme, a type, some words, a price — or null, and the two flags
 * are "weirder" and "cheaper" said in any of the usual ways. A sentence it
 * makes nothing of comes back empty, not guessed at.
 */
export const parseWish = (text) => {
  const said = typeof text === 'string'
    ? text.slice(0, WISH_MAX).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim()
    : '';
  if (!said) return { constraints: [], ask: null, weirder: false, cheaper: false };

  const { names, rest } = bannedIn(said);
  // Words in quotation marks, or after "that says", are words to look for ON
  // a card. They are lifted out before anything else is read, so that
  // "something that says draw a card" is not also a request for card draw.
  let wanted = '';
  let low = rest.replace(/"([^"]{2,60})"/, (all, phrase) => {
    wanted = sanitizeQueryText(phrase);
    return ' '.repeat(all.length);
  }).toLowerCase();
  const says = wanted ? null : low.match(/\bthat (?:says?|reads?|mentions?) (.+)$/);
  if (says) {
    wanted = sanitizeQueryText(says[1]);
    low = low.slice(0, says.index);
  }
  const proposed = [];
  const ask = {};

  // What is being asked for — read first, because whether a price is a rule
  // depends on whether there is anything for it to be the price OF.
  const words = low.match(/[a-z0-9+/'-]+/g) || [];
  const used = refusedIn(words);
  const theme = themeIn(words, used);
  const tribe = tribeIn(words, used);
  const typed = typeIn(words, used);
  const role = roleIn(words.filter((_word, i) => !used.has(i)).join(' '));
  // A job is only ever asked for — no rule is made of "ramp" — so naming one
  // makes the sentence a request whatever else it says.
  const asking = ASKING.test(low) || Boolean(wanted) || Boolean(role);
  if (role) ask.role = role;
  if (tribe) {
    ask.tribe = tribe;
    if (!asking) proposed.push({ kind: 'tribe', params: { type: tribe } });
  }
  if (theme) {
    ask.theme = theme;
    if (!asking) proposed.push({ kind: 'theme', params: { key: theme } });
  }
  if (typed) {
    if (typed.theme && !asking && !theme) {
      ask.theme = typed.theme;
      proposed.push({ kind: 'theme', params: { key: typed.theme } });
    } else {
      ask.type = typed.type;
    }
  }
  if (wanted) ask.text = wanted;
  const hasAsk = Object.keys(ask).length > 0;

  const money = moneyIn(low);
  if (money.length && asking && hasAsk && !WHOLE_DECK.test(low)) {
    ask.maxUsd = Math.min(...money.map(one => one.amount));
  } else {
    for (const { amount, each } of money) {
      proposed.push(each ? { kind: 'perCard', params: { max: amount } } : { kind: 'budget', params: { total: amount } });
    }
  }

  const identity = coloursIn(low, asking);
  if (identity) proposed.push({ kind: 'colors', params: { identity } });
  const rarity = rarityIn(low);
  if (rarity) proposed.push({ kind: 'rarity', params: { max: rarity } });
  if (names.length) proposed.push({ kind: 'banned', params: { names } });
  proposed.push(...twistsIn(low));

  return {
    constraints: normalizeConstraints(proposed.map(rule => ({ ...rule, by: 'player' }))),
    ask: hasAsk ? ask : null,
    weirder: WEIRDER.test(low),
    cheaper: CHEAPER.test(low)
  };
};
