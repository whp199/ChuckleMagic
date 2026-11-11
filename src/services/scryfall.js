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
const requestScryfall = (url, init = {}, spacing = REQUEST_SPACING_MS) => {
  if (pendingRequests >= MAX_PENDING_REQUESTS)
    return Promise.reject(requestFailure('Scryfall request queue is full.', null, true));
  pendingRequests += 1;
  const pending = requestQueue.then(async () => {
    if (Date.now() < pausedUntil) throw requestFailure('Scryfall requests are paused after rate limiting.', 429, true);
    for (let attempt = 0; attempt < MAX_RATE_LIMIT_ATTEMPTS; attempt += 1) {
      const wait = Math.max(nextRequestAt, cooldownUntil) - Date.now();
      if (wait > 0) await sleep(wait);
      nextRequestAt = Date.now() + spacing;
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
      // Validate that it is a properly formatted card object from our schema
      if (parsed && typeof parsed === 'object' && 'name' in parsed && 'imageUrl' in parsed &&
          (token || !/token|emblem/i.test(parsed.layout||'') && !/^(?:Token|Emblem)\b/i.test(parsed.typeLine||''))) {
        return parsed;
      }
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
const frontFaceKeywords = (raw,isDoubleFaced,index=0) => isDoubleFaced ? keywordsForFace(raw,index) : raw.keywords || [];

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
  let imageUrl = scryfallData.image_uris?.normal || scryfallData.image_uris?.large || '';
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
    
    imageUrl = frontFace.image_uris?.normal || scryfallData.image_uris?.normal || '';
    backImageUrl = backFace.image_uris?.normal || '';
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
      loyalty: face.loyalty ?? null, ...(face.defense != null ? { defense: face.defense } : {}), colors: face.colors || [], imageUrl: face.image_uris?.normal || ''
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
    oracleId: scryfallData.oracle_id
  };
};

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
