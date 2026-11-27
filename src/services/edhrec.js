// src/services/edhrec.js — what a commander's decks actually play (0.96.0).
//
// THE PROBLEM THIS SOLVES. Scryfall can say which cards a commander's colours
// allow and how widely each is played overall; it cannot say which of them
// THIS commander's decks reach for. EDHREC can: its commander pages list, card
// by card, how much more often the commander's decks run a card than its
// colours do — "synergy". Once a commander is crowned, Brew Night seasons a
// spread with those names. It only seasons: every name still has to be found
// in the catalogue and pass the room's one gate, exactly like a card that
// came from a search.
//
// UNOFFICIAL, AND TREATED THAT WAY. `json.edhrec.com` is the site's own data
// feed: open to any origin, undocumented, with no terms published for it and
// no promise that its shape will hold. So this module asks for little and
// relies on nothing:
//
//   - one request at a time, never two inside a second;
//   - a page is remembered for twenty-seven minutes, which is how long the
//     endpoint itself says a page stays fresh (`max-age=1620`);
//   - a request is given up after eight seconds, body included;
//   - every failure is a VALUE — `{ ok: false, reason }` — and nothing here
//     throws. The caller deals from Scryfall alone and the player is told
//     nothing, because nothing they asked for has failed.
//
// A commander with no page answers 403 with an XML body, not JSON, so a body
// is read as text and parsed here; nothing calls `.json()` on trust.
//
// WHAT LEAVES THE MACHINE: the commander's name as a slug and, at most, a
// theme and a price tier. Nothing about the player, the deck, the room or the
// guests, no cookie, no referrer, and no header beyond `Accept` — which also
// keeps the request a simple one that needs no preflight.
//
// THE SHAPE, as recorded on 2026-11-27 (a trimmed real page is the fixture in
// `__tests__/fixtures/hangout-edhrec.json`): `container.json_dict.card` is the
// commander (`num_decks`), `container.json_dict.cardlists[]` are the lists
// (`tag`, `header`, `cardviews[]`), a cardview carries `name`, `synergy` (a
// fraction: 0.55 is +55%), `num_decks` and `potential_decks`, and the top-level
// `tag_counts[]` are the commander's themes (`slug`, `value`, `count`). A page
// narrowed by theme and price tier has the same shape. A cardview names a
// two-faced card by its FRONT face alone ("Malakir Rebirth") and a split card
// by both halves ("Life // Death"), and files a land that is also a spell
// under both of its lists.
//
// `edhrecSlug`, `parseCommanderPage` and `synergyNames` are pure;
// `fetchCommanderPage` is the only thing here that touches the network or the
// clock.

import { BASIC_FOR } from './hangoutTypes';

const PAGES_URL = 'https://json.edhrec.com/pages/commanders';
const REQUEST_SPACING_MS = 1000;
const REQUEST_TIMEOUT_MS = 8000;
const PAGE_FRESH_MS = 27 * 60 * 1000;
// A request that failed on the way is worth another try, but not on every
// turn: a hung endpoint would cost the table eight seconds each time it was
// asked. Once a minute is as often as the table pays for it.
const FAILURE_FRESH_MS = 60 * 1000;
// An evening touches a handful of commanders, a few themes each.
const MAX_REMEMBERED = 24;
const PRICE_TIERS = ['budget', 'expensive'];

const BASIC_NAMES = new Set(Object.values(BASIC_FOR));

/**
 * A card name as EDHREC writes it in a URL: the front face, diacritics folded,
 * lower case, spaces to hyphens, everything else dropped. The rule gives back
 * the site's own slug for every single-named entry on the two pages recorded
 * for the fixture (491 of 491). A split card's slug joins both halves, which
 * this does not produce — and does not need to: no split card leads a deck.
 * Anything that is not a string has no slug, so it is never asked about.
 */
export const edhrecSlug = (name) => (typeof name === 'string' ? name : '')
  .split(' // ')[0]
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim()
  .replace(/\s+/g, '-')
  .replace(/[^a-z0-9-]/g, '')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '');

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
// A count the page no longer carries is null, never a guessed zero.
const countOf = (value) => (Number.isFinite(value) && value >= 0 ? value : null);

const cardOf = (view) => {
  const name = typeof view?.name === 'string' ? view.name.trim() : '';
  if (!name) return null;
  return {
    name,
    synergy: Number.isFinite(view.synergy) ? view.synergy : null,
    numDecks: countOf(view.num_decks),
    potentialDecks: countOf(view.potential_decks)
  };
};

const themeOf = (tag) => {
  const slug = typeof tag?.slug === 'string' ? tag.slug.trim() : '';
  if (!slug) return null;
  return { slug, label: typeof tag.value === 'string' && tag.value ? tag.value : slug, count: countOf(tag.count) };
};

/**
 * A commander page as the room reads it: how many decks the commander leads,
 * its themes (most built first) and its card lists in the page's order. Null
 * when the JSON is not a commander page — the endpoint is undocumented, and a
 * shape that has moved is an answer, not an exception.
 */
export const parseCommanderPage = (json) => {
  const dict = json?.container?.json_dict;
  if (!isObject(dict) || !Array.isArray(dict.cardlists)) return null;

  let seen = 0;
  const lists = [];
  for (const list of dict.cardlists) {
    const views = Array.isArray(list?.cardviews) ? list.cardviews : [];
    seen += views.length;
    const cards = views.map(cardOf).filter(Boolean);
    if (cards.length) lists.push({ tag: String(list.tag || ''), header: String(list.header || ''), cards });
  }
  // The page listed cards and not one of them could be read: the shape has
  // moved, and an empty page would be a wrong answer dressed as a right one.
  if (seen > 0 && lists.length === 0) return null;

  // The same themes sit at the top level and in the tag panel; either will do.
  const tags = Array.isArray(json.tag_counts) ? json.tag_counts
    : Array.isArray(json.panels?.taglinks) ? json.panels.taglinks : [];
  const themes = tags.map(themeOf).filter(Boolean).sort((a, b) => (b.count ?? -1) - (a.count ?? -1));

  return { numDecks: countOf(dict.card?.num_decks), themes, lists };
};

/**
 * The page's cards by synergy, highest first, each named once:
 * `{ name, synergy, inclusion }`, where inclusion is the share of the decks
 * that could run the card and do. A card the commander's decks play no more
 * than their colours do (synergy of zero or less) is not a synergy pick and
 * is left out, as are the basic lands. Takes a parsed page or the fetch's
 * result; a failed fetch has no names.
 */
export const synergyNames = (page, { limit = 40 } = {}) => {
  const best = new Map();
  for (const list of Array.isArray(page?.lists) ? page.lists : []) {
    for (const card of Array.isArray(list?.cards) ? list.cards : []) {
      if (typeof card?.name !== 'string' || !(card.synergy > 0) || BASIC_NAMES.has(card.name)) continue;
      const key = card.name.toLowerCase();
      // A land that is also a spell is filed under both lists; one entry.
      if (best.has(key) && best.get(key).synergy >= card.synergy) continue;
      best.set(key, {
        name: card.name,
        synergy: card.synergy,
        inclusion: card.potentialDecks > 0 && Number.isFinite(card.numDecks) ? card.numDecks / card.potentialDecks : null
      });
    }
  }
  const most = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 40;
  return [...best.values()]
    .sort((a, b) => b.synergy - a.synergy || (b.inclusion ?? -1) - (a.inclusion ?? -1) || (a.name < b.name ? -1 : 1))
    .slice(0, most);
};

// ─── The network ────────────────────────────────────────────────────────────

const failed = (reason) => ({ ok: false, reason });

// What is remembered is never what is handed out: every caller gets a page of
// its own, so one that sorts a list in place cannot reorder it for the next.
const copyOf = (result) => structuredClone(result);

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// One queue for the whole client: a request waits for the one before it to
// finish AND for a second to have passed since that one was sent.
let requestQueue = Promise.resolve();
let nextRequestAt = 0;
const remembered = new Map();   // url → { until, result }, oldest first
const inFlight = new Map();     // url → the promise every caller of that url shares

const pageUrl = (name, theme, tier) => {
  const slug = edhrecSlug(name);
  if (!slug) return null;
  // A theme goes through the same rule as a name, so nothing a caller passes
  // can add a path segment or a query. The theme comes BEFORE the price tier:
  // that is the order the endpoint serves (`/reanimator/budget.json` answered
  // 200 on 2026-11-27), and a page it does not serve is a 403.
  const themeSlug = theme ? edhrecSlug(theme) : '';
  const tierSlug = PRICE_TIERS.includes(tier) ? tier : '';
  return `${PAGES_URL}/${slug}${themeSlug ? `/${themeSlug}` : ''}${tierSlug ? `/${tierSlug}` : ''}.json`;
};

const requestPage = async (url) => {
  const abort = new AbortController();
  let timer;
  const timeout = new Promise(resolve => {
    timer = setTimeout(() => {
      abort.abort();
      resolve(failed('network'));
    }, REQUEST_TIMEOUT_MS);
  });
  // The timeout stays armed through the body, which can stall after headers.
  const request = (async () => {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: abort.signal
    });
    // 403 is this endpoint's "no such page" (404 would mean the same);
    // anything else that is not a success is the server or the road to it.
    if (!response.ok) return failed(response.status === 403 || response.status === 404 ? 'missing' : 'network');
    let json;
    try { json = JSON.parse(await response.text()); }
    catch (err) {
      // A body that would not arrive is the network; one that arrived and is
      // not JSON is the shape.
      return failed(err instanceof SyntaxError ? 'shape' : 'network');
    }
    const page = parseCommanderPage(json);
    return page ? { ok: true, ...page } : failed('shape');
  })().catch(() => failed('network'));
  try { return await Promise.race([request, timeout]); }
  finally { clearTimeout(timer); }
};

const paced = (run) => {
  const turn = requestQueue.then(async () => {
    const wait = nextRequestAt - Date.now();
    if (wait > 0) await sleep(wait);
    nextRequestAt = Date.now() + REQUEST_SPACING_MS;
    return run();
  });
  requestQueue = turn.catch(() => {});
  return turn;
};

const remember = (url, result) => {
  // A page, a missing page and a page of the wrong shape will all read the
  // same until the endpoint publishes again; only a failure on the way is
  // worth asking about sooner.
  const fresh = result.ok || result.reason !== 'network' ? PAGE_FRESH_MS : FAILURE_FRESH_MS;
  remembered.delete(url);
  remembered.set(url, { until: Date.now() + fresh, result });
  while (remembered.size > MAX_REMEMBERED) remembered.delete(remembered.keys().next().value);
};

/**
 * A commander's page, optionally narrowed to one of its themes and to a price
 * tier ('budget' | 'expensive'): `{ ok: true, numDecks, themes, lists }`, or
 * `{ ok: false, reason }` with reason 'missing' (the commander has no such
 * page), 'network' (no answer in eight seconds, or a bad one) or 'shape' (an
 * answer this module cannot read). Never throws, and never asks twice for a
 * page it remembers.
 */
export const fetchCommanderPage = async (name, options = {}) => {
  try {
    const { theme, tier } = options || {};
    const url = pageUrl(name, theme, tier);
    if (!url) return failed('missing');

    const known = remembered.get(url);
    if (known && Date.now() < known.until) return copyOf(known.result);
    if (inFlight.has(url)) return copyOf(await inFlight.get(url));

    const pending = paced(() => requestPage(url))
      .then(result => {
        remember(url, result);
        return result;
      })
      .finally(() => inFlight.delete(url));
    inFlight.set(url, pending);
    return copyOf(await pending);
  } catch {
    return failed('network');
  }
};
