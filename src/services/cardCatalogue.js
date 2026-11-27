// src/services/cardCatalogue.js — cards as a deckbuilder needs them (0.96.0).
//
// THE PROBLEM THIS SOLVES. `scryfall.js` was written to seat a deck at a
// table: it keeps what the rules engine reads (names, costs, text, faces) and
// drops the rest, and it files every card in the localStorage match cache.
// Brew Night asks different questions of a card — what does it cost, how
// widely is it played, which set is this printing from, is it Commander-legal
// — and it looks at thousands of cards an evening, most of them only once.
// Pouring those through the match cache would overflow it, and that cache
// answers an overflow by deleting every card it holds.
//
// So the room's cards live HERE: a `CatCard` is everything
// `extractCardProperties` keeps (the hover preview and the engine's commander
// checks read it unchanged) plus price, rank, legality, printing and the WebP
// images, held in memory for the session and never written to localStorage.
// What must outlive the session is saved with the room it belongs to.
//
// Scryfall's 2026-10-14 notice: the `small`, `large`, `art_crop` and
// `border_crop` JPEGs stop being served after 2027-01-01, and `normal` is
// renamed `jpeg`. Images are therefore read WebP first (`thumb`, `grid`,
// `display`) with the surviving JPEG as the fallback, under either name.
//
// THE TWO HALVES. The first half of this file is pure: one raw Scryfall
// object in, one record out. The second half is what the room calls, and it
// is the only part that touches the network or holds anything:
//
//   * a REGISTRY of every card the session has seen, by id and by name, so a
//     name a planeswalker types is looked up here before Scryfall is asked;
//   * `searchCatalogue` — one page of a search as CatCards, the last sixty
//     pages kept, because the same question is asked again the moment a
//     second guest wants the same role;
//   * `resolveNames` — exact names, the registry first, then one collection
//     request per 75;
//   * the booster sets and one set's booster pool, for the set packs;
//   * the SHELF — preset cards already in the match cache — for the night
//     Scryfall is not answering.
//
// Every one of them resolves a value and none throws: a failure comes back as
// `{ ok: false, error, … }` with the same fields a success carries, so the
// room can go on dealing from what it already holds. The records handed out
// are the registry's own — treat them as read-only; the arrays around them
// are the caller's to keep.

import { parseDecklist } from './decklist';
import { PRESETS } from './presetDecks';
import {
  extractCardProperties, fetchScryfallCollection, fetchScryfallSets,
  readCachedCard, searchScryfall, warmMatchCache
} from './scryfall';

const priceNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const imagesOf = (uris) => {
  if (!uris) return null;
  const jpeg = uris.jpeg || uris.normal || '';
  return {
    thumb: uris.thumb || uris.small || jpeg,
    grid: uris.grid || jpeg,
    display: uris.display || uris.large || jpeg
  };
};

const NO_IMAGES = Object.freeze({ thumb: '', grid: '', display: '' });

/** The front face's name: what a decklist line carries for a two-faced card. */
export const frontNameOf = (name) => String(name || '').split(' // ')[0].trim();

/**
 * What a card costs for the room's purposes: the plain printing's price, else
 * the foil's, else the etched foil's. Scryfall's `usd<=` matches a card on ANY
 * of the three, so a search under a price cap returns cards whose `usd` is
 * null — reading only `usd` would call those unpriced.
 */
export const priceOf = (card) => card?.usd ?? card?.usdFoil ?? card?.usdEtched ?? null;

/** Whether the card's front face is a land (a spell with a land on its back is not). */
export const isLand = (card) => /\bLand\b/.test(card?.typeLine || '');

/** Whether the card is a basic land, the snow-covered ones and Wastes included. */
export const isBasicLand = (card) => /\bBasic\b/.test(card?.typeLine || '') && isLand(card);

/**
 * A raw Scryfall card object as a CatCard (see hangoutTypes.js). Pure: the
 * same object in, the same record out, nothing fetched and nothing stored.
 */
export const catalogueCard = (raw) => {
  const base = extractCardProperties(raw);
  const faces = raw.card_faces || [];
  const front = imagesOf(raw.image_uris) || imagesOf(faces[0]?.image_uris) || NO_IMAGES;
  const back = raw.image_uris ? null : imagesOf(faces[1]?.image_uris);
  const prices = raw.prices || {};
  const legality = raw.legalities?.commander ?? null;
  return {
    ...base,
    // `extractCardProperties` reads the JPEG under either of its names and
    // then the WebP `display`; what is left for this line is the object that
    // carries only the smaller WebPs.
    imageUrl: base.imageUrl || front.display || front.grid,
    backImageUrl: base.backImageUrl || back?.display || '',
    frontName: frontNameOf(raw.name),
    images: front,
    backImages: back,
    set: raw.set || '',
    setName: raw.set_name || '',
    collectorNumber: raw.collector_number || '',
    releasedAt: raw.released_at || '',
    reprint: raw.reprint === true,
    usd: priceNumber(prices.usd),
    usdFoil: priceNumber(prices.usd_foil),
    usdEtched: priceNumber(prices.usd_etched),
    edhrecRank: Number.isFinite(raw.edhrec_rank) ? raw.edhrec_rank : null,
    legalCommander: legality,
    // 0.97.0 — WHY a card is not legal, where Scryfall says: it only exists
    // in a digital game, or it is from a novelty set. The room's sentence
    // about a Rule 0 card reads these. Kept only when the record carries
    // them, so a card from a source that never did is exactly what it was.
    ...('digital' in raw ? { digital: raw.digital === true } : {}),
    ...(Array.isArray(raw.games) ? { games: raw.games.filter(game => typeof game === 'string') } : {}),
    ...(typeof raw.set_type === 'string' ? { setType: raw.set_type } : {}),
    artist: raw.artist || '',
    known: { price: 'prices' in raw, rank: 'edhrec_rank' in raw || 'prices' in raw, legality: legality !== null }
  };
};

/**
 * A card read back from the match cache as a CatCard. That cache never kept a
 * price, a rank or a legality, so all three are marked unknown: in the room
 * such a card neither passes nor fails a rule that needs them.
 */
export const catalogueFromLegacy = (card) => ({
  ...card,
  frontName: frontNameOf(card.name),
  images: card.imageUrl ? { thumb: card.imageUrl, grid: card.imageUrl, display: card.imageUrl } : NO_IMAGES,
  backImages: card.backImageUrl ? { thumb: card.backImageUrl, grid: card.backImageUrl, display: card.backImageUrl } : null,
  backImageUrl: card.backImageUrl || '',
  backRulesText: card.backRulesText || '',
  keywords: card.keywords || [],
  rarity: card.rarity || '',
  set: '',
  setName: '',
  collectorNumber: '',
  releasedAt: '',
  reprint: false,
  usd: null,
  usdFoil: null,
  usdEtched: null,
  edhrecRank: null,
  legalCommander: null,
  artist: '',
  scryfallUri: card.scryfallUri || '',
  known: { price: false, rank: false, legality: false }
});

// ─── The session's memory ───────────────────────────────────────────────────

/** How much the catalogue holds before the oldest goes: cards in the registry, search pages, set pools, and the pages one pool may run to. */
export const CATALOGUE_LIMITS = Object.freeze({ cards: 12000, pages: 60, pools: 3, poolPages: 4 });

const cardsById = new Map();     // id → CatCard, the longest unmentioned first
const cardsByName = new Map();   // name key → the CatCard that answers for that name
const pages = new Map();         // 'order|unique|page|query' → { cards, total, hasMore }, least recently used first
const pools = new Map();         // set code → CatCard[], least recently used first
const flights = new Map();       // question → the request in the air and everyone waiting on it
let boosterSets = null;          // every booster set Scryfall lists, newest first; asked for once a session
let stalledPool = null;          // { code, cards, page }: a set that stopped loading part-way, so the retry starts where it stopped

// A Map keeps insertion order, so "least recently used" is simply its first
// key — as long as a read re-inserts what it reads.
const recall = (map, key) => {
  if (!map.has(key)) return undefined;
  const value = map.get(key);
  map.delete(key);
  map.set(key, value);
  return value;
};

const retain = (map, key, value, limit) => {
  map.delete(key);
  map.set(key, value);
  while (map.size > limit) map.delete(map.keys().next().value);
};

// A name as the registry files it. Scryfall's own exact-name lookup ignores
// case, folds accents and reads a typographic apostrophe as a plain one
// (measured 2026-11-27: "NAZGUL" and "Lorien Revealed" both land), and a model
// types a name the way it remembers it. The registry is no stricter than the
// service it stands in front of.
const nameKey = (name) => String(name || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/\s*\/\/\s*/g, ' // ')
  .replace(/\s+/g, ' ').trim().toLowerCase();

const namesOf = (card) => [...new Set([nameKey(card.name), nameKey(card.frontName || frontNameOf(card.name))])].filter(Boolean);

// A record with its facts, as against one read back from the match cache,
// which never kept a price, a rank or a legality.
const hasFacts = (card) => card.known?.legality === true;

// Which of two PRINTINGS answers for the name they share. The room judges a
// budget on the printing in hand, so a name with no printing asked for means
// the most useful record the session has seen: one that carries its facts,
// then one that is legal, then one with a price, then the cheaper. On a dead
// heat the record already there stays, so the answer does not flicker.
const standing = (card) => (hasFacts(card) ? 4 : 0) + (card.legalCommander === 'legal' ? 2 : 0) + (priceOf(card) !== null ? 1 : 0);

const answersFor = (next, held) => {
  if (!held || held.id === next.id) return true;
  if (standing(next) !== standing(held)) return standing(next) > standing(held);
  return priceOf(next) !== null && priceOf(next) < priceOf(held);
};

/**
 * Files cards in the session registry, by id and by lower-cased full and
 * front-face name. Memory only. Past `CATALOGUE_LIMITS.cards` the cards
 * longest unmentioned are forgotten — the room keeps its own copy of every
 * card it refers to, so nothing in play is lost with them.
 */
export const rememberCards = (cards) => {
  (Array.isArray(cards) ? cards : []).forEach(card => {
    if (!card || typeof card.id !== 'string' || !card.id || typeof card.name !== 'string' || !card.name) return;
    const held = cardsById.get(card.id);
    // The same printing read back from the match cache never displaces its
    // own full record: it would take the price and the rank away with it.
    const kept = held && hasFacts(held) && !hasFacts(card) ? held : card;
    cardsById.delete(card.id);
    cardsById.set(card.id, kept);
    namesOf(kept).forEach(key => {
      if (answersFor(kept, cardsByName.get(key))) cardsByName.set(key, kept);
    });
  });
  while (cardsById.size > CATALOGUE_LIMITS.cards) {
    const [id, oldest] = cardsById.entries().next().value;
    cardsById.delete(id);
    namesOf(oldest).forEach(key => {
      if (cardsByName.get(key) === oldest) cardsByName.delete(key);
    });
  }
};

/** The card the session has seen under this Scryfall id, or null. */
export const knownCard = (id) => cardsById.get(id) || null;

/** The card that answers for a full or front-face name — any case, with or without its accents — or null. */
export const knownByName = (name) => cardsByName.get(nameKey(name)) || null;

// Raw objects as CatCards, leaving out whatever is not a card. One malformed
// object in a page of 175 must not cost the other 174.
const catalogueCards = (raws) => (Array.isArray(raws) ? raws : []).flatMap(raw => {
  if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') return [];
  try { return [catalogueCard(raw)]; } catch { return []; }
});

// ─── One request per question ───────────────────────────────────────────────
//
// Two callers asking the same thing at the same moment share one request: a
// pack being planned while a guest asks for the same role, or one screen
// mounting twice. Sharing makes `shouldRun` a JOINT decision — the request is
// called off only when nobody waiting still wants it, never because the
// caller who happened to ask first has moved on. And the rare caller handed a
// "cancelled" it did not ask for (it joined in the instant between that
// decision and the answer) asks again, once.

// As in scryfall.js: only an explicit `false` means "no longer wanted".
const wantOf = (shouldRun) => () => {
  try { return typeof shouldRun !== 'function' || shouldRun() !== false; } catch { return true; }
};

const tell = (onProgress, ...progress) => {
  if (typeof onProgress !== 'function') return;
  try { onProgress(...progress); } catch { /* a progress bar must not sink the load */ }
};

const fly = async (key, { shouldRun, onProgress } = {}, start) => {
  const wants = wantOf(shouldRun);
  let answer = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let flight = flights.get(key);
    if (flight) {
      flight.wanted.push(wants);
      flight.watching.push(onProgress);
    } else {
      const own = { wanted: [wants], watching: [onProgress], promise: null };
      own.promise = start({
        shouldRun: () => own.wanted.some(want => want()),
        onProgress: (...progress) => own.watching.forEach(watch => tell(watch, ...progress))
      })
        // No request here is expected to throw; this is what keeps "none
        // of them throws" true on the day one does.
        .catch(() => ({ ok: false, error: 'The card catalogue could not read that answer.', paused: false }))
        .finally(() => {
          if (flights.get(key) === own) flights.delete(key);
        });
      flights.set(key, own);
      flight = own;
    }
    answer = await flight.promise;
    if (!answer.cancelled || !wants()) break;
  }
  return answer;
};

// ─── Searching ──────────────────────────────────────────────────────────────

/**
 * One page of a Scryfall search as CatCards, remembered in the registry. An
 * answered page is kept (the sixty most recently used, by
 * order|unique|page|query) and served again without a request; a failed one
 * never is. Resolves `{ ok, cards, total, hasMore }`, plus `error` and
 * `paused` on a failure and `cancelled` when `shouldRun` called it off.
 */
export const searchCatalogue = async (query, { page = 1, order = 'edhrec', unique = 'cards', shouldRun } = {}) => {
  const text = String(query ?? '').trim();
  const pageNumber = Math.max(1, Math.floor(Number(page)) || 1);
  const key = `${order}|${unique}|${pageNumber}|${text}`;
  const held = recall(pages, key);
  if (held) {
    // Remembered again: the registry may have let these go since the page was kept.
    rememberCards(held.cards);
    return { ok: true, cards: held.cards.slice(), total: held.total, hasMore: held.hasMore };
  }
  const answer = await fly(`search|${key}`, { shouldRun }, async (flight) => {
    const found = await searchScryfall(text, { order, unique, page: pageNumber, shouldRun: flight.shouldRun });
    if (!found.ok) return found;
    const kept = { cards: catalogueCards(found.cards), total: found.total, hasMore: found.hasMore };
    rememberCards(kept.cards);
    retain(pages, key, kept, CATALOGUE_LIMITS.pages);
    return { ok: true, ...kept };
  });
  if (answer.ok) return { ok: true, cards: answer.cards.slice(), total: answer.total, hasMore: answer.hasMore };
  return {
    ok: false, cards: [], total: 0, hasMore: false,
    error: answer.error, paused: answer.paused === true,
    ...(answer.cancelled ? { cancelled: true } : {})
  };
};

/**
 * Cards by exact name: the registry first, then ONE collection request per 75
 * names it could not answer. `cards` are in the order asked; `notFound` are
 * the names no card has; `byName` maps each name, as the caller spelt it, to
 * its card (a bare map with no prototype: read it as `byName[name]`). When
 * Scryfall cannot be asked the result is `ok: false` with `error`, `paused`,
 * and the names nobody could check in `unchecked` — they are NOT in
 * `notFound`, because "no such card" would be a guess.
 */
export const resolveNames = async (names) => {
  const asked = [];
  const seen = new Set();
  (Array.isArray(names) ? names : []).forEach(name => {
    const spelling = typeof name === 'string' ? name.trim() : '';
    const key = nameKey(spelling);
    if (!key || seen.has(key)) return;
    seen.add(key);
    asked.push({ spelling, key });
  });

  // A typed name can be anything, "constructor" included: no prototype.
  const byName = Object.create(null);
  const misses = [];
  asked.forEach(entry => {
    const held = cardsByName.get(entry.key);
    // A record read back from the match cache has no price, rank or legality,
    // and a guest's pick is refused on an unknown fact. It is worth the one
    // request to know; the old record is kept in case the request fails.
    if (held && hasFacts(held)) byName[entry.spelling] = held;
    else misses.push({ ...entry, fallback: held || null });
  });

  const notFound = [];
  const unchecked = [];
  let failure = null;
  if (misses.length) {
    const answer = await fetchScryfallCollection(misses.map(miss => miss.spelling));
    const fetched = catalogueCards(answer.cards);
    rememberCards(fetched);
    // Scryfall finds a two-faced card by either face, so a fetched card may
    // answer for a back-face name the registry does not file it under. Full
    // and front names are claimed first: a back face never shadows a card.
    const found = new Map();
    fetched.forEach(card => namesOf(card).forEach(key => {
      if (!found.has(key)) found.set(key, card);
    }));
    fetched.forEach(card => (card.cardFaces || []).forEach(face => {
      const key = nameKey(face?.name);
      if (key && !found.has(key)) found.set(key, card);
    }));
    const missing = new Set((answer.notFound || []).map(nameKey));
    misses.forEach(({ spelling, key, fallback }) => {
      const card = found.get(key);
      if (card) byName[spelling] = card;
      else if (answer.ok || missing.has(key)) notFound.push(spelling);
      else if (fallback) byName[spelling] = fallback;
      else unchecked.push(spelling);
    });
    if (!answer.ok) failure = answer;
  }

  const cards = [];
  const ids = new Set();
  asked.forEach(({ spelling }) => {
    const card = byName[spelling];
    if (!card || ids.has(card.id)) return;
    ids.add(card.id);
    cards.push(card);
  });
  if (!failure) return { ok: true, cards, notFound, byName };
  return { ok: false, cards, notFound, byName, unchecked, error: failure.error, paused: failure.paused === true };
};

// ─── Sets and their booster pools ───────────────────────────────────────────

// The kinds of set that were sold in booster packs. Commander decks, promos,
// tokens, box sets and the rest have no pack to simulate.
const BOOSTER_SET_TYPES = new Set(['expansion', 'core', 'masters', 'draft_innovation']);

const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

// The player's own calendar day: a set is out when it is out where they are.
const dayOf = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// Newest first. Sets released on the same day keep a sensible order: the set
// itself before the small sets that hang off it, then by name.
const newestFirst = (a, b) => {
  if (a.released_at !== b.released_at) return a.released_at < b.released_at ? 1 : -1;
  const hangs = (set) => (set.parent_set_code ? 1 : 0);
  if (hangs(a) !== hangs(b)) return hangs(a) - hangs(b);
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
};

const boosterSetsFrom = (raws) => raws
  .filter(set => set && typeof set.code === 'string' && typeof set.name === 'string' && isDay(set.released_at))
  .filter(set => set.digital !== true && BOOSTER_SET_TYPES.has(set.set_type))
  .sort(newestFirst)
  .map(set => ({
    code: set.code.toLowerCase(),
    name: set.name,
    releasedAt: set.released_at,
    cardCount: Number.isFinite(set.card_count) ? set.card_count : 0,
    iconSvgUri: set.icon_svg_uri || '',
    setType: set.set_type
  }));

/**
 * The sets a pack can be opened from, newest first: paper sets of the four
 * booster kinds, released on or before `today` ('YYYY-MM-DD'; the current
 * date when not given). Scryfall is asked once a session — its list includes
 * sets not yet out, so the date is applied on every call, not when it is kept.
 */
export const listBoosterSets = async ({ today } = {}) => {
  const day = isDay(today) ? today : dayOf(new Date());
  if (!boosterSets) {
    const answer = await fly('sets', {}, async () => {
      const listed = await fetchScryfallSets();
      if (!listed.ok) return listed;
      const sets = boosterSetsFrom(listed.sets);
      // A list with no booster set in it is not Scryfall's set list. Not
      // kept, so the next call asks again.
      if (!sets.length) return { ok: false, error: 'Scryfall listed no sets to open.', paused: false };
      boosterSets = sets;
      return { ok: true };
    });
    if (!answer.ok) return { ok: false, sets: [], error: answer.error, paused: answer.paused === true };
  }
  return { ok: true, sets: boosterSets.filter(set => set.releasedAt <= day).map(set => ({ ...set })) };
};

const loadPool = async (code, flight) => {
  const resumed = stalledPool?.code === code;
  const progress = resumed ? stalledPool : { code, cards: [], page: 1 };
  if (resumed) stalledPool = null;
  let more = true;
  while (more) {
    const found = await searchScryfall(`set:${code} is:booster`, {
      order: 'set', unique: 'prints', page: progress.page, shouldRun: flight.shouldRun
    });
    if (!found.ok) {
      // Half a set would deal lopsided packs (set order runs colour by
      // colour), so a pool is all or nothing. The pages already read wait
      // for the retry.
      if (progress.cards.length) stalledPool = progress;
      return found;
    }
    progress.cards.push(...catalogueCards(found.cards));
    progress.page += 1;
    // Past the page limit the pool is whatever was read. Four pages is seven
    // hundred printings, more than nearly any set puts in its boosters; the
    // few that run longer are dealt from their first seven hundred, and an
    // answer that never stops saying "more" cannot keep the queue for itself.
    more = found.hasMore && progress.page <= CATALOGUE_LIMITS.poolPages;
    const loaded = progress.cards.length;
    const total = more ? Math.max(found.total, loaded, 1) : loaded;
    flight.onProgress(more ? Math.min(99, Math.round((loaded / total) * 100)) : 100, { loaded, total });
  }
  const ids = new Set();
  const cards = progress.cards.filter(card => {
    if (ids.has(card.id)) return false;
    ids.add(card.id);
    return true;
  });
  rememberCards(cards);
  // An empty pool is an answer, but not one worth a place among the three.
  if (cards.length) retain(pools, code, cards, CATALOGUE_LIMITS.pools);
  return { ok: true, cards };
};

/**
 * Every card in one set's boosters, as printings in set order
 * (`set:<code> is:booster`), read page by page — four at most — and kept for
 * the three sets most recently opened. `onProgress(percent, { loaded, total })`
 * is told after each page. All or nothing: a load that fails part-way
 * resolves `ok: false` with no cards, and the next call for that set picks up
 * at the page that failed.
 */
export const loadSetPool = async (code, { onProgress, shouldRun } = {}) => {
  const set = String(code ?? '').trim().toLowerCase();
  // The code is written into a search query, so anything that is not a plain
  // set code would be search syntax.
  if (!/^[a-z0-9]{2,8}$/.test(set)) return { ok: false, cards: [], error: 'That is not a set code.', paused: false };
  const held = recall(pools, set);
  if (held) {
    rememberCards(held);
    tell(onProgress, 100, { loaded: held.length, total: held.length });
    return { ok: true, cards: held.slice() };
  }
  const answer = await fly(`pool|${set}`, { shouldRun, onProgress }, (flight) => loadPool(set, flight));
  if (answer.ok) return { ok: true, cards: answer.cards.slice() };
  return {
    ok: false, cards: [],
    error: answer.error, paused: answer.paused === true,
    ...(answer.cancelled ? { cancelled: true } : {})
  };
};

// ─── The match cache: warming it, and dealing from it ───────────────────────

/**
 * Puts a finished deck's cards in the match cache, so the home screen seats
 * the deck without a second wait. The one place the catalogue touches
 * localStorage. `ok` when every name was found; a warm-up that could not be
 * made at all is `failed` (and `paused` when Scryfall asked for the wait) —
 * the cards are then fetched when the match starts, as any deck's are.
 */
export const prewarmNames = async (names) => {
  // The match cache and Scryfall's collection both know a two-faced card by
  // its front face, which is also what a decklist line carries.
  const wanted = [...new Set((Array.isArray(names) ? names : [])
    .map(name => (typeof name === 'string' ? frontNameOf(name) : ''))
    .filter(Boolean))];
  if (!wanted.length) return { ok: true, notFound: [] };
  try {
    // Not the importer's own bulk fetch: that one answers a refused batch by
    // asking for each card separately, which is the last thing to do to a
    // service that has just said no (see `warmMatchCache`).
    const warmed = await warmMatchCache(wanted);
    const notFound = Array.isArray(warmed.notFound) ? warmed.notFound : [];
    return warmed.ok
      ? { ok: notFound.length === 0, notFound }
      : { ok: false, notFound, failed: true, paused: warmed.paused === true, error: warmed.error };
  } catch {
    return { ok: false, notFound: [], failed: true, paused: false };
  }
};

/**
 * The shelf: every card of the preset decklists that is already in the match
 * cache, as CatCards — what a pack can be dealt from with no network at all.
 * Read back from that cache a card has no price, rank or legality, so each is
 * marked unverified unless the session has since seen the same printing with
 * its facts. Basic lands are included: they are cards of those lists like
 * any other, and the one kind every deck still needs on such a night. `[]`
 * on a cold cache.
 */
export const shelfCards = () => {
  const names = new Set();
  const ids = new Set();
  const shelf = [];
  Object.values(PRESETS).forEach(preset => parseDecklist(preset.decklist).forEach(name => {
    const key = nameKey(name);
    if (names.has(key)) return;
    names.add(key);
    const cached = readCachedCard(name);
    if (!cached || cached.error || typeof cached.id !== 'string' || typeof cached.typeLine !== 'string' || ids.has(cached.id)) return;
    ids.add(cached.id);
    shelf.push(catalogueFromLegacy(cached));
  }));
  rememberCards(shelf);
  return shelf.map(card => knownCard(card.id) || card);
};

/** Forgets everything the catalogue holds in memory. For tests. */
export const clearCatalogueMemory = () => {
  cardsById.clear();
  cardsByName.clear();
  pages.clear();
  pools.clear();
  flights.clear();
  boosterSets = null;
  stalledPool = null;
};
