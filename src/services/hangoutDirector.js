// src/services/hangoutDirector.js — who speaks, who only looks, and what the
// table is dealt first (0.96.0).
//
// THE PROBLEM THIS SOLVES. Brew Night seats up to three guests, and every one
// of them sees everything the player does: a card turned over, a card added,
// a message typed. Let each of them ANSWER each of those things and a click
// costs three model calls and the room becomes a transcript nobody reads; let
// only the guest who was spoken to notice and the other two are furniture. So
// every event is split in two here, before anybody is asked anything:
//
//   * PRESENCE is everybody's, and it is free. Each guest's look at what just
//     happened — a feeling about a card, a mood — is worked out from their
//     taste with no model call, for every event there is.
//   * SPEECH is one guest's. Six kinds of event are worth a line (a brief, a
//     message, a pack turned all the way over, a crowning, a request, the
//     finish); for each, ONE guest leads, and at most one other mutters an
//     aside. Everything else is watched in silence.
//
// Five choices shape the file:
//
//   * ONE OPINION. A reaction, a tick on somebody else's offer, the choice of
//     who leads and the decision to object all read the same number,
//     `scoreCard` (hangoutTaste.js), over the same room. A guest who nods at
//     a card when it is turned over and crosses it when it is offered is two
//     guests wearing one face.
//   * AN ASIDE AGREES WITH ITS OWN CROSS. The aside line says "I would leave
//     that out", so the guest who says it must be one who likes the card LESS
//     than the guest holding it up — far enough less to be worth a line — and
//     who would cross it. A gap the other way is enthusiasm, and the room has
//     no line for interrupting somebody in order to agree with them.
//   * THE APP DEALS BEFORE ANYBODY CHOOSES. A guest picks from cards the app
//     has already fetched, so the beat's plan says what to fetch: the role
//     that was asked for, what the message was about, what goes with a new
//     commander, or — when the player only said hello — whatever the deck is
//     furthest short of. Cards still lying on the table are not dealt again.
//   * A TOPIC CAN BE LIKED TOO. A brief and a request put no card in view, but
//     Liliana has an opinion about a lifegain deck all the same. A guest's
//     regard for a topic is read off the same loves and hates as a score, so
//     the guest who pitches the brief is not the one who is sulking at it.
//   * A BIG PULL IS EVERYBODY'S. A card worth real money turned out of a pack
//     is a moment at any table, whoever would or would not play it: every
//     guest's feeling for it is at least 'want', and the plan names it so the
//     screen can make the noise.
//
// RULE 0 (0.97.0). At a table that plays Rule 0 a player who asks for what
// the format keeps out — "show me the banned ones", "any Arena-only cards?",
// "rule 0 cards" — is dealt those cards and nothing else (an ask with
// `outside: true`). Those words are read here (`asksOutside`) and not by
// `parseWish`, on purpose: the reader of rules must never learn a Rule 0
// kind, or the scripted partner would hand the switch back as a rule offer.
// The switch is the player's alone; nothing in this file sets it.
//
// THE PACER is the one thing here that is not about taste. A free API key
// allows a handful of requests a minute; once a provider has said "slow
// down" the room spaces its calls out and stops spending them on asides. The
// player's own local server is never paced: a refusal from that is not a
// quota.
//
// PURE. A room, an event and the personas in; plain objects out. No clock but
// the one the pacer is handed, no randomness, no fetch, no storage, and
// nothing handed in is written to. A field that is missing reads as empty.

import { ROLES } from './hangoutTypes';
import { isBasicLand, priceOf } from './cardCatalogue';
import { roleOf, themeByKey, tribeWord } from './cardQuery';
import {
  DECK_SIZE, admitCard, chipFor, commanderOf, deckCardsOf, deckCount, normalizeConstraint, normalizeConstraints, parseWish,
  ruleZeroOn, themeGoalOf
} from './hangoutConstraints';
import { BIG_PULL_USD, skeletonFor } from './deckRules';
import { FEELING_AT, TASTE_WEIGHTS, feelingFor, moodFor, scoreCard, tasteGap, tasteOf } from './hangoutTaste';
import { getOpponent } from './opponents';

// ─── The numbers ────────────────────────────────────────────────────────────

/** Everything the player can do that the table sees. */
export const BEAT_EVENTS = Object.freeze(['greet', 'brief', 'message', 'pack', 'flip', 'crown', 'ask', 'add', 'cut', 'finish']);

/** The events a guest says something about. The rest are watched: a turned card, an add and a cut never cost a line. */
export const SPEAKING_EVENTS = Object.freeze(['brief', 'message', 'pack', 'crown', 'ask', 'finish']);

/** How much less than the lead another guest must like an offer before they say so. */
export const ASIDE_GAP = 0.35;

/** After an aside, this many beats with a line in them go by before the next one. */
export const ASIDE_COOLDOWN_BEATS = 2;

/** Once a provider has rate limited the room, the least time between two model calls: five calls a minute, the handful a free key allows. */
export const PACED_GAP_MS = 12000;

/** Fewer cards than this left to choose from, and the table is dealt afresh rather than picked over again. */
export const SPREAD_WORTH_KEEPING = 3;

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const unit = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 1) : fallback);
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Three decimals, as a score is kept (hangoutTaste.js), and never a negative zero.
const rounded = (value) => {
  const r = Math.round(value * 1000) / 1000;
  return r === 0 ? 0 : r;
};

// Singleton is counted on the oracle id, so that is what "the same card" means here too.
const keyOf = (card) => card?.oracleId || card?.id || '';

// A card id can be any string a save file held, "constructor" included.
const held = (map, id) => (typeof id === 'string' && id && isObject(map) && Object.hasOwn(map, id) && isObject(map[id]) ? map[id] : null);

/**
 * Where a card is looked up by id: the room's own records, then `extra` —
 * records (a list, or a map by id) the caller holds that the room has not
 * been told about yet. A card a guest named a moment ago is on its way into
 * the room but is not in it. Answers the record, or null.
 */
export const cardFinder = (room, extra) => {
  const more = new Map();
  for (const card of Array.isArray(extra) ? extra : isObject(extra) ? Object.values(extra) : []) {
    if (isObject(card) && typeof card.id === 'string' && card.id) more.set(card.id, card);
  }
  return (id) => held(room?.cards, id) || (typeof id === 'string' ? more.get(id) || null : null);
};

// ─── Who is at the table ────────────────────────────────────────────────────

// A guest id IS a persona id, and the roster answers an id it does not know
// with its default persona. So a guest is at the table only when the record
// that comes back is their own: otherwise a persona deleted since the room
// was saved would sit down as somebody else and speak in their voice.
const personaFor = (personas, id) => {
  const record = isObject(personas) ? held(personas, id) : getOpponent(id);
  return isObject(record) && record.id === id ? record : null;
};

const idSet = (value) => new Set((value instanceof Set ? [...value] : listOf(value)).filter(id => typeof id === 'string'));

// Every guest who is really there, in seating order: `{ id, taste, short,
// muted }`. A muted guest still sits, looks and votes; they are never the
// one who speaks.
const seatsOf = (room, { personas, muted } = {}) => {
  const silenced = idSet(muted);
  const seen = new Set();
  return listOf(room?.guests).flatMap((id) => {
    if (typeof id !== 'string' || !id || seen.has(id)) return [];
    seen.add(id);
    const persona = personaFor(personas, id);
    if (!persona) return [];
    const short = [persona.short, persona.name].find(name => typeof name === 'string' && name.trim()) || '';
    return [{ id, taste: tasteOf(persona), short: short.trim(), muted: silenced.has(id) }];
  });
};

// Names that are also ordinary words, and so name a guest only with the `@`
// sigil — the rule table talk already keeps (tableTalk.js): "any player would
// take that" is not addressed to a persona called Player.
const SIGIL_ONLY_NAMES = new Set(['player', 'you', 'table', 'everyone', 'opponent', 'ai']);

// The guests a line names — `@Jace`, or "Jace" as a word — earliest mention
// first, the longer name first where two begin at the same place.
const namedIn = (seats, text) => {
  const said = typeof text === 'string' ? text : '';
  if (!said) return [];
  const hits = [];
  for (const seat of seats) {
    if (!seat.short) continue;
    const sigil = SIGIL_ONLY_NAMES.has(seat.short.toLowerCase()) ? '@' : '@?';
    // `\b` after a name that ends in punctuation ("Dr.") would ask for a
    // letter to follow it; the punctuation is its own boundary.
    const tail = /\w$/.test(seat.short) ? '\\b' : '';
    const hit = new RegExp(`(^|[^\\w])(${sigil}${escapeRe(seat.short)})${tail}`, 'i').exec(said);
    if (hit) hits.push({ id: seat.id, at: hit.index + hit[1].length, length: seat.short.length });
  }
  return hits.sort((a, b) => a.at - b.at || b.length - a.length).map(hit => hit.id);
};

// Where in the transcript a guest last said anything; −1 for one who has not.
const lastSpokeAt = (room, id) => {
  const lines = listOf(room?.transcript);
  for (let i = lines.length - 1; i >= 0; i -= 1) if (lines[i]?.from === id) return i;
  return -1;
};

// ─── What is on the table ───────────────────────────────────────────────────

/**
 * The cards of a spread a guest could still hold up, as `[{ ref, card,
 * fresh }]` in the order they were dealt: not already in the deck, not passed
 * by the player, not sitting in an open offer, never a basic land (the room
 * hands those out) and each card once. `room.spread` unless another spread is
 * given; `cards` are records the room has not learnt yet.
 */
export const liveSpread = (room, spread = room?.spread, { cards } = {}) => {
  const find = cardFinder(room, cards);
  const gone = new Set(deckCardsOf(room).map(seat => (seat.card ? keyOf(seat.card) : seat.cardId)));
  for (const key of listOf(room?.steer?.dislikes)) gone.add(key);
  for (const offer of listOf(room?.offers)) {
    if (offer?.status !== 'open' || typeof offer.cardId !== 'string') continue;
    gone.add(keyOf(find(offer.cardId)) || offer.cardId);
  }
  const live = [];
  for (const slot of listOf(spread?.cards)) {
    const card = find(slot?.cardId);
    const key = keyOf(card);
    if (!card || !key || gone.has(key) || isBasicLand(card)) continue;
    gone.add(key);
    live.push({ ref: typeof slot.ref === 'string' ? slot.ref : '', card, fresh: slot.fresh === true });
  }
  return live;
};

// The rows with a number on them. A card filed under none of these — the
// creatures and odd pieces a deck is actually about — has no row to fill up.
const COUNTED_ROWS = new Set(['land', 'ramp', 'draw', 'removal', 'wipe', 'win']);

/**
 * Whether the deck still has a seat for a card NOBODY ASKED FOR, as a test of
 * one card: a land while the land row is short; a spell while there is room
 * left for spells (a hundred, less what is in, less the lands still owed) and
 * its own row is not full. A card with no row, or on the brief's theme — a
 * theme's goal is a floor, not a cap — is held back only by the room.
 * `skeleton` is the deck's rows where the caller already has them.
 */
export const seatCheck = (room, skeleton) => {
  const rows = Array.isArray(skeleton) ? skeleton : skeletonFor(room);
  const short = new Set(rows.filter(row => row && row.have < row.want).map(row => row.role));
  const lands = rows.find(row => row?.role === 'land');
  const spellRoom = DECK_SIZE - deckCount(room) - Math.max(0, lands ? lands.want - lands.have : 0);
  const theme = themeGoalOf(room);
  return (card) => {
    const role = roleOf(card);
    if (role === 'land') return short.has('land');
    if (spellRoom <= 0) return false;
    return !COUNTED_ROWS.has(role) || short.has(role) || Boolean(theme?.counts(card));
  };
};

// The cards on the table a guest could offer right now and the deck has a
// seat for. A spread dealt before a rule was set, or for a row that has since
// filled up, can be fifteen cards and no choice at all.
const stillOnOffer = (room, supportOf) => {
  const seated = seatCheck(room);
  return liveSpread(room).filter(slot => seated(slot.card) && admitCard(slot.card, room, { source: 'guest', supportOf }).ok);
};

// `outside` is a field like the rest (0.97.0): "removal" and "removal from
// outside Commander's list" are two questions, and the second is not
// answered by a table dealt for the first.
const ASK_KEYS = Object.freeze(['role', 'theme', 'tribe', 'type', 'text', 'maxUsd', 'deep', 'commander', 'outside']);

/** Whether two asks are the same ask: every field that says anything agrees. */
export const sameAsk = (a, b) => isObject(a) && isObject(b) && ASK_KEYS.every(key => (a[key] || '') === (b[key] || ''));

// What "cheaper" is cheaper THAN: the cards lying on the table. The cap is
// the price half of them come in under, so the next deal is the cheap half
// and more like it. With nothing priced on the table there is nothing to
// measure against, and no cap is invented.
const cheaperCap = (room) => {
  const prices = liveSpread(room).map(slot => priceOf(slot.card)).filter(price => price !== null && price > 0).sort((a, b) => a - b);
  if (!prices.length) return null;
  return Math.max(0.25, prices[Math.floor((prices.length - 1) / 2)]);
};

// The tribe or the theme the brief is furthest from its goal on, as the
// fields of an ask; {} when the brief names neither.
const themeSubject = (room) => {
  let furthest = null;
  for (const rule of normalizeConstraints(room?.brief?.constraints)) {
    if (rule.kind !== 'tribe' && rule.kind !== 'theme') continue;
    const progress = chipFor(rule, room)?.progress;
    const short = progress && progress.want > 0 ? (progress.want - progress.have) / progress.want : 0;
    if (!furthest || short > furthest.short) furthest = { rule, short };
  }
  if (!furthest) return {};
  return furthest.rule.kind === 'tribe' ? { tribe: furthest.rule.params.type } : { theme: furthest.rule.params.key };
};

// "What goes with this deck." The role is 'theme' whenever the brief has one
// to be on, which is also what tells the dealer to season the spread with the
// commander's own synergy cards.
const themeAsk = (room) => {
  const subject = themeSubject(room);
  return Object.keys(subject).length ? { role: 'theme', ...subject } : {};
};

// The rows the deck is short of, the furthest short first and lands last:
// the order `largestGap` (deckRules.js) takes the first of.
const gapsOf = (room) => {
  const short = skeletonFor(room).filter(row => row.have < row.want).map(row => ({ role: row.role, share: (row.want - row.have) / row.want }));
  return [...short.filter(gap => gap.role !== 'land').sort((a, b) => b.share - a.share), ...short.filter(gap => gap.role === 'land')].map(gap => gap.role);
};

// What to deal when nobody asked for anything in particular: legends to lead
// the deck while it has no commander, and after that the row it is furthest
// short of — or more of what the deck is about, once no row is short. A row
// the table was dealt for a moment ago, and got nothing a guest could offer,
// is passed over for the next: under a tight brief there may be no board
// wipe to find, and asking for one again every time the player says hello
// would leave the table with nothing to say but "nothing fits".
const defaultAsk = (room, supportOf) => {
  if (!commanderOf(room)) return { commander: true, ...themeSubject(room) };
  const asks = [...gapsOf(room).map(role => (role === 'theme' ? themeAsk(room) : { role })), themeAsk(room)];
  const dealt = isObject(room?.spread) ? room.spread.ask : null;
  const barren = dealt && asks.some(ask => sameAsk(ask, dealt)) && stillOnOffer(room, supportOf).length === 0;
  return (barren && asks.find(ask => !sameAsk(ask, dealt))) || asks[0];
};

const roleAsk = (room, role, supportOf) => {
  if (role === 'theme') return themeAsk(room);
  return ROLES.includes(role) && role !== 'other' ? { role } : defaultAsk(room, supportOf);
};

const NO_WISH = Object.freeze({ constraints: [], ask: null, weirder: false, cheaper: false });

const wishOf = (event) => (event?.kind === 'message' ? parseWish(event.text) : NO_WISH);

// ─── Rule 0 in so many words (0.97.0) ───────────────────────────────────────

const SAYS_RULE_ZERO = /\brule[\s_-]*(?:0|zero)\b/i;

// The words for what the format keeps out — and they are words people use
// for other things. "No banned cards please", "is Sol Ring banned?", "that
// play was illegal" and "thanks for switching Rule 0 on" all hold one, and
// none of them asks to be shown banned cards. So a word alone is not an ask.
// It is one when the message is SHAPED like a request: the word names a
// thing to be shown ("banned cards", "the forbidden ones", "rule 0 picks"),
// or a verb of asking comes before it in the same clause ("show me what is
// banned", "got anything illegal?"), or it is the phrase that can mean
// nothing else ("outside the format"). And never when the player is turning
// those cards DOWN: a "no", "not", "nothing", "without", "avoid" or "don't"
// in the few words before it.
const OUTSIDE_TERM = /\bbanned\b|\bforbidden\b|\billegal\b|\bnot[\s-]+(?:commander[\s-]+)?legal\b|\b(?:arena|digital|alchemy)(?:[\s-]*only)?\b|\bun-?(?:sets?|cards?)\b|\brule[\s_-]*(?:0|zero)\b/gi;
const NAMES_A_THING = /^[\s-]*(?:only[\s-]+)?(?:cards?|ones|stuff|things?|picks?|list|pool|shelf|commanders?|leaders?|legends?|(?:planes)?walkers?|staples|spells?|ramp|removal|(?:card[\s-]+)?draw|lands?|(?:board[\s-]*)?wipes?|creatures?|artifacts?|enchantments?|instants?|sorcer(?:y|ies)|rocks?|tutors?|counterspells?|finishers?|win[\s-]*cons?|bombs?|jank|spice|weirdness|nonsense|toys)\b/i;
// "cards that are not legal", "the ones which are banned": the thing first.
const THING_BEFORE = /\b(?:cards?|ones|stuff|things?|picks?|commanders?|leaders?)\s+(?:(?:that|which)\s+)?(?:(?:are|is|were)\s+)?$/i;
// The message is nothing but the word: "banned?", "not Commander-legal please".
const ONLY_THAT = /^\s*(?:please|pls|plz)?\s*[.!?]*\s*$/i;
const ASKS_BEFORE = /\b(?:show|find|give|deal|bring|pitch|suggest|offer|want|need|got|have|any(?:thing)?|some(?:thing)?|more|which|what(?:'s|\u2019s)?|whats)\b[^.,;:!?]*$/i;
const OUTSIDE_PHRASE = /\boutside\s+(?:of\s+)?(?:the\s+)?(?:format|commander(?:'s|\u2019s)?\s+list|legal\s+list|rules)\b/gi;
const TURNS_DOWN = /\b(?:no|not|nothing|never|none|without|avoid|skip|nor|don'?t|don\u2019t|doesn'?t|isn'?t|aren'?t|won'?t|can'?t|cannot|keep\s+it\s+legal)\b(?:[^\w.!?]+[\w'\u2019-]+){0,3}[^\w.!?]*$/i;

const asksFor = (text, pattern, shaped) => {
  for (const hit of text.matchAll(pattern)) {
    const before = text.slice(0, hit.index);
    const after = text.slice(hit.index + hit[0].length);
    if (TURNS_DOWN.test(before)) continue;
    if (shaped(before, after)) return true;
  }
  return false;
};

/**
 * Whether a message mentions Rule 0 by name ("rule 0", "Rule Zero").
 * It says only that the words were used, not what for.
 */
export const talksRuleZero = (text) => typeof text === 'string' && SAYS_RULE_ZERO.test(text);

/**
 * Whether a message ASKS for the cards Commander's own list keeps out:
 * "show me the banned ones", "any Arena-only cards?", "something from
 * outside the format", "rule 0 picks". A message that only uses one of those
 * words — to turn such cards down, to ask whether a card is banned, to talk
 * about Rule 0 — is not an ask, and neither is one that proposes a banned
 * LIST of the brief's own ("ban Sol Ring", "no Sol Ring"): that is asking
 * for a rule. Whether the ask is honoured is the room's switch; this reads
 * only the words.
 */
export const asksOutside = (text) => {
  if (typeof text !== 'string' || !text.trim()) return false;
  const asked = asksFor(text, OUTSIDE_TERM, (before, after) => NAMES_A_THING.test(after) || ASKS_BEFORE.test(before)
    || THING_BEFORE.test(before) || (!before.trim() && ONLY_THAT.test(after)))
    || asksFor(text, OUTSIDE_PHRASE, () => true);
  return asked && !parseWish(text).constraints.some(rule => rule.kind === 'banned');
};

/**
 * Whether a message that names Rule 0 is turning it down ("no rule 0
 * stuff", "forget rule 0, just give me ramp").
 */
export const declinesRuleZero = (text) => {
  if (typeof text !== 'string') return false;
  for (const hit of text.matchAll(new RegExp(SAYS_RULE_ZERO.source, 'gi'))) {
    const before = text.slice(0, hit.index);
    if (TURNS_DOWN.test(before) || /\b(?:forget|drop|leave|enough)\b[^.!?]*$/i.test(before)) return true;
  }
  return false;
};

const wantsFor = (room, event, wish, { anew = false, supportOf } = {}) => {
  if (event?.kind === 'ask') return roleAsk(room, event.role, supportOf);
  if (event?.kind === 'crown') return themeAsk(room);
  if (event?.kind !== 'message') return null;
  const more = {};
  if (wish.weirder) more.deep = true;
  if (wish.cheaper && !(wish.ask?.maxUsd > 0)) {
    const cap = cheaperCap(room);
    if (cap !== null) more.maxUsd = cap;
  }
  if (ruleZeroOn(room) && asksOutside(event.text)) {
    // Not the deck's largest gap: the cards outside the list are few, and
    // "banned removal" is a narrower question than the one the player put.
    // Legends while the deck has none, as any deal would. "Cheaper" is kept
    // as it is for any deal — it leaves out a card with no price, which an
    // Arena card never has, and that is what cheaper has to mean.
    const base = wish.ask || (commanderOf(room) ? {} : { commander: true });
    return { ...base, ...more, outside: true };
  }
  if (wish.ask || Object.keys(more).length) return { ...(wish.ask || defaultAsk(room, supportOf)), ...more };
  // Nothing was asked for, so the cards on the table will do — while there
  // are still enough of them worth choosing from.
  return anew === true || stillOnOffer(room, supportOf).length < SPREAD_WORTH_KEEPING ? defaultAsk(room, supportOf) : null;
};

/**
 * What the table should be dealt before a guest answers `event` — an ask for
 * `buildSearchQuery` — or null when nothing needs dealing: the role asked
 * for; what a message was about (`deep` when it asked for weirder cards, a
 * `maxUsd` when it asked for cheaper ones); what goes with a commander just
 * crowned; and for a message that asked for nothing, legends while the deck
 * has no commander and its largest gap after that — unless at least
 * `SPREAD_WORTH_KEEPING` cards a guest could still offer are lying on the
 * table. `{ anew: true }` answers with that last ask even then. `supportOf`
 * answers for the engine index, as it does for the gate. At a table that
 * plays Rule 0, a message that asks for what the format keeps out
 * (`asksOutside`) is dealt an ask with `outside: true` (0.97.0).
 */
export const wantedSpread = (room, event, { anew = false, supportOf } = {}) => wantsFor(room, event, wishOf(event), { anew, supportOf });

// ─── A topic can be liked too ───────────────────────────────────────────────

// The keys that make a pattern narrower than its subject. "Big creatures" is
// not a love of creatures, and a hate of wins nobody can block is not a hate
// of winning.
const NARROWING_KEYS = Object.freeze(['text', 'maxMv', 'minMv', 'minPower']);

const aboutSubject = (pattern, subject) => (
  (Boolean(pattern.role) && pattern.role === subject.role)
  || (Boolean(pattern.theme) && pattern.theme === subject.theme)
  || (Boolean(pattern.tribe) && pattern.tribe === subject.tribe)
  // The land row is the one job that is also a card type.
  || (Boolean(pattern.type) && (pattern.type === subject.type || (pattern.type === 'land' && subject.role === 'land')))
);

const aboutTopic = (pattern, topic) => isObject(pattern)
  && !NARROWING_KEYS.some(key => pattern[key] !== undefined && pattern[key] !== null)
  && topic.subjects.some(subject => aboutSubject(pattern, subject));

// Compounded, as a score compounds them: two loves do not make a thing loved twice over.
const pullOf = (patterns, topic) => 1 - listOf(patterns).reduce((left, pattern) => (aboutTopic(pattern, topic) ? left * (1 - unit(pattern.weight, 0)) : left), 1);

// What a guest makes of a subject rather than a card, on a score's own scale
// and in a score's own proportions: what they love and hate, their colours
// against the colours named, and their lean toward deep cuts when deep cuts
// are what is being asked for.
const regardFor = (taste, topic) => {
  const own = listOf(taste?.colors);
  let colour = 0;
  if (topic.colours && own.length) {
    const share = own.filter(one => topic.colours.includes(one)).length / own.length;
    colour = share - TASTE_WEIGHTS.offColour * (1 - share);
  }
  const lean = topic.deep ? 2 * unit(taste?.deepCut, 0.5) - 1 : 0;
  return rounded(clamp(
    TASTE_WEIGHTS.fondness * (pullOf(taste?.loves, topic) - pullOf(taste?.hates, topic))
      + TASTE_WEIGHTS.colour * colour
      + TASTE_WEIGHTS.depth * lean,
    -1, 1
  ));
};

const topicOf = ({ subjects = [], colours = null, deep = false }) => {
  const named = subjects
    .map(subject => Object.fromEntries(Object.entries(subject).filter(([, value]) => typeof value === 'string' && value)))
    .filter(subject => Object.keys(subject).length);
  return named.length || colours || deep ? { subjects: named, colours, deep } : null;
};

const askSubject = (ask) => (isObject(ask)
  ? {
    role: ROLES.includes(ask.role) ? ask.role : '',
    theme: themeByKey(ask.theme)?.key || '',
    tribe: tribeWord(ask.tribe),
    type: typeof ask.type === 'string' ? ask.type.trim().toLowerCase() : ''
  }
  : {});

// What a set of rules is about, as far as a taste can have a view on it. A
// budget, a rarity cap and a banned list are nobody's favourite thing and
// nobody's grievance.
const rulesTopic = (rules, more = {}) => {
  const subjects = [...listOf(more.subjects)];
  let colours = null;
  let deep = more.deep === true;
  for (const rule of rules) {
    if (rule.kind === 'theme') subjects.push({ theme: rule.params.key });
    if (rule.kind === 'tribe') subjects.push({ tribe: rule.params.type });
    if (rule.kind === 'colors') colours = rule.params.identity;
    if (rule.kind === 'deepCuts') deep = true;
  }
  return topicOf({ subjects, colours, deep });
};

// ─── One event, as the table sees it ────────────────────────────────────────

const CARD_EVENTS = new Set(['flip', 'crown', 'add', 'cut']);
const PULL_EVENTS = new Set(['flip', 'pack']);

const idsOf = (event) => [...new Set([event?.cardId, ...listOf(event?.cardIds)].filter(id => typeof id === 'string' && id))];

// The pack a 'pack' event is about: the one it names, else the newest one
// that holds every card it lists, else the newest one there is.
const packOf = (room, event, ids) => {
  const packs = listOf(room?.packs).filter(isObject);
  if (typeof event?.packId === 'string' && event.packId) return packs.find(pack => pack.id === event.packId) || null;
  if (!ids.length) return packs[packs.length - 1] || null;
  const holds = (pack) => ids.every(id => listOf(pack.slots).some(slot => slot?.cardId === id));
  for (let i = packs.length - 1; i >= 0; i -= 1) if (holds(packs[i])) return packs[i];
  return null;
};

const turnedOver = (pack) => {
  const slots = listOf(pack.slots);
  return slots.slice(0, Number.isFinite(pack.revealed) ? Math.max(0, pack.revealed) : slots.length);
};

// The dearest card in view, when it is dear enough to stop the table.
const bigPullOf = (cards) => {
  let best = null;
  for (const card of cards) {
    const usd = priceOf(card);
    if (usd !== null && usd >= BIG_PULL_USD && (!best || usd > best.usd)) best = { cardId: card.id, usd };
  }
  return best;
};

// Everything about an event that is the same for every guest: the cards it
// puts in view, the topic it raises, whether it is worth a line, and what it
// wants dealt.
const viewOf = (room, event, supportOf) => {
  const kind = BEAT_EVENTS.includes(event?.kind) ? event.kind : '';
  const wish = wishOf(event);
  const view = {
    kind, ids: [], cards: [], topic: null, bigPull: null,
    speaks: SPEAKING_EVENTS.includes(kind),
    wants: wantsFor(room, event, wish, { supportOf }),
    to: typeof event?.to === 'string' ? event.to.trim() : '',
    text: kind === 'message' && typeof event.text === 'string' ? event.text : ''
  };
  const find = cardFinder(room);

  if (kind === 'pack') {
    const listed = idsOf(event);
    const pack = packOf(room, event, listed);
    view.ids = listed.length ? listed : listOf(pack && turnedOver(pack)).map(slot => slot?.cardId).filter(id => typeof id === 'string' && id);
    // A pack is spoken about once, when its last card has been turned. Cards
    // listed with no pack behind them are taken at the caller's word.
    view.speaks = view.ids.length > 0 && (!pack || turnedOver(pack).length >= listOf(pack.slots).length);
  } else if (CARD_EVENTS.has(kind)) {
    view.ids = idsOf(event);
  } else if (kind === 'finish') {
    view.cards = deckCardsOf(room).map(seat => seat.card).filter(Boolean);
  } else if (kind === 'brief') {
    view.topic = rulesTopic(normalizeConstraints(room?.brief?.constraints));
  } else if (kind === 'ask') {
    view.topic = topicOf({ subjects: [askSubject(roleAsk(room, event.role, supportOf))] });
  } else if (kind === 'message') {
    view.topic = rulesTopic(wish.constraints, { subjects: [askSubject(wish.ask)], deep: wish.weirder });
  }

  if (view.ids.length) view.cards = view.ids.map(find);
  if (PULL_EVENTS.has(kind)) view.bigPull = bigPullOf(view.cards.filter(Boolean));
  return view;
};

// How a guest is taking the table as it stands, for an event that gives them
// nothing new to look at: their view of the cards still lying on it.
const standingMood = (room, taste) => moodFor(liveSpread(room).map(slot => scoreCard(slot.card, taste, room)));

const LIKES = new Set(['love', 'want']);

// One guest's look at one event: `{ cardId, feeling, mood, match }`. `match`
// is how much the event is THEIR kind of thing, on a score's scale, or null
// when it is nobody's in particular — what the choice of a lead reads.
const lookAt = (view, room, taste) => {
  if (view.ids.length) {
    // A card the room holds no record of scores nothing: a shrug.
    const scores = view.cards.map(card => scoreCard(card, taste, room));
    if (view.kind === 'cut') {
      // What they make of LOSING it: the card they liked best is the one they
      // mind, and a card they never wanted is no loss at all.
      const most = scores.indexOf(Math.max(...scores));
      const lost = scores.map(score => rounded(-score));
      return { cardId: view.ids[most], feeling: feelingFor(lost[most]), mood: moodFor(lost), match: null };
    }
    if (view.bigPull) {
      const own = scores[view.ids.indexOf(view.bigPull.cardId)];
      const liked = LIKES.has(feelingFor(own));
      // Money on the table is a good moment even for a guest who would never
      // play the card: they are entertained, not converted.
      return { cardId: view.bigPull.cardId, feeling: liked ? 'love' : 'want', mood: liked ? 'keen' : 'amused', match: Math.max(...scores) };
    }
    const best = scores.indexOf(Math.max(...scores));
    return { cardId: view.ids[best], feeling: feelingFor(scores[best]), mood: moodFor(scores), match: scores[best] };
  }
  if (view.kind === 'finish') {
    // The verdict's mood is the whole deck's doing, by taste alone: what the
    // deck still needs is beside the point once it is finished.
    return { cardId: null, feeling: null, mood: moodFor(view.cards.map(card => scoreCard(card, taste))), match: null };
  }
  if (view.topic) {
    const regard = regardFor(taste, view.topic);
    const moved = feelingFor(regard) !== 'meh';
    return { cardId: null, feeling: null, mood: moved ? moodFor(regard) : standingMood(room, taste), match: regard };
  }
  return { cardId: null, feeling: null, mood: standingMood(room, taste), match: null };
};

const reactionOf = (seat, look) => ({ guestId: seat.id, cardId: look.cardId, feeling: look.feeling, mood: look.mood });

/**
 * How one guest takes one event, from their taste alone: `{ cardId, feeling,
 * mood }` — the same answer `planBeat` gives for them. `persona` is a persona
 * record or a built-in's id. `cardId` and `feeling` are null for an event
 * that puts no card in view.
 */
export const guestReaction = (room, event, persona) => {
  const look = lookAt(viewOf(room, event), room, tasteOf(persona));
  return { cardId: look.cardId, feeling: look.feeling, mood: look.mood };
};

// Who answers: the guest the player named, else the guest whose kind of
// thing this is, else whoever has been quiet longest. Never a muted guest.
const leadOf = (room, view, seats, looks) => {
  const able = seats.filter(seat => !seat.muted);
  if (!able.length) return null;
  const to = view.to.replace(/^@/, '').toLowerCase();
  const addressed = to ? able.find(seat => seat.id === view.to || seat.id.toLowerCase() === to || seat.short.toLowerCase() === to) : null;
  if (addressed) return addressed.id;
  const named = namedIn(able, view.text)[0];
  if (named) return named;

  const quietest = (among) => among
    .map(seat => ({ seat, at: lastSpokeAt(room, seat.id) }))
    .reduce((first, next) => (next.at < first.at ? next : first)).seat.id;
  const matches = able.map(seat => looks.get(seat.id).match).filter(match => match !== null);
  const best = matches.length ? Math.max(...matches) : null;
  // A match has to be something they would at least want. Three shrugs are
  // not a contest, and the turn then goes round instead.
  if (best !== null && best >= FEELING_AT.want) return quietest(able.filter(seat => looks.get(seat.id).match === best));
  return quietest(able);
};

/**
 * The plan for one beat: `{ speaks, lead, wantsSpread, reactions, bigPull }`.
 *
 * `event` is `{ kind, text?, to?, cardId?, cardIds?, role?, packId? }` with a
 * kind from `BEAT_EVENTS`. `reactions` has one `{ guestId, cardId, feeling,
 * mood }` for every guest at the table, whatever the event. `speaks` is true
 * only for the kinds in `SPEAKING_EVENTS` — a pack only once it is fully
 * turned over — and only when there is somebody to speak. `lead` is the guest
 * named (`to`, or `@Name` or a bare short name in the text), else the best
 * taste match for what is in view, else the guest who spoke least recently;
 * never a guest in `muted`, and never one whose persona `personas` does not
 * hold. `wantsSpread` is the ask to deal before the lead answers, or null
 * (`wantedSpread`; `supportOf` is handed on to it). `bigPull` names a turned
 * card worth `BIG_PULL_USD` or more: every guest's feeling for it is at least
 * 'want', and 'love' from one who likes it anyway.
 */
export const planBeat = (room, event, { personas, muted, supportOf } = {}) => {
  const seats = seatsOf(room, { personas, muted });
  const view = viewOf(room, event, supportOf);
  const looks = new Map(seats.map(seat => [seat.id, lookAt(view, room, seat.taste)]));
  const lead = view.speaks ? leadOf(room, view, seats, looks) : null;
  return {
    speaks: lead !== null,
    lead,
    // Dealt whether or not anybody can speak: the cards are for the player.
    wantsSpread: view.wants,
    reactions: seats.map(seat => reactionOf(seat, looks.get(seat.id))),
    bigPull: view.bigPull
  };
};

// ─── The aside ──────────────────────────────────────────────────────────────

const isGuestLine = (line) => isObject(line) && typeof line.from === 'string' && line.from !== 'player' && line.from !== 'notice';

// Whether the table has heard an aside too lately for another. The cooldown
// is counted in beats somebody SPOKE on, read off the transcript: a pack
// turned over one card at a time is fifteen beats in which nobody said a
// word, and those must not run the clock down. An aside on this very beat
// has no beats after it at all, so a beat never gets two.
const asideCoolingDown = (room) => {
  const now = Number.isFinite(room?.beat) ? room.beat : 0;
  const lines = listOf(room?.transcript).filter(isGuestLine);
  const asides = lines.filter(line => line.kind === 'aside' && Number.isFinite(line.beat)).map(line => line.beat);
  if (!asides.length) return false;
  const last = Math.max(...asides);
  const since = new Set(lines.filter(line => line.kind === 'say' && line.beat > last && line.beat < now).map(line => line.beat));
  return since.size < ASIDE_COOLDOWN_BEATS;
};

const HELD_UP = new Set(['add', 'crown']);
const isOpen = (offer) => offer.status === undefined || offer.status === 'open';

/**
 * The guest who mutters an aside at the lead's offers, or null. It goes to
 * the other guest who likes the lead's first open offer of a card least — at
 * least `ASIDE_GAP` less than the lead does, and little enough to cross it —
 * and to nobody while an aside is still cooling down (`ASIDE_COOLDOWN_BEATS`).
 * Options as `planBeat`, and `cards` for records the room has not learnt yet.
 */
export const pickAside = (room, leadId, offers, { personas, muted, cards } = {}) => {
  const seats = seatsOf(room, { personas, muted });
  const lead = seats.find(seat => seat.id === leadId);
  if (!lead || asideCoolingDown(room)) return null;
  const find = cardFinder(room, cards);
  const offer = listOf(offers).find(one => isObject(one) && HELD_UP.has(one.kind) && isOpen(one) && find(one.cardId));
  if (!offer) return null;
  const card = find(offer.cardId);
  const leadScore = scoreCard(card, lead.taste, room);
  let pick = null;
  for (const seat of seats) {
    if (seat.id === leadId || seat.muted) continue;
    const score = scoreCard(card, seat.taste, room);
    const gap = tasteGap(card, lead.taste, seat.taste, room);
    if (score >= leadScore || score >= FEELING_AT.want || gap < ASIDE_GAP) continue;
    if (!pick || gap > pick.gap) pick = { id: seat.id, gap };
  }
  return pick ? pick.id : null;
};

// ─── Ticks and crosses ──────────────────────────────────────────────────────

// What a single rule is about, for a guest asked whether they would have it.
const ruleTopic = (rule) => {
  const clean = normalizeConstraint(rule);
  return clean ? rulesTopic([clean]) : null;
};

/**
 * Every OTHER guest's tick or cross on an offer, by guest id, from their
 * taste: 'yes' to adding or crowning a card they want, to cutting one they do
 * not, and to a rule they lean toward at all — a theme they love, their own
 * colours, deep cuts for a guest who hunts them; 'no' to the opposite. Where
 * a taste has no view — a name for the deck, a price cap — a guest goes along
 * with the table or does not as their `deferent` says, so the same two guests
 * are the ones who argue. Options as `planBeat`, and `cards` for records the
 * room has not learnt yet.
 */
export const localVotes = (room, offer, { personas, muted, cards } = {}) => {
  const votes = {};
  if (!isObject(offer)) return votes;
  const find = cardFinder(room, cards);
  const card = typeof offer.cardId === 'string' ? find(offer.cardId) : null;
  const topic = offer.kind === 'rule' ? ruleTopic(offer.rule) : null;
  for (const seat of seatsOf(room, { personas, muted })) {
    if (seat.id === offer.by) continue;
    let verdict = null;
    if (card && (HELD_UP.has(offer.kind) || offer.kind === 'cut')) {
      const wanted = scoreCard(card, seat.taste, room) >= FEELING_AT.want;
      verdict = offer.kind === 'cut' ? !wanted : wanted;
    } else if (topic) {
      // A vote is a yes or a no, so the faintest leaning settles it: a rule
      // in their own colours gets a tick it would never get a line for.
      const regard = regardFor(seat.taste, topic);
      if (regard !== 0) verdict = regard > 0;
    }
    if (verdict === null) verdict = unit(seat.taste.deferent, 0.5) >= 0.5;
    votes[seat.id] = verdict ? 'yes' : 'no';
  }
  return votes;
};

// ─── The pacer ──────────────────────────────────────────────────────────────

// A clock's answer as milliseconds, whatever the clock hands back: a number,
// a Date, or the ISO text the room stamps its own records with.
const millis = (value) => {
  const n = typeof value === 'string' ? Date.parse(value) : value instanceof Date ? value.getTime() : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

/**
 * Spaces the room's model calls out once a provider has asked it to slow
 * down. `{ waitMs, noteCall, noteRateLimit, tight }`: `waitMs()` is how long
 * to wait before the next call — 0 until the first rate limit, and after it
 * whatever is left of `PACED_GAP_MS` since the last call; `tight()` is true
 * while the room is paced, which is when it stops spending calls on asides.
 * `provider` is the provider's name, or a function that reads it afresh;
 * 'custom' — the player's own server — is never paced. `now` is the clock.
 */
export const createPacer = ({ provider, now } = {}) => {
  let limited = false;
  let lastAt = null;
  const clock = () => millis(typeof now === 'function' ? now() : now);
  const paced = () => {
    if (!limited) return false;
    try {
      return (typeof provider === 'function' ? provider() : provider) !== 'custom';
    } catch {
      return true;
    }
  };
  // The later of the two marks: a refusal that comes back late still starts
  // the wait from when it was heard.
  const stamp = () => {
    const at = clock();
    if (at !== null && (lastAt === null || at > lastAt)) lastAt = at;
  };
  return {
    waitMs: () => {
      const at = clock();
      if (!paced() || lastAt === null || at === null) return 0;
      return clamp(PACED_GAP_MS - (at - lastAt), 0, PACED_GAP_MS);
    },
    noteCall: stamp,
    noteRateLimit: () => {
      limited = true;
      stamp();
    },
    tight: paced
  };
};
