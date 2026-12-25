import {keywordsForFace} from '../engine/printedFaceKeywords';
import { LOCAL_CARD_DATABASE } from './cardDatabase.js';

// Scryfall API Service with local storage caching

// v2: bumped to purge caches poisoned by fabricated image URLs from the old
// local card database (those entries 404 on Scryfall's CDN).
// v3: bumped because `rulesText` changed meaning. It used to be BOTH faces of a
// double-faced card folded into one string; it is now the FRONT face only (see
// extractCardProperties). A v2 entry still holds the folded text, and every
// rung reads `rulesText`, so the old entries have to go or the bug survives the
// fix in every existing install.
const CACHE_PREFIX = 'scryfall_card_v3_';
const TOKEN_CACHE_PREFIX = 'scryfall_token_v1_';
const REQUEST_SPACING_MS = 120;
const COLLECTION_SPACING_MS = 600;
const MAX_PENDING_REQUESTS = 1024;
const MAX_RATE_LIMIT_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 15000;
const RATE_LIMIT_PAUSE_MS = 60000;
// 0.96.0 — Scryfall's published limit is ten requests a second, EXCEPT on
// /cards/search, /cards/named, /cards/random and /cards/collection, which get
// two. The 120 ms spacing above predates that rule, and the calls written
// against it are pinned to the millisecond (`scryfall-rate-limit.test.js`).
// So the slower rule is a second gate on the SAME queue, not a second queue:
// a request to one of those four endpoints stamps `lastLimitedAt` as it
// fires, and the calls added for Brew Night — which lean on /cards/search far
// harder than a match ever did — also wait until half a second after the last
// stamp. The older calls stamp without waiting, which leaves every one of
// their timings exactly where it was.
const LIMITED_SPACING_MS = 500;
const LIMITED_ENDPOINT = /\/cards\/(?:search|named|random|collection)(?:[?/]|$)/;

// One-time purge of legacy cache entries
try {
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith('scryfall_card_') && !key.startsWith(CACHE_PREFIX)) {
      localStorage.removeItem(key);
    }
  });
} catch { /* localStorage unavailable (SSR/tests) */ }

/**
 * Utility to sleep for a given duration
 */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// All API endpoints share one queue. A 429 slows the entire client, including
// requests already queued by other import, autocomplete, or token consumers.
let requestQueue = Promise.resolve();
let pendingRequests = 0;
let nextRequestAt = 0;
let cooldownUntil = 0;
let pausedUntil = 0;
let lastLimitedAt = 0;
const pendingCards = new Map();

const requestFailure = (message, status = null, stopNetwork = false) =>
  Object.assign(new Error(message), { status, stopNetwork });
const retryDelay = (header, attempt) => {
  const seconds = header == null || header.trim() === '' ? NaN : Number(header);
  const date = Number.isFinite(seconds) ? NaN : Date.parse(header || '');
  const requested = Number.isFinite(seconds) ? seconds * 1000 : date - Date.now();
  return Math.max(Math.min(1000 * (2 ** attempt), 8000), Number.isFinite(requested) ? requested : 0);
};
const fetchWithTimeout = async (url, init) => {
  const abort = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(requestFailure('Scryfall request timed out.', null, true));
    }, REQUEST_TIMEOUT_MS);
  });
  // Keep the timeout active through the body, which can stall after headers.
  const request = (async () => {
    const response = await fetch(url, { ...init, signal: abort.signal });
    if (!response.ok) return response;
    const data = await response.json();
    return { ok: response.ok, status: response.status, json: async () => data };
  })();
  try { return await Promise.race([request, timeout]); }
  finally { clearTimeout(timer); }
};
// Only an explicit `false` calls a request off. A predicate that throws, or
// forgets to return, is a caller's slip, and running a request nobody wanted
// is the mistake that costs least.
const calledOff = (shouldRun) => {
  try { return typeof shouldRun === 'function' && shouldRun() === false; } catch { return false; }
};
const requestCalledOff = () => Object.assign(new Error('cancelled'), { cancelled: true });
// The 4th argument (0.96.0) is for the callers that can afford manners.
// `waitForLimit` holds a request to a two-a-second endpoint until half a
// second after the last one fired. `shouldRun` is asked when the request
// reaches the head of the queue, and again if it then had to wait: a request
// nobody wants any more is dropped there, before it costs a fetch or moves the
// pacing for whatever is queued behind it.
const requestScryfall = (url, init = {}, spacing = REQUEST_SPACING_MS, { waitForLimit = false, shouldRun } = {}) => {
  if (pendingRequests >= MAX_PENDING_REQUESTS)
    return Promise.reject(requestFailure('Scryfall request queue is full.', null, true));
  pendingRequests += 1;
  const limited = LIMITED_ENDPOINT.test(url);
  const pending = requestQueue.then(async () => {
    if (calledOff(shouldRun)) throw requestCalledOff();
    if (Date.now() < pausedUntil) throw requestFailure('Scryfall requests are paused after rate limiting.', 429, true);
    for (let attempt = 0; attempt < MAX_RATE_LIMIT_ATTEMPTS; attempt += 1) {
      const limitedAt = limited && waitForLimit ? lastLimitedAt + LIMITED_SPACING_MS : 0;
      const wait = Math.max(nextRequestAt, cooldownUntil, limitedAt) - Date.now();
      if (wait > 0) {
        await sleep(wait);
        if (calledOff(shouldRun)) throw requestCalledOff();
      }
      nextRequestAt = Date.now() + spacing;
      if (limited) lastLimitedAt = Date.now();
      const response = await fetchWithTimeout(url, { ...init, headers: { Accept: 'application/json', ...init.headers } });
      if (response.status !== 429) return response;
      const delay = retryDelay(response.headers?.get('Retry-After'), attempt);
      cooldownUntil = Math.max(cooldownUntil, Date.now() + delay);
      if (attempt === MAX_RATE_LIMIT_ATTEMPTS - 1 || delay > RATE_LIMIT_PAUSE_MS) {
        pausedUntil = Math.max(cooldownUntil, Date.now() + RATE_LIMIT_PAUSE_MS);
        throw requestFailure('Scryfall rate limit reached; requests are paused.', 429, true);
      }
    }
  }).finally(() => { pendingRequests -= 1; });
  // A failed request must not poison later work or reject an unobserved tail.
  requestQueue = pending.catch(() => {});
  return pending;
};

/**
 * Normalizes card names for caching key indexing
 */
const normalizeName = (name) => {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
};

// Whether a parsed cache entry is a properly formatted card object from our
// schema. One test for both readers of the cache (0.96.0): `getCachedCard`,
// which cleans up an entry that fails it, and `readCachedCard`, which only
// looks.
const isCachedCard = (parsed, token = false) =>
  Boolean(parsed && typeof parsed === 'object' && 'name' in parsed && 'imageUrl' in parsed &&
    (token || !/token|emblem/i.test(parsed.layout||'') && !/^(?:Token|Emblem)\b/i.test(parsed.typeLine||'')));

/**
 * Retrieve a card from local cache
 */
const getCachedCard = (name, token = false) => {
  const normalized = normalizeName(name);
  const prefix=token?TOKEN_CACHE_PREFIX:CACHE_PREFIX;
  let cached;
  try { cached = localStorage.getItem(prefix + normalized); } catch { return null; }
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (isCachedCard(parsed, token)) return parsed;
    } catch { /* malformed cache entry */ }
    try { localStorage.removeItem(prefix + normalized); } catch { /* storage unavailable */ }
  }
  return null;
};

/**
 * Save card to local cache
 */
const saveCachedCard = (name, cardData, token = false) => {
  const normalized = normalizeName(name);
  const prefix=token?TOKEN_CACHE_PREFIX:CACHE_PREFIX;
  try {
    localStorage.setItem(prefix + normalized, JSON.stringify(cardData));
    // Also save under exact scryfall returned name to maximize hits
    if (cardData.name && cardData.name !== name) {
      localStorage.setItem(prefix + normalizeName(cardData.name), JSON.stringify(cardData));
    }
  } catch {
    // If local storage is full, clear old cached cards
    console.warn('LocalStorage full, clearing cached cards...');
    try {
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith(CACHE_PREFIX) || key.startsWith(TOKEN_CACHE_PREFIX)) {
          localStorage.removeItem(key);
        }
      });
      localStorage.setItem(prefix + normalized, JSON.stringify(cardData));
    } catch (retryError) {
      console.error('Failed to save even after clearing cache:', retryError);
    }
  }
};

// 0.7.12 — Scryfall's `keywords` array is CARD-level and has no per-face form,
// so for a double-faced card it is the UNION of both faces. 0.6.3 H4 made that
// array authoritative on purpose (it lists what a card HAS and never what it
// grants, which fixed 114 wrong answers), and that stays true — but the union
// hands the FRONT face every keyword printed on the BACK. Measured: Delver of
// Secrets, a 1/1 Human Wizard, reports `["Flying","Transform"]`, so
// `hasKeyword(delver, 'flying')` is true and the 1/1 could not be blocked by a
// ground creature.
//
// Subtracted only on POSITIVE evidence, never inferred: a keyword is dropped
// solely when it appears in the back face's oracle text and does NOT appear in
// the front's. A keyword absent from both (Transform, and any keyword whose
// reminder-free form is not printed in the text at all) is left alone, because
// this cannot tell whose it is and the array is still the better answer. That
// is the narrowing direction — H4's authority is preserved everywhere it can
// still be trusted.
const frontFaceKeywords = (raw,isDoubleFaced,index=0) => keywordsForFace(isDoubleFaced ? raw : { ...raw, card_faces: undefined },index);

// 0.96.0 — Scryfall's 2026-10-14 notice: after 2027-01-01 the `normal` JPEG is
// served under the name `jpeg`, and `large` stops being served at all. Every
// picture this module reads is read here, under either name, so a card fetched
// after the rename is not a card with no picture; `large` and the WebP
// `display` are the last resorts for an object that carries neither.
const cardImageOf = (uris) => uris?.normal || uris?.jpeg || uris?.large || uris?.display || '';

/**
 * Extracts unified properties from standard and double-faced Scryfall cards.
 *
 * Exported so the face-folding rules can be asserted directly: this function is
 * the single place a double-faced card becomes one object, and every rung in
 * the engine reads the `rulesText` it decides.
 */
export const extractCardProperties = (scryfallData) => {
  const isDoubleFaced = scryfallData.card_faces && scryfallData.card_faces.length > 1;
  
  // Default to main card attributes
  let name = scryfallData.name;
  let imageUrl = cardImageOf(scryfallData.image_uris);
  let rulesText = scryfallData.oracle_text || '';
  let power = scryfallData.power || null;
  let toughness = scryfallData.toughness || null;
  let loyalty = scryfallData.loyalty || null;
  // EDHREC cluster 544 — a battle's printed defense (CR 310.4).
  let defense = scryfallData.defense || null;
  let manaCost = scryfallData.mana_cost || '';
  let typeLine = scryfallData.type_line || '';
  
  let backImageUrl = '';
  let backRulesText = '';
  
  if (isDoubleFaced) {
    const frontFace = scryfallData.card_faces[0];
    const backFace = scryfallData.card_faces[1];
    
    imageUrl = cardImageOf(frontFace.image_uris) || cardImageOf(scryfallData.image_uris);
    backImageUrl = cardImageOf(backFace.image_uris);
    // 0.7.12 — rulesText is the FRONT FACE ONLY, and the back face is kept
    // beside it rather than glued to it.
    //
    // This used to be "[Front] <front>\n\n[Back] <back>", one string, and
    // `rulesText` is what every rung in the engine reads. Exactly one module
    // knew the format — statics.js, whose `staticClauses` strips the markers —
    // and even there the sibling `attachClauses` did not. Everywhere else the
    // BACK face was live while the FRONT face sat on the battlefield. Measured
    // on Brass's Tunnel-Grinder // Tecutlan, the Searing Rift, in a real game:
    //
    //   * `getManaProduction` read the back face's "{T}: Add {R}." and put a
    //     Legendary Artifact with no mana ability into the tap plan. The player
    //     paid for three spells with a permanent that produces nothing.
    //   * the back face's "Whenever you cast a permanent spell ..." trigger
    //     fired on every spell its controller cast, all game.
    //   * and the "[Front] " marker itself sat in front of the front face's
    //     FIRST sentence, defeating the trigger-word anchor, so the card's own
    //     ETB ("discard any number of cards, then draw that many plus one")
    //     compiled as an unreadable spell clause and never fired at all. That
    //     is the Thranduil failure statics.js:470 records, one rung over.
    //
    // Fixed HERE rather than at the ~40 readers because a reader-side fix has
    // to be repeated in every future reader, and the four sites the first sweep
    // missed (attachClauses, combat.js's can't-block and unblockable checks,
    // seedEnterCounters, sagas' finalChapter) are the argument. A permanent
    // enters front face up; transforming swaps the fields to the other face
    // (engine/transform.js), so readers still see one face's text at a time.
    rulesText = frontFace.oracle_text || '';
    backRulesText = backFace.oracle_text || '';
    power = frontFace.power || power;
    toughness = frontFace.toughness || toughness;
    // A walker on the back face (Jace, Vryn's Prodigy) carries loyalty there
    loyalty = frontFace.loyalty || backFace.loyalty || loyalty;
    defense = frontFace.defense || defense;
    // EDHREC cluster 129 — an adventurer's characteristics outside the stack
    // are its main face's alone (CR 715.4): a Town's land face has no mana
    // cost, not the Adventure's joined one Scryfall prints at the top level.
    manaCost = scryfallData.layout === 'adventure' ? (frontFace.mana_cost ?? '') : (frontFace.mana_cost || manaCost);
    typeLine = frontFace.type_line || typeLine;
  }
  
  return {
    id: scryfallData.id,
    name,
    ...(scryfallData.layout ? { layout: scryfallData.layout } : {}),
    ...(scryfallData.card_faces?.length ? { cardFaces: scryfallData.card_faces.map((face,index) => ({
      name: face.name, typeLine: face.type_line || '', rulesText: face.oracle_text || '',
      keywords:frontFaceKeywords(scryfallData,true,index),
      manaCost: face.mana_cost || '', power: face.power ?? null, toughness: face.toughness ?? null,
      loyalty: face.loyalty ?? null, ...(face.defense != null ? { defense: face.defense } : {}), colors: face.colors || [], imageUrl: cardImageOf(face.image_uris)
    })) } : {}),
    imageUrl,
    backImageUrl,
    rulesText,
    backRulesText,
    typeLine,
    manaCost,
    power,
    toughness,
    loyalty,
    ...(defense != null ? { defense } : {}),
    cmc: scryfallData.cmc || 0,
    colors: scryfallData.colors || (isDoubleFaced ? scryfallData.card_faces[0].colors : []) || [],
    colorIdentity: scryfallData.color_identity || [],
    keywords: frontFaceKeywords(scryfallData, isDoubleFaced),
    rarity: scryfallData.rarity,
    isLegendary: typeLine.toLowerCase().includes('legendary'),
    scryfallUri: scryfallData.scryfall_uri,
    // Add raw Scryfall details for rule consultation if needed
    oracleId: scryfallData.oracle_id,
    // 0.101.0 — what the engine's card list needs to answer for a card it does
    // not name (services/engineSupport.js `supportOf`). Kept in the match
    // cache only: a card at the table never carries them (`buildCompleteCard`).
    ...(scryfallData.legalities ? {
      legalCommander: scryfallData.legalities.commander ?? null,
      releasedAt: scryfallData.released_at || '',
      reprint: scryfallData.reprint === true
    } : {})
  };
};

/** Does a stored record say which printing it is? One cached before 0.101.0 does not. */
export const hasPrinting = (record) => record?.legalCommander !== undefined;

const offlineCardDetails = (cardName) => {
  // Offline fallback: local database has correct metadata (but no images).
  // Not cached, so the next online session fetches real Scryfall data.
  const localCard = LOCAL_CARD_DATABASE[normalizeName(cardName)];
  if (localCard) {
    return { ...localCard };
  }

  // Minimal placeholder — the import flow surfaces unresolved names for
  // correction instead of guessing what the card might be.
  return {
    id: `fallback_${Math.random().toString(36).substr(2, 9)}`,
    name: cardName,
    imageUrl: '',
    rulesText: 'Card details could not be retrieved.',
    typeLine: 'Unknown',
    manaCost: '',
    power: null,
    toughness: null,
    cmc: 0,
    colors: [],
    colorIdentity: [],
    error: true
  };
};

/**
 * Fetch a single card from Scryfall API, hitting cache first
 */
export const fetchCardDetails = async (cardName) => {
  const cached = getCachedCard(cardName);
  if (cached && (!needsFaceRefresh(cached)||faceRefreshFailures.has(normalizeName(cardName)))) return cached;
  const key = normalizeName(cardName);
  if (pendingCards.has(key)) return pendingCards.get(key);
  const pending = fetchUncachedCard(cardName).then(result=>{
    if(cached&&result.error){faceRefreshFailures.add(key);return cached;}
    return result;
  }).finally(() => pendingCards.delete(key));
  pendingCards.set(key, pending);
  return pending;
};

// EDHREC cluster 129 — and any multi-face record whose faces lack their own
// cost or text (the 0.12-0.14 cache kept names and type lines only): the table
// casts faces now, and a face without its cost would be free.
// EDHREC cluster 544 — and a battle cached before its printed defense was
// kept: without it the Siege would enter with no defense counters.
const needsFaceRefresh=card=>card?.name?.includes(' // ')&&(!card.layout||!card.cardFaces?.length||
 card.layout==='modal_dfc'&&card.cardFaces.some(face=>typeof face.rulesText!=='string')&&!card.backRulesText||
 card.cardFaces.some(face=>typeof face?.manaCost!=='string'||typeof face?.rulesText!=='string')||
 /\bbattle\b/i.test(card.typeLine||'')&&card.defense==null);

// Naming a card can choose either face, independently of which face the game
// currently represents. Refresh legacy combined-name records that predate the
// face-name/type metadata; ordinary cached names still require no request.
const faceRefreshFailures=new Set();
export const fetchCardNameDetails = async (cardName) => {
  const card=await fetchCardDetails(cardName);
  return needsFaceRefresh(card)?{...card,error:true}:card;
};

const fetchUncachedCard = async (cardName) => {
  try {
    // Attempt exact match first
    const urlName = encodeURIComponent(cardName.trim());
    let response = await requestScryfall(`https://api.scryfall.com/cards/named?exact=${urlName}`);
    
    if (response.status === 404) {
      // Fallback to fuzzy match
      response = await requestScryfall(`https://api.scryfall.com/cards/named?fuzzy=${urlName}`);
    }

    if (!response.ok) {
      throw new Error(`Scryfall returned status ${response.status}`);
    }

    const data = await response.json();
    const formattedCard = extractCardProperties(data);
    
    // Save to cache
    saveCachedCard(cardName, formattedCard);
    return formattedCard;
  } catch (error) {
    console.error(`Error fetching card "${cardName}" from Scryfall:`, error);

    return offlineCardDetails(cardName);
  }
};

/**
 * Fetches token card data (real token printings live behind t:token search,
 * not the named endpoint). Returns Scryfall-shaped card data or null.
 */
export const fetchTokenDetails = async (tokenName) => {
  const cached = getCachedCard(tokenName,true);
  if (cached) return cached;

  try {
    const query = encodeURIComponent(`!"${tokenName}" t:token`);
    const response = await requestScryfall(`https://api.scryfall.com/cards/search?q=${query}&unique=art&order=released&dir=desc`);
    if (!response.ok) throw new Error(`Scryfall token search returned ${response.status}`);
    const data = await response.json();
    const raw = (data.data || [])[0];
    if (!raw) return null;
    const card = extractCardProperties(raw);
    saveCachedCard(tokenName, card, true);
    return card;
  } catch (error) {
    console.error(`Error fetching token "${tokenName}":`, error);
    return null;
  }
};

/**
 * Name suggestions for typo correction (Scryfall autocomplete).
 */
export const autocompleteCardName = async (query) => {
  try {
    const response = await requestScryfall(`https://api.scryfall.com/cards/autocomplete?q=${encodeURIComponent(query)}`);
    if (!response.ok) return [];
    const data = await response.json();
    return data?.data || [];
  } catch {
    return [];
  }
};

const COLLECTION_CHUNK = 75; // Scryfall's per-request identifier limit

/**
 * Bulk resolves card names via Scryfall's /cards/collection batch endpoint
 * (one request per 75 uncached cards instead of one per card).
 *
 * Returns { cards: { requestedName: card }, notFound: [requestedName] }.
 */
export const bulkFetchCards = async (cardNamesList, onProgress = () => {}) => {
  const uniqueNames = [...new Set(cardNamesList.map(n => n.trim()))].filter(Boolean);
  const cards = {};
  const notFound = [];

  // 1. Serve from cache / offline database first
  const misses = [];
  uniqueNames.forEach(name => {
    const cached = getCachedCard(name);
    if (cached && !needsFaceRefresh(cached)) cards[name] = cached;
    else misses.push(name);
  });

  const total = uniqueNames.length;
  let completed = total - misses.length;
  onProgress(total === 0 ? 100 : Math.round((completed / total) * 100), '');

  // 2. Batch-fetch the misses. A rate-limit failure never fans out into
  // individual lookups, including later chunks from this same import.
  let networkStopped = false;
  for (let i = 0; i < misses.length; i += COLLECTION_CHUNK) {
    const chunk = misses.slice(i, i + COLLECTION_CHUNK);
    let chunkResolved = false;

    try {
      if (networkStopped) throw requestFailure('Scryfall bulk lookup paused.', 429, true);
      const response = await requestScryfall('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers: chunk.map(name => ({ name })) })
      }, COLLECTION_SPACING_MS);
      if (response.status === 403) networkStopped = true;
      if (response.ok) {
        const data = await response.json();
        // Index returned cards by normalized full and front-face names
        const byNorm = {};
        (data.data || []).forEach(raw => {
          const card = extractCardProperties(raw);
          byNorm[normalizeName(card.name)] = card;
          if (card.name.includes(' // ')) {
            byNorm[normalizeName(card.name.split(' // ')[0])] = card;
          }
        });
        const missing = new Set((data.not_found || []).map(idn => normalizeName(idn.name || '')));

        chunk.forEach(name => {
          const norm = normalizeName(name);
          const card = byNorm[norm];
          if (card) {
            cards[name] = card;
            saveCachedCard(name, card);
          } else if (missing.has(norm)) {
            notFound.push(name);
          } else {
            notFound.push(name); // unmatched for any other reason
          }
          completed += 1;
          onProgress(Math.round((completed / total) * 100), name);
        });
        chunkResolved = true;
      }
    } catch (error) {
      if (error.stopNetwork) networkStopped = true;
      console.error('Scryfall collection request failed:', error);
    }

    // Other endpoint failures retain the paced per-card fallback. Rate limits
    // and access blocks use local metadata without generating more requests.
    if (!chunkResolved) {
      for (const name of chunk) {
        const card = networkStopped ? offlineCardDetails(name) : await fetchCardDetails(name);
        if (card.error) notFound.push(name);
        else cards[name] = card;
        completed += 1;
        onProgress(Math.round((completed / total) * 100), name);
      }
    }
  }

  return { cards, notFound };
};

// ─── Asking Scryfall questions (0.96.0) ─────────────────────────────────────
//
// THE PROBLEM THIS SOLVES. Everything above fetches a card somebody NAMED — a
// decklist line, a token, a typo to put right — and files it in the match
// cache. Brew Night asks questions instead: "Commander-legal ramp inside
// black-green", "what is in this set's boosters", "which sets are there". It
// asks them by the hundred, about cards it will mostly look at once, while a
// match's own lookups may be waiting in the same queue. So the calls below
// differ from the ones above in four ways, all of them on purpose:
//
//   * ONE QUEUE STILL. They go through `requestScryfall`, so there is one
//     pacing and one rate-limit pause for the whole client. A second fetch
//     loop would double the request rate and walk straight past the pause.
//   * THEY KEEP THE TWO-A-SECOND RULE (`waitForLimit`), being the calls that
//     lean on /cards/search and /cards/collection.
//   * THEY HAND BACK RAW OBJECTS AND STORE NOTHING. No localStorage: the match
//     cache answers an overflow by deleting every card it holds, and one set's
//     booster pool is a megabyte and a half. What to keep, and for how long,
//     is the card catalogue's business (cardCatalogue.js).
//   * THEY NEVER THROW. Each resolves `{ ok: true, … }` or
//     `{ ok: false, error, paused }`, because the room has something useful to
//     do with a failure — deal from the pool it already holds — and nothing
//     useful to do with an exception. `paused` says the failure IS the
//     rate-limit pause, which the room reports once rather than once a click.
//     `error` is a plain sentence, never a response body.

// A RATE LIMIT A BROWSER CANNOT SEE. Scryfall's 429 carries no CORS header
// (measured 2026-11-27: `HTTP/2 429` with `retry-after` and no
// `Access-Control-Allow-Origin`), so in a page `fetch` does not resolve with
// a 429 — it rejects with a bare TypeError, and the queue above never learns
// it was told to wait. The next click then fires at once and earns another
// refusal. So the calls below treat a request to a two-a-second endpoint that
// was rejected outright, while the browser believes it is online, as what it
// most likely is: they send nothing more to those endpoints for
// `BLIND_PAUSE_MS`, and say `paused`. It is a guess, and it is said as one;
// guessing wrong costs a search twenty seconds, and guessing the other way
// costs Scryfall a client that will not take no for an answer. The older
// calls above are left exactly as they were.
const BLIND_PAUSE_MS = 20000;
let blindUntil = 0;
const browserIsOffline = () => typeof navigator !== 'undefined' && navigator?.onLine === false;
const blindPauseRemaining = () => Math.max(0, blindUntil - Date.now());
const blindlyPaused = () => ({
  ok: false, paused: true, status: null,
  error: 'Scryfall is not answering — it may have asked us to slow down. Card searches will try again in a moment.'
});

/**
 * Milliseconds until Scryfall may be asked a question again: what is left of
 * a rate-limit pause it announced, or of the pause taken on its behalf when a
 * request to a two-a-second endpoint was rejected outright. 0 when it is free.
 */
export const scryfallPauseRemaining = () => Math.max(0, pausedUntil - Date.now(), blindPauseRemaining());

const requestFailed = (error, { limited = false } = {}) => {
  if (error?.cancelled) return { ok: false, error: 'cancelled', cancelled: true, paused: false };
  // Asked while the queue is paused, or the request that tripped the pause.
  if (error?.status === 429 || pausedUntil > Date.now()) {
    return { ok: false, error: 'Scryfall asked us to slow down. Card searches are paused for a little while.', paused: true, status: error?.status ?? null };
  }
  // The queue's own failures (timed out, queue full) already read plainly.
  if (error?.stopNetwork) return { ok: false, error: error.message, paused: false, status: error?.status ?? null };
  // What is left is `fetch` itself rejecting. With no network that is what
  // it looks like; with one, on these endpoints, it is what a refusal looks like.
  if (limited && !browserIsOffline()) {
    blindUntil = Date.now() + BLIND_PAUSE_MS;
    return blindlyPaused();
  }
  // The text of a fetch error is the browser's, not ours.
  return { ok: false, error: 'Scryfall did not answer.', paused: false, status: error?.status ?? null };
};
const requestRefused = (status) => ({ ok: false, error: `Scryfall returned status ${status}.`, paused: false, status });
// A 200 that is not the list it should be. Reported as a failure so that
// nobody downstream remembers "no cards" or "no sets" as if it were the answer.
const requestUnreadable = (status) => ({ ok: false, error: 'Scryfall sent something unreadable.', paused: false, status });

/**
 * One page of a Scryfall search, as the raw card objects. A search that
 * matches nothing is HTTP 404 on this endpoint and is an answer (`ok`, no
 * cards), not a failure. `shouldRun` returning false when the request reaches
 * the head of the queue resolves it `cancelled` without a fetch, so a search
 * nobody is waiting for never holds up one somebody is.
 */
export const searchScryfall = async (query, { order = 'edhrec', unique = 'cards', page = 1, shouldRun } = {}) => {
  const text = String(query ?? '').trim();
  // Scryfall answers an empty `q` with a 400. An empty question has an empty
  // answer, and it does not take a request to say so.
  if (!text) return { ok: true, cards: [], total: 0, hasMore: false };
  const pageNumber = Math.max(1, Math.floor(Number(page)) || 1);
  if (blindPauseRemaining() > 0) return blindlyPaused();
  let url;
  try {
    // Text that cannot be written into a URL (half of a surrogate pair) makes
    // `encodeURIComponent` throw, and "never throws" has to hold for that
    // question too. It is the question's fault and not Scryfall's, so it is
    // answered here, before it can be mistaken for a request that was refused.
    url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(text)}` +
      `&order=${encodeURIComponent(order)}&unique=${encodeURIComponent(unique)}&page=${pageNumber}`;
  } catch {
    return { ok: false, error: 'That search could not be written as a request.', paused: false, status: null };
  }
  try {
    const response = await requestScryfall(url, {}, REQUEST_SPACING_MS, { waitForLimit: true, shouldRun });
    if (response.status === 404) return { ok: true, cards: [], total: 0, hasMore: false };
    if (!response.ok) return requestRefused(response.status);
    const data = await response.json();
    if (!Array.isArray(data?.data)) return requestUnreadable(response.status);
    return {
      ok: true,
      cards: data.data,
      total: Number.isFinite(data.total_cards) ? data.total_cards : data.data.length,
      hasMore: data.has_more === true
    };
  } catch (error) {
    return requestFailed(error, { limited: true });
  }
};

/**
 * Cards by exact name through /cards/collection, 75 names a request, as raw
 * objects; `notFound` lists the names Scryfall has no card for, in the
 * caller's own spelling. A failure part-way still carries the `cards` and
 * `notFound` of the requests that were answered.
 *
 * Measured 2026-11-27: the endpoint ignores case and accents and finds a
 * two-faced card by EITHER face's name, but not by its full "Front // Back"
 * name — so a full name is asked for by its front face.
 */
export const fetchScryfallCollection = async (names, { shouldRun } = {}) => {
  const asked = new Map();   // the name as sent, lower-cased → the caller's spelling of it
  (Array.isArray(names) ? names : []).forEach(name => {
    const spelling = typeof name === 'string' ? name.trim() : '';
    const sent = spelling.split(' // ')[0].trim();
    if (sent && !asked.has(sent.toLowerCase())) asked.set(sent.toLowerCase(), { spelling, sent });
  });
  const wanted = [...asked.values()];
  const cards = [];
  const notFound = [];
  const seen = new Set();
  for (let i = 0; i < wanted.length; i += COLLECTION_CHUNK) {
    const chunk = wanted.slice(i, i + COLLECTION_CHUNK);
    if (blindPauseRemaining() > 0) return { ...blindlyPaused(), cards, notFound };
    try {
      const response = await requestScryfall('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers: chunk.map(({ sent }) => ({ name: sent })) })
      }, COLLECTION_SPACING_MS, { waitForLimit: true, shouldRun });
      if (!response.ok) return { ...requestRefused(response.status), cards, notFound };
      const data = await response.json();
      if (!Array.isArray(data?.data)) return { ...requestUnreadable(response.status), cards, notFound };
      // Two names can be one card ("Fire" and "Ice"); it is handed back once.
      data.data.forEach(raw => {
        if (!raw || seen.has(raw.id)) return;
        seen.add(raw.id);
        cards.push(raw);
      });
      (Array.isArray(data.not_found) ? data.not_found : []).forEach(identifier => {
        const miss = asked.get(String(identifier?.name || '').trim().toLowerCase());
        if (miss) notFound.push(miss.spelling);
      });
    } catch (error) {
      return { ...requestFailed(error, { limited: true }), cards, notFound };
    }
  }
  return { ok: true, cards, notFound };
};

/** Every set Scryfall lists, as the raw set objects (one request; not a two-a-second endpoint). */
export const fetchScryfallSets = async ({ shouldRun } = {}) => {
  try {
    const response = await requestScryfall('https://api.scryfall.com/sets', {}, REQUEST_SPACING_MS, { shouldRun });
    if (!response.ok) return requestRefused(response.status);
    const data = await response.json();
    if (!Array.isArray(data?.data)) return requestUnreadable(response.status);
    return { ok: true, sets: data.data };
  } catch (error) {
    return requestFailed(error);
  }
};

/**
 * Cards written into the match cache by name, ahead of a match that will ask
 * for them one by one: `{ ok, notFound, fetched }`, or `{ ok: false, error,
 * paused, notFound }`. Names the cache already holds cost nothing.
 *
 * This is the POLITE way to warm it. The importer's own bulk fetch
 * (`bulkFetchCards`, above) answers a failed batch by asking for every card
 * of it separately — a hundred requests, eight a second, at the very moment
 * Scryfall has said no. A deck built in Brew Night is a hundred names the
 * match cache has never met, saved in one click, so its warm-up goes through
 * `fetchScryfallCollection` instead: two requests for a hundred cards, the
 * two-a-second rule kept, both pauses honoured, and a failure that is simply
 * a failure. What could not be warmed is fetched when the match starts.
 *
 * `printing` (0.101.0) also asks again for a card whose record does not say
 * which printing it is (`hasPrinting`).
 */
export const warmMatchCache = async (names, { shouldRun, printing = false } = {}) => {
  const wanted = [...new Set((Array.isArray(names) ? names : [])
    .map(name => (typeof name === 'string' ? name.split(' // ')[0].trim() : ''))
    .filter(Boolean))]
    .filter(name => {
      const cached = getCachedCard(name);
      return !cached || needsFaceRefresh(cached) || (printing && !hasPrinting(cached));
    });
  if (!wanted.length) return { ok: true, notFound: [], fetched: 0 };
  const found = await fetchScryfallCollection(wanted, { shouldRun });
  // Filed as the importer files them: under the name asked for, which may be
  // a front face, and under the card's own.
  const byNorm = new Map();
  (Array.isArray(found.cards) ? found.cards : []).forEach(raw => {
    const card = extractCardProperties(raw);
    if (!card?.name) return;
    byNorm.set(normalizeName(card.name), card);
    if (card.name.includes(' // ')) byNorm.set(normalizeName(card.name.split(' // ')[0]), card);
  });
  let fetched = 0;
  wanted.forEach(name => {
    const card = byNorm.get(normalizeName(name));
    if (!card) return;
    saveCachedCard(name, card);
    fetched += 1;
  });
  const notFound = Array.isArray(found.notFound) ? found.notFound : [];
  return found.ok
    ? { ok: true, notFound, fetched }
    : { ok: false, error: found.error, paused: found.paused === true, notFound, fetched };
};

/**
 * A card read back from the match cache by name, or null. Synchronous, no
 * request, and READ ONLY: unlike the lookups above, an entry that fails the
 * schema test is left where it lies, so a caller that only wants to look
 * (Brew Night's shelf pack) cannot change what a match will find there.
 */
export const readCachedCard = (name) => {
  if (typeof name !== 'string' || !name.trim()) return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_PREFIX + normalizeName(name)));
    return isCachedCard(parsed) ? parsed : null;
  } catch {
    return null;   // storage unavailable, or an entry that is not JSON
  }
};
