// src/services/hangoutTools.js — what a planeswalker is dealt, and the one
// thing it may look up (0.96.0).
//
// THE PROBLEM THIS SOLVES. Ask a language model for "ten good ramp cards under
// a dollar in black-green" and it answers from memory. Most of the names are
// real. One is from another game, one costs forty dollars and one is blue —
// and each of those reaches the player as a recommendation, in a friend's
// voice, about a card the room then has to refuse. Checking the names
// afterwards does not fix that; it only turns a wrong answer into a refusal.
//
// So a guest at Brew Night is never asked to remember cards. Before a model
// is called the app DEALS: it searches the whole Commander pool inside the
// brief, puts every card it finds through the room's own gate, and lays a
// dozen of them on the table with a ref beside each — c1, c2, c3. The guest
// chooses by ref. A ref cannot be misspelt into a different card, and a card
// that is on the table has already been let in. (A guest may still name a
// card nobody dealt; `hangoutAi.js` looks the name up and puts it through the
// same gate. The spread is a starting point, not a fence.)
//
// Five choices shape the dealing:
//
//   * THE SPREAD IS ALREADY ADMITTED. Every card dealt has passed
//     `admitCard` as a guest's offer would, is not in the deck, was not
//     passed on by the player and is not already on offer. A guest that picks
//     from the table cannot be refused for it, so a refusal means something:
//     the guest went off the table and the brief said no.
//   * NINE AND THREE. A spread is nine solid cards — the most played that
//     answer the ask — and three fresh ones from past the line where "every
//     deck runs this" stops. The fresh cards are marked, because a model
//     shown twelve cards in order of popularity picks the first six every
//     time. The top third of the solid cards is always dealt and the rest are
//     drawn from the cards behind them, so asking twice is worth doing and
//     the best answer is still always there.
//   * SEASONED, NOT REPLACED. Once a commander is crowned, a question about
//     the deck's theme is answered better by the decks that commander already
//     leads than by any search. Up to six of the nine then come from EDHREC's
//     synergy list — by name, through the same gate. EDHREC is an unofficial
//     endpoint and may not answer; the spread is dealt either way.
//   * THE TABLE NEVER GOES BARE. If Scryfall is not answering, the spread is
//     dealt from the cards the room has already opened, and says so. Under
//     the "only what we opened" rule it is dealt from them anyway, because
//     nothing else could be let in.
//   * ONE LINE A CARD. `cardLine` is how a card is shown to a model: its
//     name, cost, type, rarity, price, play rank, how much of it the rules
//     engine runs, and the start of its text — the facts a pick is argued
//     from, in under two hundred characters. An unknown fact is printed as
//     unknown ("$?", "#?", "engine:?"): a model that is shown a blank fills
//     it in.
//
// RULE 0 (0.97.0). A table that plays Rule 0 lets in cards Commander's own
// list keeps out, by the player's leave. A guest may ASK to see them — an ask
// with `outside: true` — and only those are then dealt; every other ask is
// dealt from the legal list as it always was, so a guest's ordinary search,
// and its "somebody to lead" deal, never turns into "every card there is".
// Where the search looks is chosen here, from the room's switch: the ask
// only asks, and with the switch off an outside ask is an ordinary search.
// A card outside the list is marked on its line (`rule0: …`), so a model
// knows the table has to agree to it. With the switch off nothing about a
// deal, a search or a line moves.
//
// ONE READ TOOL. A guest that wants different cards does not write a search.
// It says what it wants in plain fields — a role, a type, a few words, a
// tribe — and `runReadTool` deals a short second spread for it, with refs
// that carry on from the first. `buildSearchQuery` is still the only place
// search syntax is written.
//
// NEVER THROWS. The dealing functions resolve a value whatever the network
// does; what is injected (`searchCatalogue`, `resolveNames`,
// `fetchCommanderPage`, `supportOf`, `rng`, `id`) may fail, hang up or be
// missing, and the answer is then a smaller spread or none. Nothing here
// reads a clock or calls `Math.random()`: the draw is the caller's `rng`, or
// one seeded from the room, so the same room at the same beat is dealt the
// same cards.

import { ROLES } from './hangoutTypes';
import { isBasicLand, isLand, priceOf } from './cardCatalogue';
import { buildSearchQuery, matchesTheme, matchesTribe, roleOf, sanitizeQueryText, themeByKey, tribeWord } from './cardQuery';
import {
  admitCard, chipFor, commanderOf, constraintClauses, deckCardsOf, normalizeConstraints, outsideFormat, ruleZeroOn, themeGoalOf
} from './hangoutConstraints';
import { FRESH_RANK } from './deckRules';
import { synergyNames } from './edhrec';
import { supportTag } from './engineSupport';
import { mulberry32, seedFrom } from './packCollation';

// ─── The numbers ────────────────────────────────────────────────────────────

/**
 * How a spread is made up: `solid` most-played cards and `fresh` ones from
 * past the fresh line; at most `season` of the solid ones from EDHREC's
 * synergy list (of the `synergy` names asked for); `refs` cards at most from
 * a pack; and the shorter spread a guest's own search adds.
 */
export const SPREAD_LIMITS = Object.freeze({
  solid: 9, fresh: 3, season: 6, synergy: 40, refs: 15, searchSolid: 6, searchFresh: 2
});

/** How much of a card's rules text one line shows. */
export const CARD_LINE_TEXT = 90;

// A page of a Scryfall search.
const PAGE_SIZE = 175;

// Roughly how many cards EDHREC ranks. It is only ever used to guess which
// page of a search holds the cards past a given rank, so "roughly" is enough:
// a wrong guess deals fewer fresh cards, never a wrong one.
const RANKED_POOL = 30000;

// How far behind the cards always dealt the rest are drawn from, as a
// multiple of how many are wanted. The fresh cards have no fixed head: there
// is no "best" card nobody plays, and variety is the point of them.
const SOLID_REACH = 3;
const FRESH_REACH = 5;

// What a deck is built from. A sticker sheet is Commander-legal, has no play
// rank and costs twenty cents, which makes it a perfect "fresh pick" to
// everything but a person.
const DECK_CARD = /\b(?:Artifact|Battle|Creature|Enchantment|Instant|Kindred|Land|Planeswalker|Sorcery|Tribal)\b/;

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

// Singleton is counted on the oracle id, so "the same card" is too.
const keyOf = (card) => card?.oracleId || card?.id || '';

// A card id can be any string a save file held, "constructor" included.
const cardAt = (room, id) => (typeof id === 'string' && id && isObject(room?.cards) && Object.hasOwn(room.cards, id)
  ? room.cards[id] || null
  : null);

const beatOf = (room) => (Number.isFinite(room?.beat) ? room.beat : 0);

// An id arrives as the caller's generator or as the id itself; with neither,
// one is made from what the spread is, so the same deal has the same id.
const idFrom = (id, fallback) => {
  if (typeof id === 'function') {
    try {
      const made = id();
      if (typeof made === 'string' && made) return made;
    } catch { /* the fallback below is as good an id as any */ }
  }
  return typeof id === 'string' && id ? id : fallback;
};

const uniqueByKey = (cards) => {
  const seen = new Set();
  return cards.filter(card => {
    const key = keyOf(card);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const mostPlayedFirst = (a, b) => (a.edhrecRank ?? Infinity) - (b.edhrecRank ?? Infinity)
  || (String(a.name) < String(b.name) ? -1 : String(a.name) > String(b.name) ? 1 : 0);

// ─── Fresh ──────────────────────────────────────────────────────────────────

/**
 * The rank past which a card counts as fresh in this room: `FRESH_RANK`, or
 * further out once the player has asked the table to get weirder.
 */
export const freshFloorOf = (room) => {
  const floor = Number(room?.steer?.rankFloor);
  return Math.max(FRESH_RANK, Number.isFinite(floor) ? floor : 0);
};

/**
 * Whether a card is a fresh pick here: ranked past the room's fresh line, or
 * unranked because nobody plays it. A card with no rank because its record
 * never carried one (read back from the match cache) or because nobody MAY
 * play it is not fresh, it is unknown; and a basic land is never a discovery.
 */
export const isFreshCard = (card, room) => {
  if (!isObject(card) || isBasicLand(card)) return false;
  if (Number.isFinite(card.edhrecRank)) return card.edhrecRank > freshFloorOf(room);
  return card.known?.rank === true && card.legalCommander === 'legal';
};

// ─── One line a card ────────────────────────────────────────────────────────

const RARITY_LETTER = Object.freeze({ common: 'C', uncommon: 'U', rare: 'R', mythic: 'M', special: 'S', bonus: 'B' });

// A `supportOf` that is missing, or throws, has told us nothing.
const supportFor = (card, supportOf) => {
  if (typeof supportOf !== 'function') return null;
  try { return supportOf(card) ?? null; } catch { return null; }
};

// Only at a Rule 0 table: with the switch off a banned card in a pack is shown
// as it always was, and the gate refuses it when it is picked.
const outsideMark = (card, room) => {
  const outside = ruleZeroOn(room) ? outsideFormat(card) : null;
  return outside ? [`rule0: ${outside.short}`] : [];
};

const textShown = (card) => {
  const text = oneLine(card.rulesText);
  // A card with nothing printed on it says so: a blank is an invitation.
  if (!text) return '(no rules text)';
  return text.length <= CARD_LINE_TEXT ? text : `${text.slice(0, CARD_LINE_TEXT - 1).trimEnd()}…`;
};

/**
 * A card as one line of a prompt:
 * `c3 | Blood Artist {1}{B} | Creature — Vampire | U | $3.59 | #140 | engine:full | Whenever…`
 * — ref, name and cost, type line, rarity letter, price, play rank, engine
 * support, the first ninety characters of the front face's text. A fresh card's
 * ref carries a trailing `~` (`fresh` says so; left out, the room's own fresh
 * line decides). An unknown price is `$?`, an unknown rank `#?`, an unmeasured
 * card `engine:?`. Without a `ref` the line starts at the name.
 *
 * At a table that plays Rule 0, a card outside Commander's list carries one
 * more fact, just before its text: `rule0: banned in Commander` (the gate's
 * own short words for why). It sits before the text, not after it, because a
 * prompt short of room drops a line's text from its last separator on, and
 * the one fact a model must not miss is that this card needs the table's
 * leave (0.97.0). Every other line is exactly what it was.
 */
export const cardLine = (card, room, { ref, supportOf, fresh } = {}) => {
  if (!isObject(card)) return '';
  const marked = fresh === undefined ? isFreshCard(card, room) : fresh === true;
  const price = priceOf(card);
  const tag = typeof ref === 'string' && ref ? [`${ref}${marked ? '~' : ''}`] : [];
  return [
    ...tag,
    [oneLine(card.name), oneLine(card.manaCost)].filter(Boolean).join(' '),
    oneLine(card.typeLine) || '?',
    RARITY_LETTER[card.rarity] || '?',
    price === null ? '$?' : `$${price.toFixed(2)}`,
    Number.isFinite(card.edhrecRank) ? `#${card.edhrecRank}` : '#?',
    supportTag(supportFor(card, supportOf)),
    ...outsideMark(card, room),
    textShown(card)
  ].join(' | ');
};

// ─── A pack as a spread ─────────────────────────────────────────────────────

/**
 * A revealed pack as the spread a guest chooses from: its cards as c1…cN in
 * the order they were turned, fifteen at most. Nothing is filtered — the
 * table saw every card, so a guest may talk about every card, and one the
 * brief would refuse is refused when it is picked.
 */
export const spreadFromPack = (room, pack, { id } = {}) => {
  const seen = new Set();
  const cards = [];
  for (const slot of listOf(pack?.slots)) {
    const card = cardAt(room, slot?.cardId);
    // A slot whose card the room holds no record of cannot be shown, and a
    // card cannot be on the table under two refs.
    if (!card || seen.has(card.id)) continue;
    seen.add(card.id);
    cards.push({ ref: `c${cards.length + 1}`, cardId: card.id, fresh: isFreshCard(card, room) });
    if (cards.length === SPREAD_LIMITS.refs) break;
  }
  const packId = typeof pack?.id === 'string' && pack.id ? pack.id : 'pack';
  return { id: idFrom(id, `spread-${beatOf(room)}-${packId}`), beat: beatOf(room), ask: null, cards, source: 'pack' };
};

// ─── What was asked for ─────────────────────────────────────────────────────

// The other words people use for a row of the skeleton.
const ROLE_SAID = Object.freeze({
  lands: 'land', 'mana base': 'land', 'mana rocks': 'ramp', rocks: 'ramp', acceleration: 'ramp',
  'card draw': 'draw', 'card advantage': 'draw', cards: 'draw',
  interaction: 'removal', answers: 'removal', 'spot removal': 'removal',
  wipes: 'wipe', 'board wipe': 'wipe', 'board wipes': 'wipe', sweeper: 'wipe', sweepers: 'wipe', wrath: 'wipe',
  wincon: 'win', wincons: 'win', 'win condition': 'win', 'win conditions': 'win', finisher: 'win', finishers: 'win',
  synergy: 'theme', 'on theme': 'theme'
});

const roleSaid = (value) => {
  const word = typeof value === 'string' ? oneLine(value).toLowerCase() : '';
  if (!word) return null;
  const role = Object.hasOwn(ROLE_SAID, word) ? ROLE_SAID[word] : word;
  // "Other" is the row for cards with no job: nothing can be searched for it.
  return ROLES.includes(role) && role !== 'other' ? role : null;
};

// Card types as plain lower-case words, three at most: what `t:` is given.
const typeSaid = (value) => (typeof value === 'string'
  ? value.toLowerCase().split(/[^a-z-]+/).map(word => word.replace(/^-+|-+$/g, ''))
    .filter(word => word.length >= 3 && word.length <= 20).slice(0, 3).join(' ')
  : '');

const priceSaid = (value) => {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.replace(/[$,\s]/g, '')) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

/**
 * An ask made safe to deal from, whoever wrote it — the player, the scripted
 * partner or a model: `{ role?, theme?, tribe?, type?, text?, maxUsd?, deep?,
 * commander?, lands?, outside? }` with every field read, cleaned and left out
 * when it says nothing. Anything that is not an ask is the empty ask, which
 * means "something for this deck".
 *
 * `outside: true` asks for the cards Commander's own list keeps out (0.97.0).
 * It is a REQUEST: whether it is honoured is the room's Rule 0 switch, read
 * where the dealing is done (`askIn`), never anything the ask says.
 */
export const normalizeAsk = (raw) => {
  const given = isObject(raw) ? raw : {};
  const ask = {};
  const role = roleSaid(given.role);
  if (role) ask.role = role;
  const theme = themeByKey(given.theme);
  if (theme) ask.theme = theme.key;
  const tribe = tribeWord(given.tribe);
  if (tribe) ask.tribe = tribe;
  const type = typeSaid(given.type);
  if (type) ask.type = type;
  const text = sanitizeQueryText(given.text);
  if (text) ask.text = text;
  const maxUsd = priceSaid(given.maxUsd);
  if (maxUsd !== null) ask.maxUsd = maxUsd;
  if (given.deep === true || given.deep === 'true') ask.deep = true;
  if (given.commander === true) ask.commander = true;
  if (given.lands === true) ask.lands = true;
  if (given.outside === true || given.outside === 'true') ask.outside = true;
  return ask;
};

/**
 * The ask the room will actually deal for: as asked, except that `outside`
 * is left out at a table that does not play Rule 0 — there it is an ordinary
 * search, and the spread does not claim to be anything else (0.97.0).
 */
export const askIn = (room, raw) => {
  const { outside, ...rest } = normalizeAsk(raw);
  return outside && ruleZeroOn(room) ? { ...rest, outside } : rest;
};

// Whether an ask looks past the legal list: asked for, and allowed.
const looksOutside = (room, ask) => ask?.outside === true && ruleZeroOn(room);

const ROLE_WORDS = Object.freeze({
  land: 'lands', ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipes',
  theme: 'cards on theme', win: 'ways to win'
});

/**
 * An ask in the words a person would use for it — "card draw, instant, deep
 * cuts" — for the line that reports a search and the heading over a spread.
 */
export const describeAsk = (raw) => {
  const ask = normalizeAsk(raw);
  const parts = [
    ask.commander ? 'commanders' : '',
    ask.role ? ROLE_WORDS[ask.role] : '',
    ask.theme ? themeByKey(ask.theme).label.toLowerCase() : '',
    ask.tribe ? `${ask.tribe} tribe` : '',
    ask.type || '',
    ask.text ? `"${ask.text}"` : '',
    ask.maxUsd !== undefined ? `under $${ask.maxUsd}` : '',
    ask.deep ? 'deep cuts' : '',
    ask.outside ? 'outside Commander\'s list' : ''
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'anything for the deck';
};

// Whether an ask is about what the deck is ABOUT rather than a job in it.
const isThemeAsk = (ask) => !ask.commander && (!ask.role || ask.role === 'theme');

// Every word a card says, on every face, lower-cased.
const saidBy = (card) => [card.rulesText, card.backRulesText, ...listOf(card.cardFaces).map(face => face?.rulesText)]
  .filter(Boolean).join('\n').toLowerCase();

// An ask applied to a card the app already holds — the same question
// `buildSearchQuery` puts to Scryfall, for the cards no search brought back:
// a name off EDHREC's list, a card from the pool.
const answersAsk = (card, room, ask) => {
  if (ask.role === 'land') {
    if (!isLand(card)) return false;
  } else if (ask.role === 'theme') {
    const goal = themeGoalOf(room);
    if (goal && !goal.counts(card)) return false;
  } else if (ask.role && roleOf(card) !== ask.role) {
    return false;
  }
  if (ask.theme && !matchesTheme(card, ask.theme)) return false;
  if (ask.tribe && !matchesTribe(card, ask.tribe)) return false;
  // Anywhere in the type line, which is how Scryfall's `t:` reads a word.
  if (ask.type && !ask.type.split(' ').every(word => String(card.typeLine || '').toLowerCase().includes(word))) return false;
  if (ask.text && !saidBy(card).includes(ask.text)) return false;
  if (ask.maxUsd !== undefined) {
    const price = priceOf(card);
    // "Under two dollars" cannot be said of a card nobody has a price for.
    if (price === null || price > ask.maxUsd) return false;
  }
  return true;
};

// ─── What may be dealt ──────────────────────────────────────────────────────

// Every card that must not be dealt again, by oracle id: the deck, what the
// player passed on, what they set aside, what is already on offer, and
// whatever is on the table now.
const takenIn = (room, dealt) => {
  const taken = new Set();
  const take = (card) => {
    const key = keyOf(card);
    if (key) taken.add(key);
  };
  for (const seat of deckCardsOf(room)) take(seat.card || { id: seat.cardId });
  for (const oracleId of listOf(room?.steer?.dislikes)) if (typeof oracleId === 'string' && oracleId) taken.add(oracleId);
  for (const benched of listOf(room?.maybe)) take(cardAt(room, benched?.cardId));
  for (const offer of listOf(room?.offers)) {
    if (offer?.status === 'open' && (offer.kind === 'add' || offer.kind === 'crown')) take(cardAt(room, offer.cardId));
  }
  for (const cardId of dealt) take(cardAt(room, cardId) || { id: cardId });
  return taken;
};

// The one test every dealt card passes, wherever it came from.
//
// Rule 0 (0.97.0): an outside ask deals only what the format keeps out, and
// every other ask only what it lets in — the gate admits a Rule 0 card for a
// guest at such a table, but a guest that asked for removal did not ask for
// Black Lotus, and a card the table must agree to is held up because it was
// asked for, not slipped in among the staples. "Deep" is not held against
// an outside ask: a card nobody may play has no play rank to be past, so
// every Arena-only card would fail it and the spread would come back empty
// for no reason the guest could see. The cards outside the list are few
// enough to be the deep cuts already.
const dealable = (room, ask, taken, supportOf) => (card) => {
  if (!isObject(card) || typeof card.id !== 'string' || !card.id) return false;
  if (!DECK_CARD.test(card.typeLine || '') || taken.has(keyOf(card))) return false;
  // The room hands the basics out itself; one in a spread is a wasted card.
  if (isBasicLand(card) && ask.lands !== true) return false;
  const outside = looksOutside(room, ask);
  // "Deep" is the guest asking for the cards few decks play, and nothing else.
  if (ask.deep === true && !outside && !isFreshCard(card, room)) return false;
  const admit = admitCard(card, room, { source: 'guest', as: ask.commander === true ? 'commander' : 'main', supportOf });
  if (admit.ok !== true) return false;
  // An outside ask is dealt the cards that are there by Rule 0 alone — which
  // for a seat in the ninety-nine is a card the list keeps out, and for
  // somebody to lead is also a planeswalker the list lets in and the rules
  // will not let lead. The gate's own notes say which, for either seat.
  return outside ? Boolean(admit.rule0?.length) : !admit.rule0;
};

// ─── The draw ───────────────────────────────────────────────────────────────

// The caller's random source may be a generator (`() => number`) or the
// factory a controller keeps (`(seed) => generator`). Asked with a seed, the
// first hands back a number and the second a function, which tells them
// apart; with neither, the draw is seeded from the room.
const drawOf = (rng, seed) => {
  if (typeof rng !== 'function') return mulberry32(seed);
  let first;
  try { first = rng(seed); } catch { return mulberry32(seed); }
  if (typeof first === 'function') return first;
  return typeof first === 'number' ? rng : mulberry32(seed);
};

// `n` cards of a list that is already in order of merit: the first `head` as
// they stand, the rest drawn from the cards behind them (`reach` times as
// many as are wanted), and all of them handed back in the list's own order.
const drawSome = (list, n, draw, { head = 0, reach = 1 } = {}) => {
  if (n <= 0 || !list.length) return [];
  const kept = Math.min(head, n, list.length);
  const behind = list.slice(kept, kept + (n - kept) * reach).map((card, index) => ({ card, index }));
  const wanted = Math.min(n - kept, behind.length);
  for (let i = 0; i < wanted; i += 1) {
    const roll = Number(draw());
    // A source that hands back 1, or nothing, still deals a card.
    const span = behind.length - i;
    const j = i + Math.min(span - 1, Math.max(0, Math.floor((Number.isFinite(roll) ? roll : 0) * span)));
    [behind[i], behind[j]] = [behind[j], behind[i]];
  }
  return [...list.slice(0, kept), ...behind.slice(0, wanted).sort((a, b) => a.index - b.index).map(one => one.card)];
};

// The spread itself: the seasoning first, then the fresh cards the plan asks
// for, then solid ones up to the total — and, once chosen, the fresh cards
// last, so the refs a guest reads first are the ones it can lean on.
const choose = ({ seasoning, candidates, plan, room, draw }) => {
  const total = plan.solid + plan.fresh;
  const picked = [];
  const held = new Set();
  const take = (cards) => cards.forEach(card => {
    if (held.has(keyOf(card))) return;
    held.add(keyOf(card));
    picked.push(card);
  });
  const fresh = (card) => isFreshCard(card, room);
  const left = () => candidates.filter(card => !held.has(keyOf(card)));

  const season = Math.min(SPREAD_LIMITS.season, plan.solid);
  take(drawSome(seasoning, season, draw, { head: Math.ceil(season / 3), reach: SOLID_REACH }));
  take(drawSome(left().filter(fresh), Math.max(0, plan.fresh - picked.filter(fresh).length), draw, { reach: FRESH_REACH }));
  const solid = total - picked.length;
  take(drawSome(left(), solid, draw, { head: Math.ceil(solid / 3), reach: SOLID_REACH }));
  return [...picked.filter(card => !fresh(card)), ...picked.filter(fresh)];
};

// ─── Asking Scryfall ────────────────────────────────────────────────────────

// The ask as it is put to the search. A question about the deck's theme that
// names none is asked about the brief's own: its tribe or its theme,
// whichever meter is further from full. (Both at once would be asked as
// "and", and a Zombie that is also a sacrifice outlet is a short list.)
const searchAskOf = (room, ask) => {
  const bare = !ask.theme && !ask.tribe && !ask.type && !ask.text;
  if (!isThemeAsk(ask) || !bare) return ask;
  let furthest = null;
  for (const rule of normalizeConstraints(room?.brief?.constraints)) {
    if (rule.kind !== 'tribe' && rule.kind !== 'theme') continue;
    const progress = chipFor(rule, room)?.progress;
    const short = progress && progress.want > 0 ? (progress.want - progress.have) / progress.want : 0;
    if (!furthest || short > furthest.short) furthest = { rule, short };
  }
  if (!furthest) return ask;
  return furthest.rule.kind === 'tribe' ? { ...ask, tribe: furthest.rule.params.type } : { ...ask, theme: furthest.rule.params.key };
};

// Which later page of a search is likeliest to hold cards past a rank. A
// search comes back most played first, so the cards past rank N start about
// N/RANKED_POOL of the way down it. Never the first page — that one is in
// hand — and never past the last.
const deeperPage = (total, floor) => {
  const pages = Math.max(2, Math.ceil((Number.isFinite(total) ? total : 0) / PAGE_SIZE));
  const reached = Math.ceil(((Number.isFinite(total) ? total : 0) * Math.min(1, floor / RANKED_POOL)) / PAGE_SIZE);
  return Math.min(pages, Math.max(2, 1 + reached));
};

// The rank the dealing has to get past to find what it is short of: the
// room's fresh line, or the brief's own "no top N" where that is further out.
const depthWanted = (room) => {
  const rule = normalizeConstraints(room?.brief?.constraints).find(one => one.kind === 'deepCuts');
  return Math.max(freshFloorOf(room), rule ? rule.params.minRank : 0);
};

// Up to three requests: the question, the same question in plain text if a
// tag brought nothing back, and one page from further down when the first
// page did not hold enough — which is every time a brief rules out the top
// thousand, because Scryfall cannot be asked for a play rank.
const searchFor = async (room, ask, deps, fits, plan) => {
  if (typeof deps.searchCatalogue !== 'function') return { ok: false, cancelled: false };
  const options = (page) => ({
    page, order: 'edhrec', unique: 'cards',
    ...(typeof deps.shouldRun === 'function' ? { shouldRun: deps.shouldRun } : {})
  });
  const page = async (query, number) => {
    try {
      const answer = await deps.searchCatalogue(query, options(number));
      return isObject(answer) ? answer : { ok: false };
    } catch {
      return { ok: false };
    }
  };

  const wanted = searchAskOf(room, ask);
  const clauses = constraintClauses(room, { commander: ask.commander === true });
  // Where the search looks is the room's to say (0.97.0): past the legal list
  // only for an outside ask at a Rule 0 table. The identity and the brief's
  // own clauses go into that query just as into any other.
  const pool = looksOutside(room, ask) ? 'outside' : 'legal';
  let query = buildSearchQuery(wanted, clauses, { pool });
  let first = await page(query, 1);
  if (first.ok === true && listOf(first.cards).length === 0) {
    const plain = buildSearchQuery(wanted, clauses, { fallback: true, pool });
    if (plain !== query) {
      query = plain;
      first = await page(query, 1);
    }
  }
  if (first.ok !== true) return { ok: false, cancelled: first.cancelled === true };

  let cards = listOf(first.cards).filter(fits);
  // Cards outside the list mostly have no play rank, so few of them read as
  // fresh; an outside spread is short only of cards, never of fresh ones.
  const freshWanted = pool === 'outside' ? 0 : plan.fresh;
  const short = () => cards.length < plan.solid + plan.fresh || cards.filter(card => isFreshCard(card, room)).length < freshWanted;
  if (first.hasMore === true && short()) {
    const deeper = await page(query, deeperPage(first.total, depthWanted(room)));
    if (deeper.cancelled === true) return { ok: false, cancelled: true };
    // A second page that did not come is not a failure: the first one did.
    if (deeper.ok === true) cards = [...cards, ...listOf(deeper.cards).filter(fits)];
  }
  return { ok: true, cards: uniqueByKey(cards) };
};

// ─── Seasoning from EDHREC ──────────────────────────────────────────────────

// The commander's page: the budget one first when the brief caps a price —
// most of what the plain page lists would only be refused — and the plain
// one when the commander has too few budget decks to have that page.
//
// A commander that was never legal in the format (0.97.0: Rule 0 lets one
// lead) has no page: EDHREC counts decks, and nobody has registered one. It
// is not asked for — the answer is known, and the request is only a refusal
// logged in the player's console.
const pageOf = async (commander, room, deps) => {
  if (commander.legalCommander === 'not_legal') return { ok: false, reason: 'missing' };
  const capped = normalizeConstraints(room?.brief?.constraints).some(rule => rule.kind === 'budget' || rule.kind === 'perCard');
  if (capped) {
    const cheap = await deps.fetchCommanderPage(commander.name, { tier: 'budget' });
    if (cheap?.ok === true || cheap?.reason !== 'missing') return cheap;
  }
  return deps.fetchCommanderPage(commander.name, {});
};

// The cards the commander's own decks play more than their colours do, in
// synergy order, as far as they answer the ask and pass the gate. Empty
// whenever EDHREC or the name lookup has nothing to say: seasoning is a
// bonus, and a spread is dealt without it.
const seasoningFor = async (room, ask, deps, fits) => {
  const commander = commanderOf(room);
  if (!commander || !isThemeAsk(ask)) return [];
  if (typeof deps.fetchCommanderPage !== 'function' || typeof deps.resolveNames !== 'function') return [];
  try {
    const page = await pageOf(commander, room, deps);
    if (page?.ok !== true) return [];
    const names = synergyNames(page, { limit: SPREAD_LIMITS.synergy }).map(entry => entry.name);
    if (!names.length) return [];
    const resolved = await deps.resolveNames(names);
    // In the order asked, which is synergy order — and used as far as it
    // goes even when part of the lookup failed.
    return uniqueByKey(listOf(resolved?.cards).filter(card => fits(card) && answersAsk(card, room, ask)));
  } catch {
    return [];
  }
};

// ─── Dealing ────────────────────────────────────────────────────────────────

const NOTICES = Object.freeze({
  pool: 'Scryfall is not answering, so these are from the cards already opened.',
  bare: 'Scryfall is not answering, and nothing opened so far fits.',
  none: 'The search found nothing that fits the brief.',
  unopened: 'Nothing opened so far fits that.'
});

const spreadOf = (room, ask, cards, source, deps, firstRef) => ({
  id: idFrom(deps.id, `spread-${beatOf(room)}-${source}-${firstRef}`),
  beat: beatOf(room),
  ask: Object.keys(ask).length ? { ...ask } : null,
  cards: cards.map((card, index) => ({ ref: `c${firstRef + index}`, cardId: card.id, fresh: isFreshCard(card, room) })),
  source
});

const nothingDealt = (ok, notice, more = {}) => ({ ok, spread: null, cards: [], notice, ...more });

// The cards the room has opened that answer the ask and pass the gate, most
// played first.
const poolFor = (room, ask, fits) => uniqueByKey(listOf(room?.pool).map(id => cardAt(room, id)).filter(Boolean))
  .filter(card => fits(card) && answersAsk(card, room, ask))
  .sort(mostPlayedFirst);

const deal = async (room, ask, deps, plan) => {
  const draw = drawOf(deps.rng, seedFrom(room?.seed, beatOf(room), 'spread', JSON.stringify(ask), plan.firstRef));
  const fits = dealable(room, ask, takenIn(room, plan.dealt), deps.supportOf);
  const laidOut = (cards, source, notice, more = {}) => ({
    ok: true, spread: spreadOf(room, ask, cards, source, deps, plan.firstRef), cards, notice, ...more
  });

  // Under "only what we opened" nothing else could be let in, so nothing
  // else is looked for: no request, and no notice — it is the rule working.
  const openedOnly = normalizeConstraints(room?.brief?.constraints).some(rule => rule.kind === 'opened');
  if (openedOnly) {
    const cards = choose({ seasoning: [], candidates: poolFor(room, ask, fits), plan, room, draw });
    return cards.length ? laidOut(cards, 'pool', null) : nothingDealt(true, NOTICES.unopened);
  }

  const found = await searchFor(room, ask, deps, fits, plan);
  if (found.cancelled) return nothingDealt(false, null, { cancelled: true });
  if (!found.ok) {
    const cards = choose({ seasoning: [], candidates: poolFor(room, ask, fits), plan, room, draw });
    return cards.length ? laidOut(cards, 'pool', NOTICES.pool, { offline: true }) : nothingDealt(false, NOTICES.bare, { offline: true });
  }

  const seasoning = await seasoningFor(room, ask, deps, fits);
  const cards = choose({ seasoning, candidates: found.cards, plan, room, draw });
  if (!cards.length) return nothingDealt(true, NOTICES.none);
  // Seasoning is drawn first, so whenever there was any, some of it was dealt.
  return laidOut(cards, seasoning.length ? 'edhrec' : 'scryfall', null);
};

/**
 * Deals a spread for an ask: nine solid cards and three fresh ones, every one
 * already let in by the room's gate as a guest's offer, none in the deck,
 * passed on, set aside or on offer.
 *
 * `deps` is `{ searchCatalogue, resolveNames, fetchCommanderPage, supportOf,
 * rng, id }`, each optional (and `shouldRun`, handed to every search).
 * Resolves `{ ok, spread, cards, notice }`: `cards` are the dealt CatCards in
 * ref order, for the room to learn; `notice` is a plain sentence for the
 * table when there is something to say. `ok: true` with no spread means the
 * dealer looked and nothing fits; `ok: false` that it could not look
 * (`offline: true` when Scryfall did not answer, `cancelled: true` when the
 * search was called off). The spread's `source` is 'scryfall', 'edhrec' when
 * the commander's synergy list seasoned it, or 'pool' when it was dealt from
 * the cards already opened.
 */
export const dealSpread = async (room, ask, deps) => {
  try {
    return await deal(room, askIn(room, ask), isObject(deps) ? deps : {}, {
      solid: SPREAD_LIMITS.solid, fresh: SPREAD_LIMITS.fresh, firstRef: 1, dealt: []
    });
  } catch {
    // Nothing above is expected to throw; this is what keeps "never throws"
    // true on the day something does.
    return nothingDealt(false, null);
  }
};

// ─── The read tool ──────────────────────────────────────────────────────────

const toolNamed = (call) => (isObject(call) && typeof call.tool === 'string' ? oneLine(call.tool).toLowerCase().slice(0, 24) : '');

const refNumber = (ref) => Number(String(ref ?? '').match(/^c(\d+)$/)?.[1] ?? 0);

/**
 * Runs a guest's one READ tool — `{ tool: 'search', args }` — and resolves
 * `{ text, spread, cards }`: `text` is what the guest is shown (the cards
 * found, one `cardLine` each, or a plain line saying nothing was), `spread`
 * is the table's spread with the new cards added under refs that carry on
 * from its last, and `cards` are the new CatCards. The spread searched from
 * is `deps.spread`, or the room's. A call that is not a search changes
 * nothing and says so.
 */
export const runReadTool = async (room, call, deps) => {
  const given = isObject(deps) ? deps : {};
  const current = given.spread !== undefined ? given.spread : room?.spread;
  const held = isObject(current) && Array.isArray(current.cards) ? current : null;
  const tool = toolNamed(call);
  if (tool !== 'search') {
    return {
      text: `There is no "${tool || 'unnamed'}" tool to look things up with. Choose from the cards on the table, or name a card.`,
      spread: held, cards: []
    };
  }

  const ask = askIn(room, call.args);
  const said = `search (${describeAsk(ask)})`;
  const onTable = held ? held.cards : [];
  const firstRef = onTable.reduce((most, entry) => Math.max(most, refNumber(entry?.ref)), 0) + 1;
  let found;
  try {
    found = await deal(room, ask, given, {
      solid: SPREAD_LIMITS.searchSolid, fresh: SPREAD_LIMITS.searchFresh, firstRef,
      dealt: onTable.map(entry => entry?.cardId).filter(Boolean)
    });
  } catch {
    found = nothingDealt(false, null);
  }
  if (!found.spread) {
    const why = found.notice || (found.cancelled ? 'The search was called off.' : 'The search could not be run.');
    return { text: `${said} found nothing. ${why}`, spread: held, cards: [] };
  }

  const lines = found.spread.cards.map((entry, index) => cardLine(found.cards[index], room, {
    ref: entry.ref, supportOf: given.supportOf, fresh: entry.fresh
  }));
  const count = lines.length === 1 ? '1 card' : `${lines.length} cards`;
  return {
    text: [`${said} found ${count}:`, ...lines, ...(found.notice ? [found.notice] : [])].join('\n'),
    spread: held ? { ...held, cards: [...held.cards, ...found.spread.cards] } : found.spread,
    cards: found.cards
  };
};
