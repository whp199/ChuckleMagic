// src/services/deckRules.js — the deck's arithmetic (0.96.0).
//
// THE PROBLEM THIS SOLVES. At Brew Night the deck is described in six places
// at once: the bench beside the table (a count, a price, a curve, four
// lights, the rows still short), a guest's prompt (the same numbers in
// words), the scripted partner deciding what to offer, the auto-filler, the
// line the Deck Box shows, and the text a match is started from. Work those
// out where each is needed and they disagree — the prompt says six ramp
// spells and the bench says seven, the bench says a hundred cards and the
// saved list has ninety-eight lines. So every number about the deck is
// worked out HERE, from the room alone, and everything else reads it.
//
// Five choices shape the file:
//
//   * COUNT WHAT IS THERE. A quantity counts: nine Nazgûl are nine cards on
//     the curve and nine times the price. The commander and a Background are
//     cards of the deck for its size, its price, its curve and its legality;
//     they are not filed under a row, because nobody chose them for a job.
//   * A ROW IS WHERE A CARD IS FILED — EXCEPT TWO. The player may re-file any
//     card, and a row counts what is filed under it. But a land is a land
//     wherever it is filed (the basics are worked out from that count), and
//     a card is on theme whatever job it does: the theme row counts a Zombie
//     filed as removal, because the brief's goal is how many Zombies there
//     are, not how many cards have no other use.
//   * UNKNOWN STAYS UNKNOWN. A card with no rank is left out of the Fresh
//     share and counted beside it. A card with no price is named, not priced
//     at nothing. A card whose legality nobody knows turns a light to
//     "unverified", never to "bad" and never to "ok".
//   * THE TEXT IS A CONTRACT. `deckText` writes exactly the lines the
//     decklist importer reads — a quantity and a front-face name — with the
//     commander first, because the home screen takes the first card that can
//     lead as the commander. The lines after it are in a fixed order, so the
//     same deck saves as the same text however it was put together and the
//     Deck Box does not collect copies. (0.97.0: a commander the rules would
//     NOT have picked — a Rule 0 one — is tagged `*CMDR*`, the mark the
//     importer reads, or the first legend in the ninety-nine would be seated
//     in its place. No other deck's text changes by a character.)
//   * RULE 0 IS A THIRD ANSWER (0.97.0). A deck with a banned card in it is
//     not legal and not broken: it is legal once a table agrees. So the
//     legality light has a state of its own for it, 'rule0', the deck may be
//     saved and played, and what it has to ask the table for is listed
//     (`deckLegality().rule0`, `ruleZeroAsk`). With the switch off the same
//     cards are simply 'bad', as they always were.
//   * THE FILLER GOES THROUGH THE GATE. `autoFill` decides what a deck is
//     short of; whether a card may go in is `admitCard`'s to say, with the
//     brief held against the filler as it is against a guest.
//
// The four simplest questions — `commanderOf`, `backgroundOf`, `deckCount`,
// `copyLimit` — are handed on from `hangoutConstraints.js`: the gate needs
// them, and this file needs the gate.
//
// PURE. A room and plain options in, plain values out. No fetch, no storage,
// no clock, no randomness; nothing handed in is written to. `deckBlurb`
// reads the persona roster for a guest's name, and that is the one thing
// here that is not in the room.

import { COLOR_ORDER, ROLES } from './hangoutTypes';
import { frontNameOf, isBasicLand, isLand, priceOf } from './cardCatalogue';
import { roleOf } from './cardQuery';
import { getOpponent } from './opponents';
import { COMMANDER_MARK, parseDecklistLine } from './decklist';
import { canLeadDeck, commandPair, isBackground, pairRefusal } from '../engine/commanderPermission';
import {
  DECK_SIZE, admitCard, backgroundOf, commanderOf, copyLimit, deckCardsOf, deckCount, identityOf,
  normalizeConstraints, outsideFormat, ruleZeroCards, ruleZeroOn, spendOf, supportLevelOf, themeGoalOf
} from './hangoutConstraints';

export { backgroundOf, commanderOf, copyLimit, deckCount };

// ─── The numbers ────────────────────────────────────────────────────────────

/** Past this EDHREC rank a card is fresh: not one of the thousand every deck is built from. */
export const FRESH_RANK = 1000;

/** At this rank or inside it a card is a staple. */
export const STAPLE_RANK = 300;

/** Past this rank a card is a deep cut. */
export const DEEP_CUT_RANK = 5000;

/** How many cards of each job a deck wants before anything is known about it. */
export const SKELETON = Object.freeze({ land: 37, ramp: 10, draw: 10, removal: 8, wipe: 3, win: 3 });

/** A pull worth making a noise about, in dollars. */
export const BIG_PULL_USD = 10;

// A deck whose spells average two and a half mana or less gets by on fewer
// lands — once there are enough spells for an average to mean anything: one
// cheap card is not a low curve.
const LEAN = Object.freeze({ avgMv: 2.5, lands: 34, sample: 20 });

// A commander that costs six or more is a card the deck has to ramp into.
const HEAVY = Object.freeze({ commanderMv: 6, ramp: 12 });

// At most this share of the land row is filled from the cards on the table.
// The rest is left for basic lands: thirty-seven lands dealt off a search
// are thirty-seven lands that mostly do not make the deck's colours.
const NONBASIC_LAND_SHARE = 0.5;

const ROW_LABELS = Object.freeze({
  land: 'Lands', ramp: 'Ramp', draw: 'Card draw', removal: 'Removal', wipe: 'Board wipes', win: 'Ways to win'
});

// ─── Small readers ──────────────────────────────────────────────────────────

const listOf = (value) => (Array.isArray(value) ? value : []);
const zeroes = (keys) => Object.fromEntries(keys.map(key => [key, 0]));
const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || '';
const keyOf = (card) => card?.oracleId || card?.id || '';
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const counted = (n, word) => `${grouped(n)} ${word}${n === 1 ? '' : 's'}`;
const joined = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const listed = (names) => (names.length <= 3 ? joined(names) : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`);

// A seat of the deck that is a land, whatever row the player filed it under
// — and a card the player filed as a land, whatever its front face says (a
// spell with a land on its back is played as one more often than not).
const isLandSeat = (seat) => isLand(seat.card) || seat.entry?.role === 'land';

const landsIn = (room) => deckCardsOf(room).reduce((n, seat) => n + (isLandSeat(seat) ? seat.qty : 0), 0);

// The spells' mana values: eight bars (the last is seven and up), how many
// spells there are, and their average — as it is, for the decisions made on
// it; the bench rounds it for show. A land's front face has no mana value
// worth plotting.
const curveOf = (room) => {
  const curve = Array(8).fill(0);
  let cards = 0;
  let total = 0;
  for (const { card, qty } of deckCardsOf(room)) {
    if (!card || isLand(card)) continue;
    const mv = Number.isFinite(card.cmc) ? Math.max(0, card.cmc) : 0;
    curve[Math.min(7, Math.floor(mv))] += qty;
    cards += qty;
    total += mv * qty;
  }
  return { curve, cards, avgMv: cards ? total / cards : 0 };
};

const rolesIn = (room) => {
  const roles = zeroes(ROLES);
  for (const { slot, qty, entry } of deckCardsOf(room)) {
    if (slot === 'main') roles[ROLES.includes(entry.role) ? entry.role : 'other'] += qty;
  }
  return roles;
};

// ─── Legality ───────────────────────────────────────────────────────────────

// What a light says when two things are true of it: the worse one.
const LIGHT_RANK = Object.freeze({ ok: 0, unverified: 1, rule0: 2, bad: 3 });

/**
 * Whether the deck is a legal Commander deck, and what stands in the way:
 * `{ legal, lights, issues, rule0, unverified }`. The four lights — `size`,
 * `singleton`, `identity`, `legality` — are each 'ok', 'bad' or
 * 'unverified', and the legality light may also be 'rule0'; an issue is
 * `{ code, light, text, cardIds }`, one plain sentence under the light it
 * belongs to. A legality nobody knows is 'unverified', a warning and never a
 * refusal. `legal` means no light is bad — and the size light is bad until
 * the deck is exactly a hundred cards with a commander.
 *
 * RULE 0. While the brief's `rule0` is on, a card outside Commander's list
 * and a commander the rules would not let lead are not 'bad': each is an
 * issue with the code 'rule0', the legality light reads 'rule0' (unless
 * something else has turned it bad), and `rule0` lists them —
 * `[{ cardId, name, slot, code, short, text }]`, the commander first, one
 * entry per reason (a commander can have two). `legal` is then
 * true for a deck that is legal apart from those, which is what lets it be
 * saved and played; a caller that means "legal by the book" asks for
 * `legal && !rule0.length`. `unverified` is true when some light could not
 * be checked — said apart, because a light shows one state and 'rule0'
 * outranks 'unverified' on the one they share.
 */
export const deckLegality = (room) => {
  const lights = { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' };
  const issues = [];
  const flag = (light, state, code, text, cardIds = [], more = {}) => {
    issues.push({ code, light, text, cardIds, ...more });
    if (LIGHT_RANK[state] > LIGHT_RANK[lights[light]]) lights[light] = state;
  };
  const waived = ruleZeroOn(room);
  const rule0 = [];

  const seats = deckCardsOf(room);
  const commander = commanderOf(room);
  const background = backgroundOf(room);
  const count = seats.reduce((n, seat) => n + seat.qty, 0);

  if (!commander) flag('size', 'bad', 'commander', 'The deck has no commander yet.');
  if (count < DECK_SIZE) {
    flag('size', 'bad', 'size', `The deck has ${counted(count, 'card')} — a Commander deck is exactly ${DECK_SIZE}, the commander included.`);
  } else if (count > DECK_SIZE) {
    flag('size', 'bad', 'size', `The deck has ${counted(count, 'card')} — ${count - DECK_SIZE} too many.`);
  }

  // One group per card, whichever printings it is held in.
  const groups = new Map();
  for (const seat of seats) {
    const key = seat.card ? keyOf(seat.card) : seat.cardId;
    const group = groups.get(key) || { card: seat.card, qty: 0, cardIds: [] };
    group.qty += seat.qty;
    if (!group.cardIds.includes(seat.cardId)) group.cardIds.push(seat.cardId);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    if (!group.card) continue;
    const limit = copyLimit(group.card);
    if (group.qty <= limit) continue;
    const name = calledOf(group.card);
    flag('singleton', 'bad', 'singleton', limit === 1
      ? `${name} is in the deck ${group.qty} times — Commander allows one copy of a card.`
      : `The deck has ${group.qty} copies of ${name} — that card allows ${limit}.`, group.cardIds);
  }

  const identity = identityOf(room);
  if (identity === null) {
    // Nothing to hold the cards to yet. An empty table is not a warning.
    if (count) flag('identity', 'unverified', 'identity', 'Colour identity is the commander\'s to set — crown one and the deck is checked against it.');
  } else {
    for (const seat of seats) {
      if (!seat.card || listOf(seat.card.colorIdentity).every(colour => identity.includes(colour))) continue;
      flag('identity', 'bad', 'identity', `${calledOf(seat.card)} is outside the commander's colour identity.`, [seat.cardId]);
    }
  }

  if (commander && !canLeadDeck(commander) && !waived) {
    flag('legality', 'bad', 'commander', `${calledOf(commander)} cannot lead a deck.`, [commander.id]);
  }
  // EDHREC cluster 550 — the second seat holds a Background or a partner.
  if (background && commander && !commandPair(commander, background)) {
    flag('legality', 'bad', 'background', isBackground(background)
      ? `${calledOf(background)} cannot stand beside ${calledOf(commander)} as its Background.`
      // A partner that does not pair is sent away as a partner (the bench's fix says so).
      : pairRefusal(commander, background, calledOf), [background.id], isBackground(background) ? {} : { partner: true });
  }
  const missing = seats.filter(seat => !seat.card);
  if (missing.length) {
    const [has, it] = missing.length === 1 ? ['has', 'it'] : ['have', 'them'];
    flag('legality', 'bad', 'missing',
      `${counted(missing.length, 'card')} in the deck ${has} no card record — take ${it} out and add ${it} again.`,
      missing.map(seat => seat.cardId));
  }
  // In by the table's leave: said under the legality light, and listed — the
  // commander first, and for each card the list before the lead.
  for (const one of waived ? ruleZeroCards(room) : []) {
    for (const note of one.notes) {
      flag('legality', 'rule0', 'rule0', `Rule 0: ${note.reason}`, [one.cardId]);
      // EDHREC cluster 550 — a partner in the second seat is said to be one.
      rule0.push({ cardId: one.cardId, name: calledOf(one.card), slot: one.slot, code: note.code, short: note.short, text: note.reason,
        ...(one.slot === 'background' && one.card && !isBackground(one.card) ? { partner: true } : {}) });
    }
  }
  const unknown = [];
  for (const seat of seats) {
    if (!seat.card) continue;
    const legality = seat.card.legalCommander;
    const outside = outsideFormat(seat.card);
    if (outside) {
      if (!waived) flag('legality', 'bad', 'illegal', outside.reason, [seat.cardId]);
    } else if (legality !== 'legal' && legality !== 'restricted') {
      unknown.push(seat);
    }
  }
  if (unknown.length) {
    const names = [...new Set(unknown.map(seat => calledOf(seat.card)))];
    flag('legality', 'unverified', 'unverified',
      `${counted(names.length, 'card')} ${names.length === 1 ? 'has' : 'have'} no Commander legality on record: ${listed(names)}.`,
      unknown.map(seat => seat.cardId));
  }

  // The size light is the one that knows about the commander and the
  // hundred, so "no light is bad" is the whole of legal.
  return {
    legal: !Object.values(lights).includes('bad'),
    lights,
    issues,
    rule0,
    unverified: issues.some(issue => issue.code === 'unverified' || (issue.code === 'identity' && lights.identity === 'unverified'))
  };
};

/**
 * What a Rule 0 deck has to ask its table for, as text a player can paste to
 * the people they play with — or '' for a deck that asks for nothing. One
 * line for the deck, one per card with the plain reason it needs the
 * table's leave, and a closing line that says the rest is by the book only
 * when it is.
 */
export const ruleZeroAsk = (room) => {
  const legality = deckLegality(room);
  if (!legality.rule0.length) return '';
  // A commander can be outside the list AND not a card that may lead: one line, both reasons.
  const byCard = new Map();
  for (const one of legality.rule0) {
    const held = byCard.get(one.cardId) || { name: one.name, slot: one.slot, partner: one.partner === true, texts: [] };
    held.texts.push(one.short);
    byCard.set(one.cardId, held);
  }
  const lines = [`Rule 0 ask — ${deckNameOf(room)}`];
  for (const { name, slot, partner, texts } of byCard.values()) {
    lines.push(`${slot === 'commander' ? 'Commander: ' : slot === 'background' ? (partner ? 'Partner: ' : 'Background: ') : ''}${name} — ${texts.join('; ')}.`);
  }
  const clean = Object.entries(legality.lights).every(([light, state]) => state === 'ok' || (light === 'legality' && state === 'rule0'));
  lines.push(clean
    ? `Everything else is a legal ${DECK_SIZE}-card Commander deck.`
    : 'The rest of the deck is not finished or not checked yet.');
  return lines.join('\n');
};

// ─── What the deck is made of ───────────────────────────────────────────────

// The halves a player pays for from the hand: both costs of a split card, an
// Adventure or a modal two-faced card count; the back of a card that only
// transforms into it never does.
const BOTH_COSTS_PAID = new Set(['split', 'adventure', 'modal_dfc']);

const costsOf = (card) => (BOTH_COSTS_PAID.has(card.layout) && listOf(card.cardFaces).length > 1
  ? card.cardFaces.map(face => face?.manaCost || '')
  : [card.manaCost || '']);

// Every coloured symbol in a card's cost. A hybrid symbol counts for both of
// its colours: either pays for it, and both pull on the mana base.
const addPips = (pips, card, qty) => {
  for (const cost of costsOf(card)) {
    for (const symbol of cost.matchAll(/\{([^}]+)\}/g)) {
      for (const colour of COLOR_ORDER) if (symbol[1].includes(colour)) pips[colour] += qty;
    }
  }
};

const pipsIn = (room) => {
  const pips = zeroes(COLOR_ORDER);
  for (const { card, qty } of deckCardsOf(room)) if (card && !isLand(card)) addPips(pips, card, qty);
  return pips;
};

const ANY_COLOUR = /\bmana of any (?:one )?(?:colou?r|type)\b|\bany combination of colou?rs\b/i;

// The colours a land can make, read from every "Add …" on it. Reminder text
// is read too — a basic land's whole mana ability, and a dual land's, is
// printed in brackets. "Any colour" is the deck's own colours once they are
// known; a land that only fetches another makes nothing by itself and counts
// for nothing. A spell filed as a land is read on both faces: the land is on
// its back.
const madeBy = (card, identity) => {
  const made = new Set();
  const text = isLand(card) ? card.rulesText : `${card.rulesText || ''}\n${card.backRulesText || ''}`;
  for (const clause of String(text || '').matchAll(/\badds?\b([^.\n]*)/gi)) {
    for (const symbol of clause[1].matchAll(/\{([WUBRGC])\}/g)) made.add(symbol[1]);
    if (ANY_COLOUR.test(clause[1])) (identity ?? COLOR_ORDER).forEach(colour => made.add(colour));
  }
  return made;
};

const TYPE_TESTS = Object.freeze([
  ['creature', /\bCreature\b/], ['planeswalker', /\bPlaneswalker\b/], ['instant', /\bInstant\b/],
  ['sorcery', /\bSorcery\b/], ['artifact', /\bArtifact\b/], ['enchantment', /\bEnchantment\b/]
]);
const TYPE_KEYS = Object.freeze(['creature', 'instant', 'sorcery', 'artifact', 'enchantment', 'planeswalker', 'land', 'other']);

// One type a card: a land is a land, an artifact creature is a creature.
const typeOf = (card) => {
  if (isLand(card)) return 'land';
  const found = TYPE_TESTS.find(([, test]) => test.test(card.typeLine || ''));
  return found ? found[0] : 'other';
};

/**
 * Everything the bench shows about the deck, commander included:
 * `{ count, curve, avgMv, pips, sources, types, price, fresh, engine, roles }`.
 * `curve` is eight bars of the spells' mana values (0 to 7 and up); `pips`
 * the coloured symbols in their costs; `sources` how many lands make each
 * colour; `fresh.share` the fraction (0 to 1) of the ranked spells that sit
 * past `FRESH_RANK`, with the unranked counted beside it; `engine` needs the
 * caller's `supportOf` and is all `unknown` without it; `roles` counts the
 * ninety-nine by the row each card is filed under.
 */
export const deckStats = (room, { supportOf } = {}) => {
  const identity = identityOf(room);
  const { curve, avgMv } = curveOf(room);
  const pips = zeroes(COLOR_ORDER);
  const sources = zeroes([...COLOR_ORDER, 'C']);
  const types = zeroes(TYPE_KEYS);
  const engine = zeroes(['full', 'partial', 'none', 'unknown']);
  const fresh = { share: 0, staples: 0, deepCuts: 0, unranked: 0, counted: 0 };
  let past = 0;
  let count = 0;

  for (const seat of deckCardsOf(room)) {
    const { card, qty } = seat;
    count += qty;
    if (!card) {
      // A card nobody has a record of is still a card of the deck.
      types.other += qty;
      engine.unknown += qty;
      continue;
    }
    types[typeOf(card)] += qty;
    engine[supportLevelOf(card, supportOf)] += qty;
    if (isLandSeat(seat)) for (const colour of madeBy(card, identity)) sources[colour] += qty;
    if (isLand(card)) continue;
    addPips(pips, card, qty);
    if (!Number.isFinite(card.edhrecRank)) {
      fresh.unranked += qty;
      continue;
    }
    fresh.counted += qty;
    if (card.edhrecRank > FRESH_RANK) past += qty;
    if (card.edhrecRank <= STAPLE_RANK) fresh.staples += qty;
    if (card.edhrecRank > DEEP_CUT_RANK) fresh.deepCuts += qty;
  }
  fresh.share = fresh.counted ? Math.round((past / fresh.counted) * 10000) / 10000 : 0;

  return {
    count, curve, avgMv: Math.round(avgMv * 100) / 100, pips, sources, types,
    price: spendOf(room), fresh, engine, roles: rolesIn(room)
  };
};

// ─── The skeleton ───────────────────────────────────────────────────────────

/** How many lands this deck wants: thirty-seven, or thirty-four once its spells are cheap enough. */
export const landTarget = (room) => {
  const { cards, avgMv } = curveOf(room);
  return cards >= LEAN.sample && avgMv <= LEAN.avgMv ? LEAN.lands : SKELETON.land;
};

/**
 * The deck's rows with what each has and wants: `[{ role, label, have,
 * want }]` — lands, ramp, card draw, removal, wipes, ways to win, and a theme
 * row when the brief names a tribe or a theme. `SKELETON` adapted to the
 * deck: fewer lands under a low curve, more ramp under an expensive commander.
 */
export const skeletonFor = (room) => {
  const roles = rolesIn(room);
  const commander = commanderOf(room);
  const want = {
    ...SKELETON,
    land: landTarget(room),
    ramp: commander && commander.cmc >= HEAVY.commanderMv ? HEAVY.ramp : SKELETON.ramp
  };
  const rows = Object.keys(SKELETON).map(role => ({
    role, label: ROW_LABELS[role], have: role === 'land' ? landsIn(room) : roles[role], want: want[role]
  }));
  const theme = themeGoalOf(room);
  if (theme) {
    const have = deckCardsOf(room).reduce((n, seat) => n + ((seat.card && theme.counts(seat.card)) || seat.entry?.role === 'theme' ? seat.qty : 0), 0);
    rows.push({ role: 'theme', label: theme.label, have, want: theme.want });
  }
  return rows;
};

/**
 * The row furthest short of what it wants, as a share of it, or null when no
 * row is short. Lands come last: the basics fill that row in one move, so it
 * is only the answer when nothing else is missing.
 */
export const largestGap = (room) => {
  let worst = null;
  let lands = null;
  for (const row of skeletonFor(room)) {
    if (row.have >= row.want) continue;
    const share = (row.want - row.have) / row.want;
    if (row.role === 'land') lands = row.role;
    else if (!worst || share > worst.share) worst = { role: row.role, share };
  }
  return worst ? worst.role : lands;
};

const briefColours = (room) => normalizeConstraints(room?.brief?.constraints).find(rule => rule.kind === 'colors')?.params.identity ?? null;

/**
 * The basic lands that bring the deck up to its land target (and never past
 * a hundred cards), by colour: `{ W, U, B, R, G, C }`. They are split by the
 * coloured symbols in the spells' costs, evenly when there are none yet, and
 * a colourless deck gets Wastes (`C`). Before a commander is crowned the
 * brief's colours stand in; with neither there is nothing to go on, and
 * nothing is handed out.
 */
export const balanceBasics = (room) => {
  const basics = zeroes([...COLOR_ORDER, 'C']);
  const owed = Math.max(0, Math.min(landTarget(room) - landsIn(room), DECK_SIZE - deckCount(room)));
  if (!owed) return basics;
  const pips = pipsIn(room);
  const known = identityOf(room) ?? briefColours(room);
  if (known && !known.length) {
    basics.C = owed;
    return basics;
  }
  const colours = known ? COLOR_ORDER.filter(colour => known.includes(colour)) : COLOR_ORDER.filter(colour => pips[colour] > 0);
  if (!colours.length) return basics;

  const weights = colours.map(colour => pips[colour]);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const shares = weights.map(weight => (total ? (owed * weight) / total : owed / colours.length));
  const whole = shares.map(Math.floor);
  // The largest remainders take what the rounding left over; a tie goes to
  // the colour that comes first in WUBRG, so the answer never flickers.
  const order = shares.map((share, i) => i).sort((a, b) => (shares[b] - whole[b]) - (shares[a] - whole[a]) || a - b);
  let left = owed - whole.reduce((sum, n) => sum + n, 0);
  for (const i of order) {
    if (left <= 0) break;
    whole[i] += 1;
    left -= 1;
  }
  colours.forEach((colour, i) => { basics[colour] = whole[i]; });
  return basics;
};

// ─── Leaving the room ───────────────────────────────────────────────────────

// A name for sorting: accents folded, case ignored, compared by code unit so
// the order is the same on every machine.
const sortKey = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const byName = ([a], [b]) => {
  const left = sortKey(a);
  const right = sortKey(b);
  if (left !== right) return left < right ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
};

/**
 * The deck as decklist text, exactly what the decklist importer reads: the
 * commander on line 1, a Background or a partner on line 2, then `N <front-face name>` for
 * everything else — spells A to Z, then lands A to Z. No headers, no set
 * codes; a two-faced or split card is its front name.
 *
 * A commander the rules would not let lead (a Rule 0 one) carries the
 * importer's `*CMDR*` tag: the importer takes the first card that CAN lead,
 * and without the tag that is some legend of the ninety-nine. Every other
 * deck's text is what it always was.
 */
export const deckText = (room) => {
  const commander = commanderOf(room);
  const second = backgroundOf(room);
  const lines = [commander, second].filter(Boolean).map(card => `1 ${calledOf(card)}`);
  if (commander && !canLeadDeck(commander)) lines[0] = `${lines[0]} ${COMMANDER_MARK}`;
  // EDHREC cluster 550 — a partner is a second commander the importer reads
  // only when the list names both, so both carry the tag.
  if (commander && second && !isBackground(second)) lines.forEach((line, at) => { if (at < 2 && !line.endsWith(COMMANDER_MARK)) lines[at] = `${line} ${COMMANDER_MARK}`; });
  const spells = new Map();
  const lands = new Map();
  for (const seat of deckCardsOf(room)) {
    const name = seat.slot === 'main' && seat.card ? calledOf(seat.card) : '';
    if (!name) continue;
    const shelf = isLand(seat.card) ? lands : spells;
    // Two printings of one card are one line.
    shelf.set(name, (shelf.get(name) || 0) + seat.qty);
  }
  for (const shelf of [spells, lands]) {
    for (const [name, qty] of [...shelf].sort(byName)) lines.push(`${qty} ${name}`);
  }
  return lines.join('\n');
};

// 0.99.1 — TAKING THE LIST ELSEWHERE. `deckText` is the list this app reads
// back, and its `*CMDR*` tag is a promise to this app's importer. A deck
// site or a shop reads lists its own way, so the deck goes out in one of two
// shapes, both made from the same lines `deckText` writes:
//
//   * 'moxfield' — the Arena layout deck sites take in (Moxfield, Archidekt,
//     Arena itself): the command zone under a "Commander" header, the rest
//     under "Deck". The header says who leads, so no line carries a tag.
//     This app's own importer reads the header too.
//   * 'shopping' — what a shop's paste box wants (Card Kingdom, TCGplayer):
//     a quantity and a name on every line and nothing else, commanders
//     first. `basics: false` leaves out the plain basic lands, which most
//     players already own; snow-covered basics are bought, so they stay.
export const EXPORT_FORMATS = Object.freeze(['moxfield', 'shopping']);

const isPlainBasic = (card) => isBasicLand(card) && !/\bSnow\b/i.test(card?.typeLine || '');

/**
 * The deck as text for another site: `format` 'moxfield' (the default) or
 * 'shopping' (see above). Empty for a room with no cards.
 */
export const exportText = (room, { format = 'moxfield', basics = true } = {}) => {
  if (!EXPORT_FORMATS.includes(format)) throw new Error(`Unknown decklist format: ${format}`);
  const zone = [commanderOf(room), backgroundOf(room)].filter(Boolean);
  const leaders = zone.map(card => `1 ${calledOf(card)}`);
  const dropped = new Set();
  if (!basics) {
    for (const seat of deckCardsOf(room)) {
      if (seat.slot === 'main' && seat.card && isPlainBasic(seat.card)) dropped.add(calledOf(seat.card));
    }
  }
  // The rest is `deckText`'s own lines past the command zone, tags and all
  // stripped — so the two can never disagree about what is in the deck.
  const rest = deckText(room).split('\n').filter(Boolean).slice(zone.length)
    .filter(line => !dropped.has(parseDecklistLine(line)?.name));
  if (format === 'shopping') return [...leaders, ...rest].join('\n');
  const blocks = [];
  if (leaders.length) blocks.push(['Commander', ...leaders].join('\n'));
  if (rest.length) blocks.push(['Deck', ...rest].join('\n'));
  return blocks.join('\n\n');
};

/** A file name for the exported list: the deck's name, made safe for any disk. */
export const exportFileName = (room, format = 'moxfield') => {
  const base = deckNameOf(room).normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'brew-night-deck';
  return `${base}${format === 'shopping' ? '-shopping-list' : ''}.txt`;
};

/** What the deck is called: its own name, else the brief's title, else its commander's name. */
export const deckNameOf = (room) => {
  const named = [room?.deck?.name, room?.brief?.title].find(name => typeof name === 'string' && name.trim());
  return named ? named.trim() : calledOf(commanderOf(room)) || 'Brew Night deck';
};

// The home screen's key for each guest's chair, in seating order.
const GUEST_KEYS = Object.freeze(['last_opponent_id', 'last_seat3_persona', 'last_seat4_persona']);

/**
 * The home screen's own remembered keys, set so that it opens with this deck
 * in the player's seat and tonight's guests in the others: the decklist and
 * its name, the pod's size, a persona per guest, and the player's seat handed
 * back to the player. Never `pod_order`: the home screen keeps a stored order
 * only when it matches the pod's size, and one written here would seat the
 * table by an order nobody chose.
 */
export const handoffKeys = (room, text) => {
  const guests = listOf(room?.guests).filter(id => typeof id === 'string' && id).slice(0, GUEST_KEYS.length);
  const keys = {
    last_player_deck_v2: String(text ?? ''),
    last_player_deck_name_v2: deckNameOf(room),
    pod_size: String(Math.max(2, guests.length + 1))
  };
  guests.forEach((id, i) => { keys[GUEST_KEYS[i]] = id; });
  keys.player_seat_ai = '0';
  // The list alone does not say which of its cards stands beside the
  // commander, and the home screen seats a deck with no second commander
  // unless told. So the Background is named — or, with none, the key is
  // written empty, so one left by an earlier night cannot be picked up.
  keys.last_player_background_v2 = backgroundOf(room)?.name || '';
  return keys;
};

// A guest's short name, or nothing for an id the roster does not know — it
// would otherwise answer with its default persona's.
const shortNameOf = (id) => {
  const persona = getOpponent(id);
  return persona && persona.id === id ? persona.short || persona.name || '' : '';
};

/**
 * The line the Deck Box shows under a deck built here: the brief's title, who
 * it was built with, about what it costs, how fresh it is and how many
 * exceptions it took — "Pocket Change Zombies · with Liliana and Jace ·
 * about $38 · 71% fresh · 2 exceptions". A part with nothing to say is left out.
 */
export const deckBlurb = (room, stats) => {
  const facts = stats || deckStats(room);
  const parts = [];
  const title = typeof room?.brief?.title === 'string' ? room.brief.title.trim() : '';
  if (title) parts.push(title);
  const guests = listOf(room?.guests).map(shortNameOf).filter(Boolean);
  if (guests.length) parts.push(`with ${joined(guests)}`);
  const total = facts?.price?.total;
  if (Number.isFinite(total) && total > 0) parts.push(total < 1 ? 'under $1' : `about $${grouped(Math.round(total))}`);
  if (facts?.fresh?.counted > 0) parts.push(`${Math.round(facts.fresh.share * 100)}% fresh`);
  const held = new Set(deckCardsOf(room).map(seat => seat.cardId));
  const exceptions = listOf(room?.brief?.exceptions).filter(exception => held.has(exception?.cardId)).length;
  if (exceptions) parts.push(counted(exceptions, 'exception'));
  // Said of the deck, not of the switch: a Rule 0 night that used none of it built an ordinary deck.
  const byLeave = ruleZeroOn(room) ? ruleZeroCards(room).length : 0;
  if (byLeave) parts.push(counted(byLeave, 'Rule 0 card'));
  return parts.join(' · ');
};

/**
 * What a pack's cards come to, for the fun of it: `{ total, best, unpriced }`
 * — the sum of the prices on record, the dearest card as `{ cardId, name,
 * usd }` (null when none has a price), and how many had none.
 */
export const pullValue = (cards) => {
  let cents = 0;
  let unpriced = 0;
  let best = null;
  for (const card of listOf(cards)) {
    if (!card) continue;
    const usd = priceOf(card);
    if (usd === null) {
      unpriced += 1;
      continue;
    }
    cents += Math.round(usd * 100);
    if (!best || usd > best.usd) best = { cardId: card.id, name: calledOf(card), usd };
  }
  return { total: cents / 100, best, unpriced };
};

// ─── Finishing the deck ─────────────────────────────────────────────────────

const WHY = Object.freeze({
  ramp: 'The deck was short of ramp.',
  draw: 'The deck was short of card draw.',
  removal: 'The deck was short of removal.',
  wipe: 'The deck was short of board wipes.',
  win: 'The deck was short of ways to win.',
  land: 'A land for the mana base.',
  other: 'Rounds the deck out.'
});

// A deck finished here is going to be played here, and a card the engine
// does not run does nothing in Practice Mode: those go last.
const ENGINE_TIER = Object.freeze({ full: 0, partial: 1, unknown: 1, none: 2 });

const scoreWith = (score) => (card) => {
  if (typeof score !== 'function') return 0;
  try {
    const n = Number(score(card));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
};

// Engine-run first, then the caller's score, then the more played card, then
// the name: every tie is broken, so the same table fills the same deck.
const bestFirst = (a, b) => a.tier - b.tier
  || b.score - a.score
  || a.rank - b.rank
  || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

const themeFirst = (a, b) => Number(b.onTheme) - Number(a.onTheme) || bestFirst(a, b);

const shortRows = (room) => skeletonFor(room).filter(row => row.have < row.want).map(row => ({ role: row.role, missing: row.want - row.have }));

/**
 * Finishes a deck from the cards on the table, the same way every time:
 * `{ adds, unfilled }`. Each row of the skeleton that is short is filled
 * best-first from `candidates` — a card on the brief's theme before one that
 * is not, an engine-run card before one that needs the judge, then by
 * `score(card)` — then the theme row, then lands (half the land row at most:
 * the rest is for basics), then the best of the cards that have no row,
 * until the deck is a hundred less the lands it is still owed. Every card
 * goes through `admitCard` as the auto-filler, so the brief binds it, and
 * under a budget it is thrifty: no card goes in that would leave the seats
 * after it unpaid for. `adds` are `{ cardId, role, why }` in the order to add
 * them; `unfilled` are the rows still short as `{ role, missing }` — for
 * `land` that is the number of basics to hand out, and `other` is room
 * nothing on the table could fill. It adds nothing before a commander is
 * crowned, and never a card the player passed.
 */
export const autoFill = (room, candidates, { score, supportOf } = {}) => {
  const adds = [];
  // A deck is filled round its commander: before one is crowned any colour
  // fits, and most of what went in would have to come out again.
  if (!commanderOf(room)) return { adds, unfilled: shortRows(room) };

  const work = { ...room, cards: { ...room.cards }, deck: { ...room.deck, entries: [...listOf(room.deck.entries)] } };
  const admits = (card) => admitCard(card, work, { source: 'auto', supportOf }).ok;
  const theme = themeGoalOf(room);
  const scoreOf = scoreWith(score);
  const taken = new Set(deckCardsOf(room).map(seat => (seat.card ? keyOf(seat.card) : seat.cardId)));
  const passed = new Set(listOf(room?.steer?.dislikes));
  const table = [];
  for (const card of listOf(candidates)) {
    const key = keyOf(card);
    // Basic lands are not on offer here: they are handed out to balance the
    // colours once everything else is in.
    if (!card || typeof card.id !== 'string' || !key || taken.has(key) || passed.has(key) || isBasicLand(card)) continue;
    taken.add(key);
    // The first cut. What the gate refuses of the deck as it stands it will
    // refuse of the deck later: every add leaves less money and less room
    // than the one before, never more.
    if (!admits(card)) continue;
    table.push({
      card,
      name: calledOf(card),
      role: roleOf(card),
      onTheme: Boolean(theme?.counts(card)),
      tier: ENGINE_TIER[supportLevelOf(card, supportOf)],
      score: scoreOf(card),
      rank: Number.isFinite(card.edhrecRank) ? card.edhrecRank : Infinity,
      cents: Math.round((priceOf(card) ?? 0) * 100),
      done: false
    });
  }
  const spells = table.filter(item => item.role !== 'land').sort(theme ? themeFirst : bestFirst);

  const gapOf = (role) => {
    const row = skeletonFor(work).find(one => one.role === role);
    return row ? row.want - row.have : 0;
  };
  const landsOwed = () => Math.max(0, landTarget(work) - landsIn(work));
  // Room for spells: a hundred, less what is in, less the lands still to come.
  const spellRoom = () => DECK_SIZE - deckCount(work) - landsOwed();

  // THRIFT. Best-first under a budget spends the whole of it on the first
  // two rows and leaves sixty seats empty. So a card is passed over while
  // buying it would leave less than the cheapest cards on the table cost to
  // fill every spell seat after it. It is passed over, not dropped: when the
  // thrifty passes are done, what is left of the money buys what it can.
  const budget = normalizeConstraints(room?.brief?.constraints).find(rule => rule.kind === 'budget');
  const byPrice = budget ? [...spells].sort((a, b) => a.cents - b.cents) : [];
  const affordable = (item) => {
    if (!budget) return true;
    let seats = spellRoom() - (item.role === 'land' ? 0 : 1);
    let reserve = 0;
    for (const other of byPrice) {
      if (seats <= 0) break;
      if (other.done || other === item) continue;
      reserve += other.cents;
      seats -= 1;
    }
    return Math.round(budget.params.total * 100) - Math.round(spendOf(work).total * 100) - item.cents >= reserve;
  };

  const place = (item, role, why, thrifty = true) => {
    if (thrifty && !affordable(item)) return;
    // Placed or refused, the card has had its turn.
    item.done = true;
    if (!admits(item.card)) return;
    work.cards[item.card.id] = item.card;
    work.deck.entries.push({ cardId: item.card.id, qty: 1, role, by: 'auto', why, beat: Number.isFinite(room.beat) ? room.beat : 0 });
    adds.push({ cardId: item.card.id, role, why });
  };

  for (const role of ['ramp', 'draw', 'removal', 'wipe', 'win']) {
    for (const item of spells) {
      if (item.done || item.role !== role) continue;
      if (gapOf(role) <= 0 || spellRoom() <= 0) break;
      place(item, role, WHY[role]);
    }
  }
  if (theme) {
    for (const item of spells) {
      if (item.done || !item.onTheme) continue;
      if (gapOf('theme') <= 0 || spellRoom() <= 0) break;
      // Filed under the job it does where it has one: a Zombie that draws
      // cards is card draw, and the theme row counts it all the same.
      place(item, item.role === 'other' ? 'theme' : item.role, `On theme: ${theme.label}.`);
    }
  }
  const nonbasic = () => deckCardsOf(work).reduce((n, seat) => n + (isLandSeat(seat) && !isBasicLand(seat.card) ? seat.qty : 0), 0);
  for (const item of table.filter(one => one.role === 'land').sort(bestFirst)) {
    if (landsOwed() <= 0 || deckCount(work) >= DECK_SIZE || nonbasic() >= Math.ceil(landTarget(work) * NONBASIC_LAND_SHARE)) break;
    place(item, 'land', WHY.land);
  }
  // A card passed over for its price may come round again after its row's
  // turn, so the reason is worked out when it goes in, not assumed.
  const reasonFor = (item) => (item.role !== 'other' && gapOf(item.role) > 0 ? WHY[item.role] : WHY.other);
  // What is left is room for the cards that have no row: the creatures and
  // the odd pieces a deck is actually about. Only when the table has no more
  // of those does a twelfth ramp spell get the seat.
  for (const spare of [true, false]) {
    for (const item of spells) {
      if (item.done || (item.role === 'other') !== spare) continue;
      if (spellRoom() <= 0) break;
      place(item, item.role, reasonFor(item));
    }
  }
  // Seats still empty mean the table could not fill them all whatever was
  // saved: the cards passed over for their price get the money after all.
  for (const item of spells) {
    if (item.done) continue;
    if (spellRoom() <= 0) break;
    place(item, item.role, reasonFor(item), false);
  }

  const unfilled = shortRows(work);
  if (spellRoom() > 0) unfilled.push({ role: 'other', missing: spellRoom() });
  return { adds, unfilled };
};
