// src/services/hangoutRoom.js — the room, and the one way it changes (0.96.0).
//
// THE PROBLEM THIS SOLVES. A night at the table is changed by many hands at
// once: the player clicking, a guest's turn landing two seconds later, the
// scripted partner, the auto-filler, a saved room loading over the top. Let
// each of them write to the room where it stands and no two agree about what
// the room IS — the bench shows a card the save never got, "undo" restores a
// deck whose exceptions belong to another, a refused card leaves half an add
// behind. So the room is one plain object and there is ONE way to change it:
// an action, built by `act`, through `roomReducer`. Everything else in Brew
// Night reads the room and dispatches.
//
// Six choices shape the file:
//
//   * THE REDUCER ASKS THE GATE ITSELF. A card enters a deck here and nowhere
//     else, so this is where `admitCard` is called — for an add, an offer
//     taken, a crown, a Background, one more copy, the basics. There is no
//     second door: a card on the Maybe board comes back by `deckAdd`, like
//     any card. A caller cannot forget to ask, and cannot ask about one room
//     and add to another. The engine index is not a reducer's to read, so the
//     caller stamps what it says on the action: `support` for the card in
//     hand, `supports` (by card id) for the cards already in the deck. A card
//     nobody stamped is "not measured" — pending, as the gate has it, and
//     never a refusal the room made up.
//   * A REFUSAL CHANGES NOTHING. When the gate says no, the room keeps the
//     sentence (`refusal`) and is otherwise the room it was: no half an add,
//     no snapshot, no new timestamp. (It does keep any card the action
//     brought with it — the sentence may be about that card.) The sentence
//     is cleared by the next thing the room does to the deck or to the brief.
//   * NOTHING LEAVES BEHIND THE PLAYER'S BACK. Crown a commander or change a
//     rule and some cards stop fitting. Each goes to the Maybe board with the
//     reason; so does the commander that stepped down, and a Background left
//     with nobody to stand beside. Only the player's own hand takes a card
//     out — a remove, a cut they agreed to — and "undo" brings that back too.
//   * EVERY ID HAS ITS CARD. A pack's slots, the pool, a spread, an offer, the
//     chips under a line of talk: each is kept only when the room holds the
//     card, and `cards` on ANY action are learned before it is applied, so a
//     caller hands both over at once. The screen can draw whatever the room
//     points at without asking first. The one exception is a deck entry read
//     back from a damaged save: it stays, because the deck's legality light
//     is where a card with no record is reported.
//   * THE CLOCK IS THE CALLER'S. Ids and the time arrive in the action (`id`,
//     `now`), so the same actions make the same room wherever they are run —
//     in a test, in a replay, after a reload. `updatedAt` moves to an
//     action's `now` whenever the action changed something a save keeps, and
//     never backwards; an action that brought no `now` leaves it alone.
//   * WHAT IS SAVED IS WHAT WILL STILL BE TRUE. `serializeRoom` writes the
//     room field by field, so nothing a caller hung on it rides along — no AI
//     settings, no key. It leaves out what is only happening now: the spread
//     on the table, a probe still in the air, and which guests' models were
//     failing tonight (that is about a connection, not about the room; saved,
//     it would keep a guest on the script long after the model came back).
//     `normalizeRoom` reads a save back the same way, repairs what it can and
//     returns null for what it cannot — it never throws.
//
// UNDO is a snapshot of the deck, the Maybe board and the recorded
// exceptions, taken before every action that changes any of them, twenty
// deep. A run of actions that is one thing to the player — the filler seating
// sixty cards, a pasted list — is one step: every action after the first
// that landed is sent `joined`, and takes no snapshot of its own. The brief's rules are not in it: undoing a sweep puts the cards back
// in a deck whose rule still stands, and the rule's chip says so.
//
// RULE 0 (0.97.0) is one switch on the brief, `brief.rule0`, set by the
// `ruleZero` action and by nothing else — no guest's offer and no dealt
// brief can reach it. On, it moves nothing. Off, the deck is held to the
// format again: a commander only Rule 0 allowed steps down and the
// ninety-nine is swept, each card to the Maybe board with its reason. Which
// cards are in under Rule 0 is never stored — `ruleZeroCards` reads it off
// the deck — so there is nothing for a save, a sweep or an undo to get out
// of step with. One thing follows for Undo: the step that switched Rule 0
// OFF and moved cards says so in its snapshot (`rule0`), and taking that
// step back brings the switch back with the deck it belonged to. Nothing
// else does — the switch is never guessed from what a deck holds: a card
// that was banned after it was added would otherwise turn Rule 0 on by
// itself the next time anything was undone.
//
// AN OFFER THE DECK OVERTAKES IS ANSWERED. A guest holds up a card and the
// player adds that card from the pack instead, or crowns it, or the card a
// guest wanted cut is removed by hand. The offer is marked taken there and
// then; left open it would be a button the gate could only refuse.
//
// PURE. A room and an action in, a room out. No clock, no randomness, no
// fetch, no storage. Nothing handed in is written to: a room that did not
// change comes back as the same object, and one that did shares every part
// that stayed the same.

import { BASIC_FOR, COLOR_ORDER, OFFER_KINDS, PACK_KINDS, ROLES, SOURCES } from './hangoutTypes';
import { frontNameOf, isBasicLand } from './cardCatalogue';
import { roleOf } from './cardQuery';
import { seedFrom } from './packCollation';
import { commandPair, pairRefusal } from '../engine/commanderPermission';
import {
  admitCard, deckMisfits, normalizeConstraint, normalizeConstraints, outsideFormat, outsideNotes, ruleZeroOn
} from './hangoutConstraints';
import { backgroundOf, commanderOf, deckCount } from './deckRules';

// ─── The numbers ────────────────────────────────────────────────────────────

/**
 * How much a room holds of each thing before the oldest goes, and the steps
 * its dials move by. `aiCap` and `aiCapStep` are the table's allowance of
 * model calls and what "more" adds to it.
 */
export const ROOM_LIMITS = Object.freeze({
  guests: 3,
  undo: 20,
  transcript: 400,
  savedTranscript: 120,
  offers: 80,
  wishes: 12,
  steer: 300,
  chips: 8,
  name: 60,
  title: 80,
  line: 1000,
  wish: 200,
  reason: 400,
  aiCap: 60,
  aiCapStep: 30,
  demoteAfter: 2,
  rankStep: 2000,
  rankCap: 20000
});

const VIEWS = Object.freeze(['packs', 'build']);
const PROBE_STATES = Object.freeze(['idle', 'checking', 'ok', 'tight', 'unknown']);
const OFFER_STATUSES = Object.freeze(['open', 'taken', 'passed', 'refused']);
const TALK_KINDS = Object.freeze(['say', 'aside', 'greeting', 'notice']);
const SPREAD_SOURCES = Object.freeze(['pack', 'scryfall', 'edhrec', 'pool']);
const VOTES = Object.freeze(['yes', 'no']);
const BASIC_KEYS = Object.freeze([...COLOR_ORDER, 'C']);

// The time of a room nobody dated. A reducer has no clock to ask.
const EPOCH = '1970-01-01T00:00:00.000Z';

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);

// An id is any string with something in it — except the one key that would
// set an object's prototype instead of filing a card under it.
const idOf = (value) => (typeof value === 'string' && value !== '' && value !== '__proto__' ? value : '');

// Text on one line and no longer than it has room for.
const textOf = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

const countOf = (value, fallback = 0) => (Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback);

// A moment as the room writes it down. A number is milliseconds, a string is
// read as a date; anything else, or a date that is not one, is no moment.
const stampOf = (now) => {
  if (typeof now !== 'number' && typeof now !== 'string' && !(now instanceof Date)) return null;
  const date = new Date(now);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};

const uniqueIds = (value) => [...new Set(listOf(value).map(idOf).filter(Boolean))];

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || 'That card';

// Singleton is counted on the oracle id, as the gate counts it.
const keyOf = (card) => card?.oracleId || card?.id || '';

// ─── Cards ──────────────────────────────────────────────────────────────────

const isCard = (card) => isObject(card) && idOf(card.id) !== '' && typeof card.name === 'string' && card.name !== '';

const cardAt = (room, id) => (typeof id === 'string' && id && Object.hasOwn(room.cards, id) ? room.cards[id] : null);

// A record with its facts, as against one read back from the match cache,
// which never kept a price, a rank or a legality.
const hasFacts = (card) => card.known?.legality === true;

// Cards into the room's own store. A record that carries its facts is never
// displaced by the same printing without them: the price and the rank would
// leave with it, and every rule that reads them would turn to "unverified".
const learn = (room, cards) => {
  let next = null;
  for (const card of listOf(cards)) {
    if (!isCard(card)) continue;
    const held = cardAt(next ? { cards: next } : room, card.id);
    if (held === card || (held && hasFacts(held) && !hasFacts(card))) continue;
    if (!next) next = { ...room.cards };
    next[card.id] = card;
  }
  return next ? { ...room, cards: next } : room;
};

// ─── Reading the records a room is made of ──────────────────────────────────
//
// Each reader takes whatever it is handed — an action's payload or a field of
// a save — and gives back the record as the room keeps it, or null. `room`
// is only ever asked for its cards and its beat.

// A roster that cannot be asked has not said the guest is known.
const knownTo = (isKnown, id) => {
  try { return Boolean(isKnown(id)); } catch { return false; }
};

const guestsOf = (value, isKnown = () => true) => uniqueIds(value).filter(id => knownTo(isKnown, id)).slice(0, ROOM_LIMITS.guests);

const probeOf = (value) => {
  const probe = isObject(value) ? value : {};
  const total = (n) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : null);
  return {
    state: PROBE_STATES.includes(probe.state) ? probe.state : 'idle',
    commanders: total(probe.commanders),
    cards: total(probe.cards)
  };
};

const IDLE_PROBE = Object.freeze({ state: 'idle', commanders: null, cards: null });

const exceptionsOf = (value) => {
  const byCard = new Map();
  for (const item of listOf(value)) {
    const cardId = idOf(item?.cardId);
    const kinds = [...new Set(listOf(item?.kinds).filter(kind => typeof kind === 'string' && kind))];
    if (!cardId || !kinds.length) continue;
    byCard.set(cardId, [...new Set([...(byCard.get(cardId) || []), ...kinds])]);
  }
  return [...byCard].map(([cardId, kinds]) => ({ cardId, kinds }));
};

const packOf = (value, room) => {
  if (!isObject(value)) return null;
  const id = idOf(value.id);
  if (!id || !PACK_KINDS.includes(value.kind)) return null;
  const slots = [];
  for (const slot of listOf(value.slots)) {
    const cardId = idOf(slot?.cardId);
    if (cardAt(room, cardId)) slots.push({ cardId, slot: textOf(slot.slot, 24) || 'other' });
  }
  // A pack with no card in it that the room can show is not a pack.
  if (!slots.length) return null;
  const setCode = typeof value.setCode === 'string' && /^[a-z0-9]{2,8}$/i.test(value.setCode) ? value.setCode.toLowerCase() : null;
  return {
    id,
    kind: value.kind,
    label: textOf(value.label, ROOM_LIMITS.title),
    by: idOf(value.by) || null,
    setCode,
    seed: Number.isFinite(value.seed) ? value.seed >>> 0 : 0,
    slots,
    revealed: Math.min(slots.length, countOf(value.revealed))
  };
};

// What was asked for, kept as plain facts: a spread is never saved, so this
// only has to be safe to read.
const askOf = (value) => {
  if (!isObject(value)) return null;
  const ask = {};
  for (const [key, fact] of Object.entries(value)) {
    if (key !== '__proto__' && ['string', 'number', 'boolean'].includes(typeof fact)) ask[key] = fact;
  }
  return ask;
};

const spreadOf = (value, room) => {
  if (!isObject(value)) return null;
  const id = idOf(value.id);
  if (!id) return null;
  const cards = [];
  const refs = new Set();
  for (const item of listOf(value.cards)) {
    const ref = typeof item?.ref === 'string' ? item.ref : '';
    const cardId = idOf(item?.cardId);
    if (!/^c\d{1,3}$/.test(ref) || refs.has(ref) || !cardAt(room, cardId)) continue;
    refs.add(ref);
    cards.push({ ref, cardId, fresh: item.fresh === true });
  }
  return {
    id,
    beat: countOf(value.beat, room.beat),
    ask: askOf(value.ask),
    cards,
    source: SPREAD_SOURCES.includes(value.source) ? value.source : 'scryfall'
  };
};

const votesOf = (value) => {
  const votes = {};
  if (!isObject(value)) return votes;
  for (const [guestId, vote] of Object.entries(value)) {
    if (idOf(guestId) && VOTES.includes(vote)) votes[guestId] = vote;
  }
  return votes;
};

const CARD_OFFERS = Object.freeze(['add', 'cut', 'crown']);

const offerOf = (value, room) => {
  if (!isObject(value)) return null;
  const id = idOf(value.id);
  const by = idOf(value.by);
  const kind = value.kind;
  if (!id || !by || !OFFER_KINDS.includes(kind)) return null;
  const cardId = CARD_OFFERS.includes(kind) ? idOf(value.cardId) : null;
  if (cardId !== null && !cardAt(room, cardId)) return null;
  // A rule a guest proposes is that guest's, whoever the payload says set it.
  const rule = kind === 'rule' && isObject(value.rule) ? normalizeConstraint({ ...value.rule, by }) : null;
  const name = kind === 'name' ? textOf(value.name, ROOM_LIMITS.name) : null;
  if ((kind === 'rule' && !rule) || (kind === 'name' && !name)) return null;
  const status = OFFER_STATUSES.includes(value.status) ? value.status : 'open';
  return {
    id,
    beat: countOf(value.beat, room.beat),
    by,
    kind,
    cardId,
    rule,
    name,
    why: textOf(value.why, ROOM_LIMITS.reason),
    role: ROLES.includes(value.role) ? value.role : null,
    votes: votesOf(value.votes),
    status,
    refusal: status === 'refused' && isObject(value.refusal)
      ? { code: textOf(value.refusal.code, 40) || 'refused', reason: textOf(value.refusal.reason, ROOM_LIMITS.reason) }
      : null
  };
};

// Past the limit the oldest SETTLED offers go first: an offer still open is a
// question the table has not answered.
const cappedOffers = (offers) => {
  let over = offers.length - ROOM_LIMITS.offers;
  if (over <= 0) return offers;
  const kept = offers.filter(offer => {
    if (over > 0 && offer.status !== 'open') {
      over -= 1;
      return false;
    }
    return true;
  });
  return kept.slice(-ROOM_LIMITS.offers);
};

const lineOf = (value, room) => {
  if (!isObject(value)) return null;
  const id = idOf(value.id);
  const from = idOf(value.from);
  const text = textOf(value.text, ROOM_LIMITS.line);
  if (!id || !from || !text) return null;
  return {
    id,
    beat: countOf(value.beat, room.beat),
    from,
    to: idOf(value.to) || null,
    kind: TALK_KINDS.includes(value.kind) ? value.kind : from === 'notice' ? 'notice' : 'say',
    text,
    cardIds: uniqueIds(value.cardIds).filter(cardId => cardAt(room, cardId)).slice(0, ROOM_LIMITS.chips)
  };
};

const wishOf = (value) => {
  if (!isObject(value)) return null;
  const id = idOf(value.id);
  const text = textOf(value.text, ROOM_LIMITS.wish);
  return id && text ? { id, text, from: idOf(value.from) || 'player' } : null;
};

const deckOf = (value) => {
  const deck = isObject(value) ? value : {};
  const commanderId = idOf(deck.commanderId) || null;
  const backgroundId = idOf(deck.backgroundId) || null;
  const entries = [];
  const seated = new Map();
  for (const item of listOf(deck.entries)) {
    const cardId = idOf(item?.cardId);
    // An entry is at least a card: a quantity nobody can read is one, as the gate reads it.
    const qty = Number.isFinite(item?.qty) ? Math.min(999, Math.floor(item.qty)) : 1;
    // The commander and the Background are never among the ninety-nine.
    if (!cardId || qty < 1 || cardId === commanderId || cardId === backgroundId) continue;
    const held = seated.get(cardId);
    if (held) {
      held.qty += qty;
      continue;
    }
    const entry = {
      cardId,
      qty,
      role: ROLES.includes(item.role) ? item.role : 'other',
      by: idOf(item.by) || 'player',
      why: textOf(item.why, ROOM_LIMITS.reason),
      beat: countOf(item.beat)
    };
    seated.set(cardId, entry);
    entries.push(entry);
  }
  return {
    name: textOf(deck.name, ROOM_LIMITS.name),
    commanderId,
    backgroundId: backgroundId === commanderId ? null : backgroundId,
    entries
  };
};

const deckIds = (deck) => new Set([deck.commanderId, deck.backgroundId, ...deck.entries.map(entry => entry.cardId)].filter(Boolean));

// The Maybe board: cards the room can show, each once, and none that is also
// in the deck — a card is in one place.
const maybeOf = (value, room, deck) => {
  const seated = deckIds(deck);
  const board = new Map();
  for (const item of listOf(value)) {
    const cardId = idOf(item?.cardId);
    if (cardAt(room, cardId) && !seated.has(cardId)) board.set(cardId, textOf(item.reason, ROOM_LIMITS.reason));
  }
  return [...board].map(([cardId, reason]) => ({ cardId, reason }));
};

const steerOf = (value) => {
  const steer = isObject(value) ? value : {};
  const likes = uniqueIds(steer.likes).slice(-ROOM_LIMITS.steer);
  return {
    likes,
    // Taken once and passed once is the later of the two; a save that says
    // both is read as a card the player took.
    dislikes: uniqueIds(steer.dislikes).filter(key => !likes.includes(key)).slice(-ROOM_LIMITS.steer),
    rankFloor: Math.min(ROOM_LIMITS.rankCap, countOf(steer.rankFloor))
  };
};

const aiOf = (value) => {
  const ai = isObject(value) ? value : {};
  const fails = {};
  if (isObject(ai.fails)) {
    for (const [guestId, n] of Object.entries(ai.fails)) if (idOf(guestId) && countOf(n) > 0) fails[guestId] = countOf(n);
  }
  return {
    calls: countOf(ai.calls),
    cap: countOf(ai.cap, ROOM_LIMITS.aiCap),
    scripted: ai.scripted === true,
    fails,
    demoted: uniqueIds(ai.demoted)
  };
};

const refusalOf = (value, room) => {
  if (!isObject(value)) return null;
  const reason = textOf(value.reason, ROOM_LIMITS.reason);
  if (!reason) return null;
  const cardId = idOf(value.cardId);
  return {
    code: textOf(value.code, 40) || 'refused',
    reason,
    cardId: cardAt(room, cardId) ? cardId : null,
    overridable: value.overridable === true,
    breaks: listOf(value.breaks)
      .filter(one => typeof one?.kind === 'string' && one.kind)
      .map(one => ({ kind: one.kind, text: textOf(one.text, ROOM_LIMITS.reason) })),
    beat: countOf(value.beat, room.beat),
    ...(value.waivable === true ? { waivable: true } : {})
  };
};

const savedOf = (value) => {
  const deckId = idOf(value?.deckId);
  const at = stampOf(value?.at);
  return deckId && at ? { deckId, at } : null;
};

// ─── A new room ─────────────────────────────────────────────────────────────

/**
 * A room nobody has done anything in yet: the guests sat down (one to three
 * persona ids), no brief, no cards, the Packs view showing. `id`, `seed` and
 * `now` are the caller's — a room with no seed takes one from its id, so it
 * still opens the same packs wherever it is reloaded. `rule0: true` opens the
 * room with Rule 0 already on, for a player who walks in with a list that
 * needs it.
 */
export const createRoom = ({ id, seed, guests, now, rule0 } = {}) => {
  const roomId = idOf(id);
  const at = stampOf(now) || EPOCH;
  return {
    v: 1,
    id: roomId,
    seed: Number.isFinite(seed) ? seed >>> 0 : seedFrom(roomId),
    createdAt: at,
    updatedAt: at,
    beat: 0,
    view: 'packs',
    guests: guestsOf(guests),
    brief: { title: '', constraints: [], exceptions: [], probe: { ...IDLE_PROBE }, rule0: rule0 === true },
    cards: {},
    packs: [],
    pool: [],
    spread: null,
    deck: { name: '', commanderId: null, backgroundId: null, entries: [] },
    maybe: [],
    offers: [],
    transcript: [],
    wishes: [],
    steer: { likes: [], dislikes: [], rankFloor: 0 },
    ai: { calls: 0, cap: ROOM_LIMITS.aiCap, scripted: false, fails: {}, demoted: [] },
    refusal: null,
    undo: [],
    saved: null
  };
};

// ─── Actions ────────────────────────────────────────────────────────────────
//
// Every action, by the name of its creator, with what its payload carries. A
// `?` marks what may be left out. Besides what is listed, any action may
// bring `now` and `cards`, and one that changes the deck or the Maybe board
// may bring `joined: true` — it is then part of the undo step before it.
//
//   roomHydrate     { room }             a saved room, read and put in this one's place
//   guestsSet       { guests }           one to three persona ids
//   viewSet         { view }             'packs' | 'build'
//   briefSet        { title?, constraints?, by?, supports? }
//   briefProbe      { probe }            { state, commanders, cards }
//   ruleSet         { constraint, supports? }
//   ruleRemove      { kind }
//   ruleZero        { on, supports? }    Rule 0 on or off — the player's switch, and nobody else's
//   cardsLearn      { cards }
//   packOpen        { pack, cards }      the pack, its cards, and every card id into the pool — at once
//   packReveal      { packId, count? }   how many are face up NOW; with no count, all of them
//   spreadDeal      { spread, cards }
//   spreadClear     { }
//   deckCrown       { cardId, by?, source?, override?, support?, supports? }
//   deckBackground  { cardId, source?, override?, support?, supports? }   a null cardId sends the Background away
//   deckAdd         { cardId, role?, by?, why?, source?, override?, support? }
//   deckRemove      { cardId }           out of the deck — or, for a card only on the Maybe board, off the board
//   deckQty         { cardId, qty, source?, override?, support? }
//   deckRole        { cardId, role }
//   deckBasics      { basics, cards }    basics: { W, U, B, R, G, C }, how many of each
//   deckRename      { name }
//   deckMaybe       { cardId, reason? }  to the Maybe board, out of the deck if that is where it was
//   deckUnmaybe     { cardId }           off the Maybe board, and nowhere else
//   deckUndo        { }
//   deckSaved       { deckId, now }
//   offersPost      { offers, cards? }
//   offerTake       { offerId, override?, support?, supports? }
//   offerPass       { offerId }
//   offerVote       { offerId, guestId, vote }   'yes' | 'no'
//   talkAdd         { line }
//   wishAdd         { id, text, from? }
//   wishRemove      { id }
//   steerLike       { oracleId }
//   steerDislike    { oracleId }
//   steerWeirder    { }
//   beatNext        { }
//   aiSpend         { n? }               one call when no number is given
//   aiScripted      { on }
//   aiFail          { guestId }
//   aiOk            { guestId }
//   aiMore          { n? }               `ROOM_LIMITS.aiCapStep` when no number is given
//   refusalClear    { }

const ACTION_NAMES = Object.freeze([
  'roomHydrate', 'guestsSet', 'viewSet',
  'briefSet', 'briefProbe', 'ruleSet', 'ruleRemove', 'ruleZero',
  'cardsLearn', 'packOpen', 'packReveal', 'spreadDeal', 'spreadClear',
  'deckCrown', 'deckBackground', 'deckAdd', 'deckRemove', 'deckQty', 'deckRole', 'deckBasics', 'deckRename',
  'deckMaybe', 'deckUnmaybe', 'deckUndo', 'deckSaved',
  'offersPost', 'offerTake', 'offerPass', 'offerVote',
  'talkAdd', 'wishAdd', 'wishRemove',
  'steerLike', 'steerDislike', 'steerWeirder',
  'beatNext', 'aiSpend', 'aiScripted', 'aiFail', 'aiOk', 'aiMore',
  'refusalClear'
]);

// 'deckAdd' is 'deck/add': the area a thing happened in, then what happened.
const typeOf = (name) => name.replace(/^([a-z]+)([A-Z])(.*)$/, (_all, area, first, rest) => `${area}/${first.toLowerCase()}${rest}`);

/** Every action the room knows, by the name of its creator: `ACTION_TYPES.deckAdd === 'deck/add'`. */
export const ACTION_TYPES = Object.freeze(Object.fromEntries(ACTION_NAMES.map(name => [name, typeOf(name)])));

/**
 * The action creators — the only way a caller builds an action.
 * `act.deckAdd({ cardId, now })` is `{ type: 'deck/add', cardId, now }`: the
 * payload as given, and a type the payload cannot change.
 *
 * Any action may carry `now` (the time, for `updatedAt`) and `cards`
 * (CatCards the room should hold before the action is applied). The ones
 * that ask the gate may carry `support` — the engine level of the card in
 * hand — and `supports`, levels by card id for the cards already in the deck.
 */
export const act = Object.freeze(Object.fromEntries(ACTION_NAMES.map(name => [
  name,
  (payload) => ({ ...(isObject(payload) ? payload : {}), type: ACTION_TYPES[name] })
])));

// ─── Asking the gate ────────────────────────────────────────────────────────

// Who an action says it is from. Only the word 'player' — or no word at all,
// which is the player clicking — has the player's leave to break a rule;
// anything else the room does not recognise is held to every one.
const sourceOf = (action) => (action.source === undefined ? 'player' : SOURCES.includes(action.source) ? action.source : 'guest');

// The engine index as the caller stamped it. `supports` answers by card id;
// `support` answers for the card the action is about, and for no other — the
// cards already in the deck were not what the caller looked up.
const supportFor = (action, { inHand = true } = {}) => (card) => {
  if (isObject(action.supports) && Object.hasOwn(action.supports, card.id)) return action.supports[card.id];
  return inHand ? action.support : undefined;
};

// The room with the gate's no written on it, and nothing else touched.
const refuse = (room, { code, reason, overridable = false, breaks = [], waivable = false }, cardId = null) => ({
  ...room,
  refusal: {
    code,
    reason,
    cardId: cardAt(room, cardId) ? cardId : null,
    overridable: overridable === true,
    breaks: listOf(breaks).map(one => ({ kind: one.kind, text: one.text })),
    beat: room.beat,
    // Only when Rule 0 would let the card in: the room can then say so.
    ...(waivable === true ? { waivable: true } : {})
  }
});

// ─── Moving cards about ─────────────────────────────────────────────────────

const withDeck = (room, changes) => ({ ...room, deck: { ...room.deck, ...changes } });

const entryOf = (room, cardId) => room.deck.entries.find(entry => entry.cardId === cardId) || null;

// The same card: this printing, or another printing of it.
const isSame = (room, entry, card) => entry.cardId === card.id || keyOf(cardAt(room, entry.cardId)) === keyOf(card);

const offBoard = (maybe, cardIds) => {
  const kept = maybe.filter(item => !cardIds.includes(item.cardId));
  return kept.length === maybe.length ? maybe : kept;
};

// Cards to the Maybe board, each with its reason; out of the ninety-nine if
// that is where they were.
const bench = (room, items) => {
  if (!items.length) return room;
  const reasons = new Map(items.map(item => [item.cardId, textOf(item.reason, ROOM_LIMITS.reason)]));
  const entries = room.deck.entries.filter(entry => !reasons.has(entry.cardId));
  return {
    ...room,
    deck: entries.length === room.deck.entries.length ? room.deck : { ...room.deck, entries },
    maybe: [...offBoard(room.maybe, [...reasons.keys()]), ...[...reasons].map(([cardId, reason]) => ({ cardId, reason }))]
  };
};

// The rules the player knowingly broke for a card, added to what the room
// already holds against it.
const except = (room, cardId, kinds) => {
  if (!kinds.length) return room;
  const held = room.brief.exceptions.find(exception => exception.cardId === cardId);
  const merged = { cardId, kinds: [...new Set([...(held?.kinds || []), ...kinds])] };
  const exceptions = held
    ? room.brief.exceptions.map(exception => (exception === held ? merged : exception))
    : [...room.brief.exceptions, merged];
  return { ...room, brief: { ...room.brief, exceptions } };
};

// An exception is about a card in the deck and a rule in the brief. When
// either has gone there is nothing left for it to excuse.
const tidied = (room) => {
  if (!room.brief.exceptions.length) return room;
  const seated = deckIds(room.deck);
  const ruled = new Set(room.brief.constraints.map(rule => rule.kind));
  let changed = false;
  const exceptions = [];
  for (const exception of room.brief.exceptions) {
    const kinds = exception.kinds.filter(kind => ruled.has(kind));
    if (!seated.has(exception.cardId) || !kinds.length) {
      changed = true;
    } else if (kinds.length !== exception.kinds.length) {
      changed = true;
      exceptions.push({ cardId: exception.cardId, kinds });
    } else {
      exceptions.push(exception);
    }
  }
  return changed ? { ...room, brief: { ...room.brief, exceptions } } : room;
};

// Everything in the ninety-nine the room would no longer let in, to the Maybe
// board with the gate's own reason. The gate excuses the recorded exceptions
// and moves nothing for a rule it could not check.
const sweep = (room, action) => bench(room, deckMisfits(room, { supportOf: supportFor(action, { inHand: false }) })
  .map(({ cardId, reason }) => ({ cardId, reason })));

// One copy of a card into the ninety-nine, if the gate lets it: `{ ok, room }`,
// where a refused room carries the refusal and nothing else.
const seat = (room, cardId, action, { source = 'player', override = false, by = 'player', why = '', role } = {}) => {
  const card = cardAt(room, cardId);
  const admit = admitCard(card, room, { source, override, supportOf: supportFor(action) });
  if (!admit.ok) return { ok: false, room: refuse(room, admit, cardId) };
  const held = entryOf(room, card.id);
  const entries = held
    ? room.deck.entries.map(entry => (entry === held ? { ...entry, qty: entry.qty + 1 } : entry))
    : [...room.deck.entries, { cardId: card.id, qty: 1, role: ROLES.includes(role) ? role : roleOf(card), by, why, beat: room.beat }];
  const next = { ...room, deck: { ...room.deck, entries }, maybe: offBoard(room.maybe, [card.id]) };
  return { ok: true, room: except(next, card.id, admit.exception) };
};

// A Background with nobody to stand beside goes to the Maybe board.
const strand = (room, reason) => {
  const background = backgroundOf(room);
  if (!background) return room.deck.backgroundId ? withDeck(room, { backgroundId: null }) : room;
  return bench(withDeck(room, { backgroundId: null }), [{ cardId: background.id, reason }]);
};

// A card to the command zone, if the gate lets it. The one it replaces steps
// down to the Maybe board, a Background the new commander does not choose
// goes with it, and then the ninety-nine is held to the new colours.
// The ninety-nine with one copy of a card taken out of it — the copy that is
// moving to the command zone. A card a deck may run any number of is still
// in the ninety-nine afterwards, one fewer: the others did not go anywhere.
const lessOne = (room, card) => {
  let moved = false;
  return room.deck.entries.flatMap(entry => {
    if (moved || !isSame(room, entry, card)) return [entry];
    moved = true;
    return entry.qty > 1 ? [{ ...entry, qty: entry.qty - 1 }] : [];
  });
};

const crown = (room, cardId, action, { source = 'player', override = false } = {}) => {
  const card = cardAt(room, cardId);
  const admit = admitCard(card, room, { source, override, as: 'commander', supportOf: supportFor(action) });
  if (!admit.ok) return { ok: false, room: refuse(room, admit, cardId) };
  const before = commanderOf(room);
  // EDHREC cluster 550 — a card crowned from the second seat leaves it: the
  // two swap, the old commander standing beside the new one when they pair
  // (a partner's partner), and benched as before when they do not (a
  // Background crowned under Rule 0).
  const fromBeside = room.deck.backgroundId === card.id;
  let next = {
    ...room,
    // Crowned out of the ninety-nine, the card moves: that copy is not in the deck twice.
    deck: { ...room.deck, commanderId: card.id, entries: lessOne(room, card), ...(fromBeside ? { backgroundId: null } : {}) },
    maybe: offBoard(room.maybe, [card.id])
  };
  if (fromBeside && before && commandPair(card, before)) next = withDeck(next, { backgroundId: before.id });
  else if (before) next = bench(next, [{ cardId: before.id, reason: `Led the deck before ${calledOf(card)}.` }]);
  const background = backgroundOf(next);
  // EDHREC cluster 550 — the second seat holds a Background or a partner;
  // either is stranded by a commander it does not pair with.
  if (background && !commandPair(card, background)) next = strand(next, pairRefusal(card, background, calledOf));
  return { ok: true, room: sweep(except(next, card.id, admit.exception), action) };
};

// ─── What each action does ──────────────────────────────────────────────────
//
// A handler is handed the room (with the action's `cards` already learned)
// and the action, and gives back the room — the SAME object when the action
// had nothing to do. The bookkeeping every change shares (the undo snapshot,
// the stale refusal, the timestamp) is done once, in `roomReducer`.

const setGuests = (room, action) => {
  const guests = guestsOf(action.guests);
  // A table has at least one guest at it.
  if (!guests.length || sameJson(guests, room.guests)) return room;
  // A count kept about a guest who has left is about nobody.
  const fails = Object.fromEntries(Object.entries(room.ai.fails).filter(([guestId]) => guests.includes(guestId)));
  return { ...room, guests, ai: { ...room.ai, fails, demoted: room.ai.demoted.filter(guestId => guests.includes(guestId)) } };
};

const setView = (room, action) => (VIEWS.includes(action.view) && action.view !== room.view ? { ...room, view: action.view } : room);

// A brief with new rules: the probe that said the old one could be built says
// nothing about this one, and the deck is held to it at once.
const withRules = (room, constraints, action, title = room.brief.title) => {
  const moved = !sameJson(constraints, room.brief.constraints);
  if (!moved && title === room.brief.title) return room;
  const brief = { ...room.brief, title, ...(moved ? { constraints, probe: { ...IDLE_PROBE } } : {}) };
  return moved ? sweep({ ...room, brief }, action) : { ...room, brief };
};

const setBrief = (room, action) => {
  const by = idOf(action.by) || 'player';
  const constraints = Array.isArray(action.constraints)
    ? normalizeConstraints(action.constraints.map(rule => (isObject(rule) ? { ...rule, by: idOf(rule.by) || by } : rule)))
    : room.brief.constraints;
  const title = typeof action.title === 'string' ? textOf(action.title, ROOM_LIMITS.title) : room.brief.title;
  return withRules(room, constraints, action, title);
};

const setProbe = (room, action) => {
  const probe = probeOf(action.probe);
  return sameJson(probe, room.brief.probe) ? room : { ...room, brief: { ...room.brief, probe } };
};

const setRule = (room, action) => {
  const rule = normalizeConstraint(action.constraint);
  return rule ? withRules(room, normalizeConstraints([...room.brief.constraints, rule]), action) : room;
};

const kindSlug = (kind) => (typeof kind === 'string' ? kind.toLowerCase().replace(/[^a-z]/g, '') : '');

const removeRule = (room, action) => {
  const slug = kindSlug(action.kind);
  return slug ? withRules(room, room.brief.constraints.filter(rule => kindSlug(rule.kind) !== slug), action) : room;
};

const openPack = (room, action) => {
  const pack = packOf(action.pack, room);
  if (!pack || room.packs.some(one => one.id === pack.id)) return room;
  // Every card is in the pool from the moment the pack opens: turning them
  // over is for the fun of it.
  const opened = new Set(room.pool);
  const pool = [...room.pool];
  for (const { cardId } of pack.slots) {
    if (opened.has(cardId)) continue;
    opened.add(cardId);
    pool.push(cardId);
  }
  return { ...room, packs: [...room.packs, pack], pool };
};

const revealPack = (room, action) => {
  const pack = room.packs.find(one => one.id === action.packId);
  if (!pack) return room;
  // `count` is how many are face up NOW, not how many more: said twice, it
  // turns nothing over twice. With no count the whole pack is turned.
  const wanted = action.count === undefined ? pack.slots.length : countOf(action.count);
  const revealed = Math.max(pack.revealed, Math.min(pack.slots.length, wanted));
  if (revealed === pack.revealed) return room;
  return { ...room, packs: room.packs.map(one => (one === pack ? { ...pack, revealed } : one)) };
};

const dealSpread = (room, action) => {
  const spread = spreadOf(action.spread, room);
  return spread ? { ...room, spread } : room;
};

const clearSpread = (room) => (room.spread ? { ...room, spread: null } : room);

const crownDeck = (room, action) => crown(room, action.cardId, action, { source: sourceOf(action), override: action.override === true }).room;

// EDHREC cluster 550 — `backgroundId` and the deckBackground action keep
// their names (saved nights hold them), but the second seat now holds either
// kind of second commander: a Background or a partner (admitCard decides).
const setBackground = (room, action) => {
  if (action.cardId === null || action.cardId === undefined || action.cardId === '') {
    // Sent away by the player: gone, not benched. Its colours go with it.
    return room.deck.backgroundId ? sweep(withDeck(room, { backgroundId: null }), action) : room;
  }
  const card = cardAt(room, action.cardId);
  const admit = admitCard(card, room, {
    source: sourceOf(action), override: action.override === true, as: 'background', supportOf: supportFor(action)
  });
  if (!admit.ok) return refuse(room, admit, action.cardId);
  const before = backgroundOf(room);
  let next = {
    ...room,
    deck: { ...room.deck, backgroundId: card.id, entries: lessOne(room, card) },
    maybe: offBoard(room.maybe, [card.id])
  };
  if (before) next = bench(next, [{ cardId: before.id, reason: `Stood beside ${calledOf(commanderOf(room))} before ${calledOf(card)}.` }]);
  return sweep(except(next, card.id, admit.exception), action);
};

const addCard = (room, action) => {
  const source = sourceOf(action);
  return seat(room, action.cardId, action, {
    source,
    override: action.override === true,
    by: idOf(action.by) || source,
    why: textOf(action.why, ROOM_LIMITS.reason),
    role: action.role
  }).room;
};

// The commander out of the command zone. A Background cannot stay without one.
const uncrown = (room) => strand(withDeck(room, { commanderId: null }), 'There is no commander to stand beside.');

// Rule 0, on or off. On moves nothing: it only widens what the gate lets in.
// Off holds the deck to the format again, and nothing leaves behind the
// player's back — a commander only Rule 0 allowed steps down to the Maybe
// board, so does a Background the list keeps out, and the ninety-nine is
// swept, each card with the reason it could not stay.
const setRuleZero = (room, action) => {
  const on = action.on === true;
  if (on === ruleZeroOn(room)) return room;
  let next = { ...room, brief: { ...room.brief, rule0: on } };
  if (on) return next;
  const commander = commanderOf(next);
  const [note] = commander ? outsideNotes(commander, 'commander') : [];
  if (note) next = bench(uncrown(next), [{ cardId: commander.id, reason: note.reason }]);
  const background = backgroundOf(next);
  const kept = background ? outsideFormat(background) : null;
  if (kept) next = bench(withDeck(next, { backgroundId: null }), [{ cardId: background.id, reason: kept.reason }]);
  return sweep(next, action);
};

const removeCard = (room, action) => {
  const cardId = idOf(action.cardId);
  if (!cardId) return room;
  if (cardId === room.deck.commanderId) return uncrown(room);
  if (cardId === room.deck.backgroundId) return sweep(withDeck(room, { backgroundId: null }), action);
  if (entryOf(room, cardId)) return withDeck(room, { entries: room.deck.entries.filter(entry => entry.cardId !== cardId) });
  // Not in the deck: then it is the Maybe board the player is clearing.
  return unbenchCard(room, action);
};

const setQty = (room, action) => {
  const entry = entryOf(room, action.cardId);
  if (!entry || !Number.isFinite(action.qty)) return room;
  const want = Math.max(0, Math.floor(action.qty));
  if (want === entry.qty) return room;
  const entriesWith = (qty) => room.deck.entries.flatMap(one => (one !== entry ? [one] : qty ? [{ ...one, qty }] : []));
  if (want < entry.qty) return withDeck(room, { entries: entriesWith(want) });
  // Every copy more is a card entering the deck, and goes through the gate
  // like one. All of them or none: a refusal changes nothing.
  const options = { source: sourceOf(action), override: action.override === true };
  let next = room;
  for (let have = entry.qty; have < want; have += 1) {
    const step = seat(next, entry.cardId, action, options);
    if (!step.ok) return refuse(room, step.room.refusal, entry.cardId);
    next = step.room;
  }
  return next;
};

const setRole = (room, action) => {
  const entry = entryOf(room, action.cardId);
  if (!entry || !ROLES.includes(action.role) || entry.role === action.role) return room;
  return withDeck(room, { entries: room.deck.entries.map(one => (one === entry ? { ...one, role: action.role } : one)) });
};

// The basic land the room hands out for a colour: the printing already in
// the deck, so its line grows instead of a second one starting; else one the
// caller brought; else any the room holds.
const basicFor = (room, colour, brought) => {
  const named = (card) => Boolean(card) && isBasicLand(card) && calledOf(card) === BASIC_FOR[colour];
  const seated = room.deck.entries.map(entry => cardAt(room, entry.cardId)).find(named);
  return seated
    || listOf(brought).map(card => cardAt(room, card?.id)).find(named)
    || Object.values(room.cards).find(named)
    || null;
};

const addBasics = (room, action) => {
  let next = room;
  for (const colour of BASIC_KEYS) {
    const owed = countOf(action.basics?.[colour]);
    if (!owed) continue;
    const card = basicFor(next, colour, action.cards);
    if (!card) return refuse(room, { code: 'no-card', reason: `The room has no ${BASIC_FOR[colour]} to hand out.` });
    for (let n = 0; n < owed; n += 1) {
      // Handed out by the room, so held to the rules as the auto-filler is.
      const step = seat(next, card.id, action, { source: 'auto', by: 'auto', role: 'land' });
      if (!step.ok) return refuse(room, step.room.refusal, card.id);
      next = step.room;
    }
  }
  return next;
};

const renameDeck = (room, action) => {
  if (typeof action.name !== 'string') return room;
  const name = textOf(action.name, ROOM_LIMITS.name);
  return name === room.deck.name ? room : withDeck(room, { name });
};

const benchCard = (room, action) => {
  const cardId = idOf(action.cardId);
  if (!cardAt(room, cardId)) return room;
  const reason = textOf(action.reason, ROOM_LIMITS.reason);
  if (cardId === room.deck.commanderId) return bench(uncrown(room), [{ cardId, reason }]);
  if (cardId === room.deck.backgroundId) return sweep(bench(withDeck(room, { backgroundId: null }), [{ cardId, reason }]), action);
  if (entryOf(room, cardId)) return bench(room, [{ cardId, reason }]);
  const held = room.maybe.find(item => item.cardId === cardId);
  if (!held) return { ...room, maybe: [...room.maybe, { cardId, reason }] };
  // Already on the board: only a new reason is news.
  if (!reason || reason === held.reason) return room;
  return { ...room, maybe: room.maybe.map(item => (item === held ? { cardId, reason } : item)) };
};

// Off the Maybe board, and that is all: the player has decided against it.
// The way back INTO the deck is `deckAdd`, which asks the gate.
const unbenchCard = (room, action) => {
  const maybe = offBoard(room.maybe, [idOf(action.cardId)]);
  return maybe === room.maybe ? room : { ...room, maybe };
};

const undoDeck = (room) => {
  const last = room.undo[room.undo.length - 1];
  if (!last) return room;
  return {
    ...room,
    deck: last.deck,
    maybe: last.maybe,
    // The step being taken back is the one that switched Rule 0 off (only
    // that step's snapshot says `rule0`): the switch comes back with the deck.
    brief: { ...room.brief, exceptions: last.exceptions, ...(last.rule0 === true ? { rule0: true } : {}) },
    undo: room.undo.slice(0, -1)
  };
};

const markSaved = (room, action) => {
  const deckId = idOf(action.deckId);
  return deckId ? { ...room, saved: { deckId, at: stampOf(action.now) || room.updatedAt } } : room;
};

const postOffers = (room, action) => {
  const held = new Set(room.offers.map(offer => offer.id));
  const posted = [];
  for (const raw of listOf(action.offers)) {
    const offer = offerOf(raw, room);
    if (!offer || held.has(offer.id)) continue;
    held.add(offer.id);
    posted.push(offer);
  }
  return posted.length ? { ...room, offers: cappedOffers([...room.offers, ...posted]) } : room;
};

// What the player made of a card, by oracle id: the newest opinion is the
// one that stands, so a card is never on both lists.
const steered = (room, key, liked) => {
  if (!key) return room;
  const [to, from] = liked ? ['likes', 'dislikes'] : ['dislikes', 'likes'];
  if (room.steer[to].includes(key)) return room;
  return {
    ...room,
    steer: {
      ...room.steer,
      [to]: [...room.steer[to], key].slice(-ROOM_LIMITS.steer),
      [from]: room.steer[from].filter(one => one !== key)
    }
  };
};

const settled = (room, offer, status) => ({
  ...room,
  offers: room.offers.map(one => (one.id === offer.id ? { ...one, status, refusal: null } : one))
});

// An offer the table refused can still be taken: "add anyway" is the
// player's to say, and the gate is asked again as the player.
const isLive = (offer) => offer.status === 'open' || offer.status === 'refused';

const liveOffer = (room, offerId) => {
  const offer = room.offers.find(one => one.id === offerId);
  return offer && isLive(offer) ? offer : null;
};

const takeOffer = (room, action) => {
  const offer = liveOffer(room, action.offerId);
  if (!offer) return room;
  const override = action.override === true;
  const card = cardAt(room, offer.cardId);
  if (offer.kind === 'add') {
    // The player is the one taking it: theirs is the hand the gate judges,
    // and the guest's is the name the entry carries.
    const step = seat(room, offer.cardId, action, { override, by: offer.by, why: offer.why, role: offer.role });
    return step.ok ? steered(settled(step.room, offer, 'taken'), keyOf(card), true) : step.room;
  }
  if (offer.kind === 'crown') {
    const step = crown(room, offer.cardId, action, { override });
    return step.ok ? steered(settled(step.room, offer, 'taken'), keyOf(card), true) : step.room;
  }
  if (offer.kind === 'cut') {
    const entries = card ? room.deck.entries.filter(entry => !isSame(room, entry, card)) : room.deck.entries;
    const next = entries.length === room.deck.entries.length ? room : withDeck(room, { entries });
    // Agreed to be out: not a card to deal the player again tonight.
    return steered(settled(next, offer, 'taken'), keyOf(card), false);
  }
  if (offer.kind === 'rule') {
    return settled(withRules(room, normalizeConstraints([...room.brief.constraints, offer.rule]), action), offer, 'taken');
  }
  return settled(offer.name === room.deck.name ? room : withDeck(room, { name: offer.name }), offer, 'taken');
};

const passOffer = (room, action) => {
  const offer = liveOffer(room, action.offerId);
  if (!offer) return room;
  const next = settled(room, offer, 'passed');
  // Clearing away an offer the table had already refused is not an opinion
  // of the card, and a rule or a name is not a card at all.
  if (offer.status === 'refused' || !CARD_OFFERS.includes(offer.kind)) return next;
  // To pass on a cut is to keep the card.
  return steered(next, keyOf(cardAt(room, offer.cardId)), offer.kind === 'cut');
};

const voteOffer = (room, action) => {
  const offer = room.offers.find(one => one.id === action.offerId);
  const guestId = idOf(action.guestId);
  // The votes are what the OTHER guests at the table make of it.
  if (!offer || !VOTES.includes(action.vote) || guestId === offer.by || !room.guests.includes(guestId)) return room;
  if (offer.votes[guestId] === action.vote) return room;
  return { ...room, offers: room.offers.map(one => (one === offer ? { ...offer, votes: { ...offer.votes, [guestId]: action.vote } } : one)) };
};

// The cards a deck holds, by oracle id, wherever in it they sit.
const keysIn = (room) => new Set([...deckIds(room.deck)].map(cardId => keyOf(cardAt(room, cardId)) || cardId));

// An offer the deck has overtaken is answered. A card the player put in by
// their own hand is no longer on offer; a card crowned straight from a pack
// needs no second crowning; a card already out cannot be cut. Left open,
// each would be a button the gate could only refuse.
const overtaken = (before, after) => {
  if (!after.offers.some(offer => isLive(offer) && offer.cardId)) return after;
  const was = keysIn(before);
  const is = keysIn(after);
  const led = (room) => keyOf(commanderOf(room));
  let changed = false;
  const offers = after.offers.map(offer => {
    if (!isLive(offer) || !offer.cardId) return offer;
    const key = keyOf(cardAt(after, offer.cardId)) || offer.cardId;
    const answered = offer.kind === 'add' ? is.has(key) && !was.has(key)
      : offer.kind === 'crown' ? led(after) === key && led(before) !== key
        : was.has(key) && !is.has(key);
    if (!answered) return offer;
    changed = true;
    return { ...offer, status: 'taken', refusal: null };
  });
  return changed ? { ...after, offers } : after;
};

const addTalk = (room, action) => {
  const line = lineOf(action.line, room);
  if (!line || room.transcript.some(one => one.id === line.id)) return room;
  return { ...room, transcript: [...room.transcript, line].slice(-ROOM_LIMITS.transcript) };
};

const addWish = (room, action) => {
  const wish = wishOf(action);
  if (!wish) return room;
  const said = wish.text.toLowerCase();
  if (room.wishes.some(one => one.id === wish.id || one.text.toLowerCase() === said)) return room;
  return { ...room, wishes: [...room.wishes, wish].slice(-ROOM_LIMITS.wishes) };
};

const removeWish = (room, action) => {
  const wishes = room.wishes.filter(wish => wish.id !== action.id);
  return wishes.length === room.wishes.length ? room : { ...room, wishes };
};

const goWeirder = (room) => {
  const rankFloor = Math.min(ROOM_LIMITS.rankCap, room.steer.rankFloor + ROOM_LIMITS.rankStep);
  return rankFloor === room.steer.rankFloor ? room : { ...room, steer: { ...room.steer, rankFloor } };
};

// How many, when the action may leave the number out.
const stepOf = (value, fallback) => (value === undefined ? fallback : countOf(value));

const spendCalls = (room, action) => {
  const n = stepOf(action.n, 1);
  return n ? { ...room, ai: { ...room.ai, calls: room.ai.calls + n } } : room;
};

// The models back on is a fresh start: whoever was failing gets another go.
const freshStart = () => ({ fails: {}, demoted: [] });

// "Off" is also "start again": the models are given another go, and that
// means every guest's — one whose model failed twice running is on the
// script as surely as a scripted table is, and turning the table's own flag
// off (which may never have been on) must bring that guest back too.
const setScripted = (room, action) => {
  const scripted = Boolean(action.on);
  if (scripted) return room.ai.scripted ? room : { ...room, ai: { ...room.ai, scripted: true } };
  const clean = !room.ai.scripted && !Object.keys(room.ai.fails).length && !room.ai.demoted.length;
  return clean ? room : { ...room, ai: { ...room.ai, scripted: false, ...freshStart() } };
};

const noteFail = (room, action) => {
  const guestId = idOf(action.guestId);
  if (!room.guests.includes(guestId)) return room;
  const count = (room.ai.fails[guestId] || 0) + 1;
  // Twice running and the guest answers from the script: a third wait on a
  // model that is not answering is the player's evening, not the model's.
  const demote = count >= ROOM_LIMITS.demoteAfter && !room.ai.demoted.includes(guestId);
  return {
    ...room,
    ai: { ...room.ai, fails: { ...room.ai.fails, [guestId]: count }, demoted: demote ? [...room.ai.demoted, guestId] : room.ai.demoted }
  };
};

const noteOk = (room, action) => {
  if (!Object.hasOwn(room.ai.fails, action.guestId)) return room;
  const fails = Object.fromEntries(Object.entries(room.ai.fails).filter(([guestId]) => guestId !== action.guestId));
  return { ...room, ai: { ...room.ai, fails } };
};

const moreCalls = (room, action) => {
  const n = stepOf(action.n, ROOM_LIMITS.aiCapStep);
  return n ? { ...room, ai: { ...room.ai, cap: room.ai.cap + n, ...freshStart() } } : room;
};

const HANDLERS = Object.freeze({
  // Loading a room is not a change to one: `roomReducer` answers it before
  // any handler is asked.
  [ACTION_TYPES.roomHydrate]: (room) => room,
  [ACTION_TYPES.guestsSet]: setGuests,
  [ACTION_TYPES.viewSet]: setView,
  [ACTION_TYPES.briefSet]: setBrief,
  [ACTION_TYPES.briefProbe]: setProbe,
  [ACTION_TYPES.ruleSet]: setRule,
  [ACTION_TYPES.ruleRemove]: removeRule,
  [ACTION_TYPES.ruleZero]: setRuleZero,
  // The cards were learned before the handler was reached.
  [ACTION_TYPES.cardsLearn]: (room) => room,
  [ACTION_TYPES.packOpen]: openPack,
  [ACTION_TYPES.packReveal]: revealPack,
  [ACTION_TYPES.spreadDeal]: dealSpread,
  [ACTION_TYPES.spreadClear]: clearSpread,
  [ACTION_TYPES.deckCrown]: crownDeck,
  [ACTION_TYPES.deckBackground]: setBackground,
  [ACTION_TYPES.deckAdd]: addCard,
  [ACTION_TYPES.deckRemove]: removeCard,
  [ACTION_TYPES.deckQty]: setQty,
  [ACTION_TYPES.deckRole]: setRole,
  [ACTION_TYPES.deckBasics]: addBasics,
  [ACTION_TYPES.deckRename]: renameDeck,
  [ACTION_TYPES.deckMaybe]: benchCard,
  [ACTION_TYPES.deckUnmaybe]: unbenchCard,
  [ACTION_TYPES.deckUndo]: undoDeck,
  [ACTION_TYPES.deckSaved]: markSaved,
  [ACTION_TYPES.offersPost]: postOffers,
  [ACTION_TYPES.offerTake]: takeOffer,
  [ACTION_TYPES.offerPass]: passOffer,
  [ACTION_TYPES.offerVote]: voteOffer,
  [ACTION_TYPES.talkAdd]: addTalk,
  [ACTION_TYPES.wishAdd]: addWish,
  [ACTION_TYPES.wishRemove]: removeWish,
  [ACTION_TYPES.steerLike]: (room, action) => steered(room, idOf(action.oracleId), true),
  [ACTION_TYPES.steerDislike]: (room, action) => steered(room, idOf(action.oracleId), false),
  [ACTION_TYPES.steerWeirder]: goWeirder,
  [ACTION_TYPES.beatNext]: (room) => ({ ...room, beat: room.beat + 1 }),
  [ACTION_TYPES.aiSpend]: spendCalls,
  [ACTION_TYPES.aiScripted]: setScripted,
  [ACTION_TYPES.aiFail]: noteFail,
  [ACTION_TYPES.aiOk]: noteOk,
  [ACTION_TYPES.aiMore]: moreCalls,
  [ACTION_TYPES.refusalClear]: (room) => (room.refusal ? { ...room, refusal: null } : room)
});

// What a save does not keep, so changing it is not a change to the room's
// date: the spread on the table and the refusal on show. (Cards nothing yet
// points at are a third, and need no entry: an action that only taught the
// room cards has, as far as its handler goes, done nothing.)
const UNDATED = new Set([ACTION_TYPES.spreadDeal, ACTION_TYPES.spreadClear, ACTION_TYPES.refusalClear]);

// The things the room does to the deck or the brief. Doing one clears the
// last refusal: the sentence was about a moment that has passed.
const MOVES_ON = new Set([
  ...ACTION_NAMES.filter(name => name.startsWith('deck') && name !== 'deckSaved').map(name => ACTION_TYPES[name]),
  ACTION_TYPES.offerTake, ACTION_TYPES.offerPass, ACTION_TYPES.briefSet, ACTION_TYPES.ruleSet, ACTION_TYPES.ruleRemove,
  ACTION_TYPES.ruleZero
]);

/**
 * The room after an action. Pure: the same room and action give the same
 * room, nothing handed in is written to, and an action the room does not
 * know — or one with nothing to do — returns the room it was given.
 *
 * `deckAdd`, `deckQty`, `deckBasics`, `deckCrown`, `deckBackground` and
 * `offerTake` ask the gate themselves. When it says no the room comes back
 * with `refusal` set and nothing else changed.
 */
export const roomReducer = (room, action) => {
  if (!isObject(room) || !isObject(action) || typeof action.type !== 'string' || !Object.hasOwn(HANDLERS, action.type)) return room;
  if (action.type === ACTION_TYPES.roomHydrate) return normalizeRoom(action.room) || room;

  const taught = learn(room, action.cards);
  const moved = HANDLERS[action.type](taught, action);
  // Nothing to do, or the gate said no: the room is the room it was, with at
  // most a sentence to show for it.
  if (moved === taught || (moved.refusal !== null && moved.refusal !== taught.refusal)) return moved;

  let next = moved;
  const deckMoved = next.deck !== taught.deck;
  // One snapshot a step. An action marked `joined` is part of the step before
  // it — the sixtieth card of "finish it for me", the fortieth line of a
  // pasted list — and one Undo takes the whole of that step back.
  const ownStep = action.joined !== true || taught.undo.length === 0;
  if ((deckMoved || next.maybe !== taught.maybe) && action.type !== ACTION_TYPES.deckUndo && ownStep) {
    const snapshot = {
      deck: taught.deck, maybe: taught.maybe, exceptions: taught.brief.exceptions,
      // Only the step that switches Rule 0 off carries the switch, for Undo to put back.
      ...(action.type === ACTION_TYPES.ruleZero && ruleZeroOn(taught) ? { rule0: true } : {})
    };
    next = { ...next, undo: [...taught.undo, snapshot].slice(-ROOM_LIMITS.undo) };
  }
  if (deckMoved) {
    next = overtaken(taught, next);
    // The list in the Deck Box is no longer this deck.
    if (next.saved) next = { ...next, saved: null };
  }
  if (next.refusal && MOVES_ON.has(action.type)) next = { ...next, refusal: null };
  next = tidied(next);
  if (UNDATED.has(action.type)) return next;
  const at = stampOf(action.now);
  return at && at > next.updatedAt ? { ...next, updatedAt: at } : next;
};

// ─── Reading a room ─────────────────────────────────────────────────────────

/**
 * The id of every card the room points at: the deck, the Maybe board, the
 * pool and its packs, the spread, the offers, the chips under the talk, the
 * refusal on show and the undo history. `serializeRoom` keeps these cards
 * and no others.
 */
export const referencedCardIds = (room) => {
  const ids = new Set();
  const note = (id) => {
    if (typeof id === 'string' && id) ids.add(id);
  };
  const noteDeck = (deck) => {
    note(deck?.commanderId);
    note(deck?.backgroundId);
    listOf(deck?.entries).forEach(entry => note(entry?.cardId));
  };
  const noteBoard = (maybe) => listOf(maybe).forEach(item => note(item?.cardId));
  noteDeck(room?.deck);
  noteBoard(room?.maybe);
  listOf(room?.pool).forEach(note);
  listOf(room?.packs).forEach(pack => listOf(pack?.slots).forEach(slot => note(slot?.cardId)));
  listOf(room?.spread?.cards).forEach(item => note(item?.cardId));
  listOf(room?.offers).forEach(offer => note(offer?.cardId));
  listOf(room?.transcript).forEach(line => listOf(line?.cardIds).forEach(note));
  listOf(room?.brief?.exceptions).forEach(exception => note(exception?.cardId));
  note(room?.refusal?.cardId);
  listOf(room?.undo).forEach(snapshot => {
    noteDeck(snapshot?.deck);
    noteBoard(snapshot?.maybe);
  });
  return ids;
};

/** The offers still waiting on the player, oldest first. */
export const openOffers = (room) => listOf(room?.offers).filter(offer => offer?.status === 'open');

/**
 * A room in one line, for the list a player resumes from: `{ id, title,
 * guests, count, commanderName, updatedAt }`. `title` is the deck's own name,
 * else the brief's, else ''; `commanderName` is null before a crown.
 */
export const roomSummary = (room) => {
  const commander = commanderOf(room);
  return {
    id: idOf(room?.id),
    title: textOf(room?.deck?.name, ROOM_LIMITS.name) || textOf(room?.brief?.title, ROOM_LIMITS.title),
    guests: uniqueIds(room?.guests),
    count: deckCount(room),
    commanderName: commander ? calledOf(commander) : null,
    updatedAt: stampOf(room?.updatedAt) || EPOCH
  };
};

// ─── Saving a room, and reading one back ────────────────────────────────────

const cardsOf = (value) => {
  const cards = {};
  if (!isObject(value)) return cards;
  // Filed under the card's own id, whatever key the save had it under.
  for (const card of Object.values(value)) if (isCard(card)) cards[card.id] = card;
  return cards;
};

const uniqueById = (items) => {
  const seen = new Set();
  return items.filter(item => item && !seen.has(item.id) && seen.add(item.id));
};

const roomFrom = (raw, isKnownGuest) => {
  // A room written by a later version is in a shape nobody here can vouch for.
  if (!isObject(raw) || (raw.v !== undefined && raw.v !== 1)) return null;
  const id = idOf(raw.id);
  const guests = guestsOf(raw.guests, isKnownGuest);
  if (!id || !guests.length) return null;

  const shell = { cards: cardsOf(raw.cards), beat: countOf(raw.beat) };
  const brief = isObject(raw.brief) ? raw.brief : {};
  const deck = deckOf(raw.deck);
  const createdAt = stampOf(raw.createdAt) || stampOf(raw.updatedAt) || EPOCH;
  const updatedAt = stampOf(raw.updatedAt) || createdAt;
  const room = {
    v: 1,
    id,
    seed: Number.isFinite(raw.seed) ? raw.seed >>> 0 : seedFrom(id),
    createdAt,
    updatedAt,
    beat: shell.beat,
    view: VIEWS.includes(raw.view) ? raw.view : 'packs',
    guests,
    brief: {
      title: textOf(brief.title, ROOM_LIMITS.title),
      constraints: normalizeConstraints(brief.constraints),
      exceptions: exceptionsOf(brief.exceptions),
      probe: probeOf(brief.probe),
      // A save from before Rule 0 has no word on it, and that is "off".
      rule0: brief.rule0 === true
    },
    cards: shell.cards,
    packs: uniqueById(listOf(raw.packs).map(pack => packOf(pack, shell))),
    pool: uniqueIds(raw.pool).filter(cardId => cardAt(shell, cardId)),
    spread: spreadOf(raw.spread, shell),
    deck,
    maybe: maybeOf(raw.maybe, shell, deck),
    offers: cappedOffers(uniqueById(listOf(raw.offers).map(offer => offerOf(offer, shell)))),
    transcript: uniqueById(listOf(raw.transcript).map(line => lineOf(line, shell))).slice(-ROOM_LIMITS.transcript),
    wishes: uniqueById(listOf(raw.wishes).map(wishOf)).slice(-ROOM_LIMITS.wishes),
    steer: steerOf(raw.steer),
    ai: aiOf(raw.ai),
    refusal: refusalOf(raw.refusal, shell),
    undo: listOf(raw.undo).filter(isObject).slice(-ROOM_LIMITS.undo).map(snapshot => {
      const then = deckOf(snapshot.deck);
      return {
        deck: then, maybe: maybeOf(snapshot.maybe, shell, then), exceptions: exceptionsOf(snapshot.exceptions),
        ...(snapshot.rule0 === true ? { rule0: true } : {})
      };
    }),
    saved: savedOf(raw.saved)
  };
  return tidied(room);
};

/**
 * A room read back from a save, or handed over from anywhere the reducer did
 * not make it: every field read and repaired, guests the roster no longer
 * knows dropped (`isKnownGuest(id)`). null when there is no room in it — not
 * an object, no id, a later version, or no guest left to sit with. Never throws.
 */
export const normalizeRoom = (raw, { isKnownGuest = () => true } = {}) => {
  try {
    return roomFrom(raw, isKnownGuest);
  } catch {
    // A save nobody can read is no save, not a crash on the way in.
    return null;
  }
};

/**
 * The room as it is written to a save: read field by field (so nothing a
 * caller hung on it rides along), the talk trimmed to its last 120 lines,
 * the spread dropped, a probe still in the air set back to idle, tonight's
 * failing models forgotten, and `cards` pruned to the ones the room still
 * points at. Plain JSON; null for a thing that is not a room.
 */
export const serializeRoom = (room) => {
  const read = normalizeRoom(room);
  if (!read) return null;
  const kept = {
    ...read,
    brief: { ...read.brief, probe: read.brief.probe.state === 'checking' ? { ...IDLE_PROBE } : read.brief.probe },
    spread: null,
    transcript: read.transcript.slice(-ROOM_LIMITS.savedTranscript),
    ai: { ...read.ai, ...freshStart() }
  };
  const referenced = referencedCardIds(kept);
  kept.cards = Object.fromEntries(Object.entries(read.cards).filter(([cardId]) => referenced.has(cardId)));
  return kept;
};
