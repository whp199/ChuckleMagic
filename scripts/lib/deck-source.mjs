import {keywordsForFace} from '../../src/engine/printedFaceKeywords.js';
// Shared deck loading for the diagnostic scripts (0.3.3 U1).
//
// deck-report.mjs and coverage-report.mjs both need: parse a decklist, resolve
// every name against Scryfall, and hand the engine a card shape it recognises.
// That is ~90 lines of fiddly format handling — Moxfield's export puts foil
// markers and non-numeric collector numbers in places a naive regex eats — and
// it was hardened in 0.3.1 S2 after silently dropping 23 of 200 cards. One copy.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import pkg from '../../package.json' with { type: 'json' };

// Scryfall asks API clients to identify themselves with a contactable
// User-Agent. The repository URL satisfies that without carrying a
// personal email address in a tracked file.
export const UA = `ChuckleMagic/${pkg.version} (${pkg.homepage})`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Scryfall disk cache (0.7.0 P0).
//
// Every report run re-fetched all 310 card names, which meant a full run cost
// ~30s of network and — the reason this exists — that the instrument could not
// be run CONCURRENTLY at all. Two reports at once, or an agent fan-out probing
// cards in parallel, rate-limit each other into HTTP 429 and the loader threw.
//
// Only POSITIVE results are cached. A negative cache would be sticky: a name
// that failed once for a transient reason would read as permanently missing,
// and "this card does not resolve" is exactly the kind of quiet wrong answer
// §1a's honesty rules exist to prevent. Misses are cheap — the corpus resolves
// 310/310 — so they are simply re-asked.
//
// Cache entries are keyed by the REQUESTED name, not the canonical one, which
// preserves the flavor-name behaviour below (Lórien Brooch is really
// Trailblazer's Boots, and callers look the card up by the deck line).
// `SCRYFALL_NO_CACHE=1` bypasses reads; delete the directory to reset.
const CACHE_DIR = path.resolve(process.cwd(), '.scryfall-cache');

/**
 * Cache key normalisation. A deck line's spelling and Scryfall's canonical
 * spelling differ by case and by diacritics — "Palantir of Orthanc" for
 * "Palantír of Orthanc" — and both must reach the same cache entry or the
 * cache never warms for those cards.
 */
const normName = (s) => String(s).normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const cacheEnabled = () => process.env.SCRYFALL_NO_CACHE !== '1';
const cachePath = (key) =>
  path.join(CACHE_DIR, `${createHash('sha1').update(key).digest('hex')}.json`);

const cacheRead = async (key) => {
  if (!cacheEnabled()) return null;
  try { return JSON.parse(await readFile(cachePath(key), 'utf8')); } catch { return null; }
};

const cacheWrite = async (key, value) => {
  if (!cacheEnabled()) return;
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cachePath(key), JSON.stringify(value));
  } catch { /* a cache that cannot be written is still a working loader */ }
};

/**
 * fetch with backoff on 429. Scryfall asks for ~100ms between requests and
 * answers 429 when several processes ignore that at once; it sends Retry-After
 * when it does. Throwing on the first 429 made the whole report fail on a
 * transient — retry instead, and only throw once the retries are spent.
 */
const fetchWithRetry = async (url, init, attempts = 5) => {
  let wait = 400;
  for (let i = 0; i < attempts; i += 1) {
    const res = await fetch(url, init);
    if (res.status !== 429) return res;
    const after = Number(res.headers.get('retry-after'));
    await sleep(Number.isFinite(after) && after > 0 ? after * 1000 : wait);
    wait *= 2;
  }
  return fetch(url, init);
};

const parseMoxfieldId = (input) => {
  const m = String(input).match(/moxfield\.com\/decks\/([A-Za-z0-9_-]{5,64})/i);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{5,64}$/.test(String(input)) && !String(input).includes('.')) return String(input);
  return null;
};

/**
 * "1 Sol Ring" / "1x Sol Ring" / "1 Felidar Guardian (PLST) AER-19" -> { count, name }.
 *
 * Moxfield's "export for Moxfield" format is `N Name (SET) Collector`, and the
 * collector number is NOT always numeric — `AER-19`, `239p` and `12` all occur.
 * Double-faced cards export as "Front / Back"; Scryfall wants the front face.
 */
export const parseDecklist = (text) => {
  const out = [];
  String(text).split(/\r?\n/).forEach(line => {
    let raw = line.trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('//')) return;
    if (/^(deck|sideboard|commander|companion|maybeboard)\b\s*:?\s*$/i.test(raw)) return;

    // Foil/etched markers, the commander tag and category tags come LAST in
    // an export ("1 Oltec Matterweaver (PW24) 12 *F*", "1 Tasha, Unholy
    // Archmage *CMDR*"), in whatever order the tool writes them, so they are
    // taken off the end until none is left, before the set code.
    for (let before = null; before !== raw;) {
      before = raw;
      raw = raw.replace(/\s*\*(?:[FE]|CMDR)\*\s*$/i, '').replace(/\s*\[[^\]]*\]\s*$/, '').trim();
    }
    // Trailing "(SET) <collector>" — collector may contain letters or a suffix
    raw = raw.replace(/\s*\([A-Za-z0-9]{2,6}\)(?:\s+\S+)?\s*$/, '').trim();

    const m = raw.match(/^(?:(\d+)\s*x?\s+)?(.+)$/);
    if (!m) return;
    let name = m[2].trim();
    if (!name) return;
    // "Blightstep Pathway / Searstep Pathway" -> front face
    name = name.split(/\s+\/\/?\s+/)[0].trim();
    out.push({ count: parseInt(m[1] || '1', 10), name });
  });
  return out;
};

const loadMoxfield = async (id) => {
  const res = await fetch(`https://api.moxfield.com/v2/decks/all/${id}`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' }
  });
  if (!res.ok) {
    const hint = res.status === 403
      ? '\n  Moxfield now sits behind Cloudflare bot protection, which blocks scripted API access.' +
        '\n  Use the deck\'s "Export" button on Moxfield and save the text, then pass the file path instead.'
      : '';
    throw new Error(`Moxfield returned HTTP ${res.status} for "${id}".${hint}`);
  }
  const deck = await res.json();
  const boardLines = (board) => Object.values(board || {})
    .filter(e => e?.card?.name && e.quantity > 0)
    .map(e => ({ count: e.quantity, name: e.card.name }));
  return {
    name: deck.name || id,
    cards: [...boardLines(deck.commanders), ...boardLines(deck.companions), ...boardLines(deck.mainboard)]
  };
};

export const loadDeck = async (spec) => {
  const id = parseMoxfieldId(spec);
  if (id && /moxfield\.com/i.test(spec)) return loadMoxfield(id);
  const text = await readFile(spec, 'utf8');
  return { name: path.basename(spec), cards: parseDecklist(text) };
};

/**
 * A file may hold SEVERAL Moxfield exports separated by blank lines, each
 * deck's commander on its first line (the user's deck-playtest.txt, 0.6.0 E0).
 * Split when that shape is unambiguous: two or more blank-line groups that
 * each parse as a substantial card list. A single deck that merely contains
 * a stray blank line is left whole — one group dominating the line count is
 * not a multi-deck file.
 */
export const splitMultiDeckText = (text) => {
  const groups = String(text).split(/\r?\n\s*\r?\n/)
    .map(g => ({ text: g, cards: parseDecklist(g) }))
    .filter(g => g.cards.length > 0);
  if (groups.length < 2 || groups.some(g => g.cards.length < 10)) return null;
  return groups.map(g => ({
    // The commander is the first line, and it names the deck.
    name: g.cards[0].name,
    cards: g.cards
  }));
};

/** Like loadDeck, but a multi-deck file (deck-playtest.txt) yields one deck each. */
export const loadDecks = async (spec) => {
  const id = parseMoxfieldId(spec);
  if (id && /moxfield\.com/i.test(spec)) return [await loadMoxfield(id)];
  const text = await readFile(spec, 'utf8');
  const multi = splitMultiDeckText(text);
  if (multi) return multi.map(d => ({ ...d, name: `${d.name} (${path.basename(spec)})` }));
  return [{ name: path.basename(spec), cards: parseDecklist(text) }];
};

/**
 * The two preset decks shipped in the repo, as decks.
 *
 * The user's real playtest lists live in gitignored `/deck-*.txt`, so CI has
 * no decks to score unless it uses these. They are script-verified legal
 * 100-card Commander decks, which makes them a stable public baseline that
 * any checkout reproduces.
 */
export const loadPresetDecks = async (engine) => {
  const { PRESETS } = engine.presets;
  return Object.values(PRESETS).map(p => ({
    name: `preset: ${p.name}`,
    cards: parseDecklist(p.decklist)
  }));
};

/**
 * Names -> { found: Map(lowercased name -> Scryfall JSON), missing: [names] }.
 * Scryfall rejects generic User-Agents from scripts, hence UA above.
 */
export const fetchCards = async (names) => {
  const unique = [...new Set(names)];
  const found = new Map();
  const missing = [];
  // requested name (normalised) -> the key this card takes in `found`.
  // Both the cache and the network path fill it, and it is what lets the map
  // be re-keyed into the caller's order at the end.
  const keyOf = new Map();

  // Cache first, keyed by the REQUESTED name. Each entry records the key the
  // cold path would have set in `found` alongside the card, so a warm run
  // reproduces the cold run's map exactly — including its de-duplication,
  // which matters because two requested names can resolve to one card and
  // every analysis built on this map counts its values.
  const toFetch = [];
  for (const name of unique) {
    const hit = await cacheRead(`card:${normName(name)}`);
    if (hit?.key && hit?.card) { found.set(hit.key, hit.card); keyOf.set(normName(name), hit.key); }
    else toFetch.push(name);
  }

  for (let i = 0; i < toFetch.length; i += 75) {
    const batch = toFetch.slice(i, i + 75);
    const res = await fetchWithRetry('https://api.scryfall.com/cards/collection', {
      method: 'POST',
      headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifiers: batch.map(name => ({ name })) })
    });
    if (!res.ok) throw new Error(`Scryfall returned HTTP ${res.status}`);
    const json = await res.json();
    for (const c of (json.data || [])) {
      const key = c.name.toLowerCase();
      found.set(key, c);
      // Scryfall returns a double-faced card's full name even when the
      // request names one face. Cache each explicitly matching requested
      // spelling while retaining one canonical key in the result Map.
      const returnedNames = new Set([c.name, ...(c.card_faces || []).map(face => face.name)]
        .filter(Boolean).map(normName));
      for (const asked of batch.filter(n => returnedNames.has(normName(n)))) {
        keyOf.set(normName(asked), key);
        await cacheWrite(`card:${normName(asked)}`, { key, card: c });
      }
    }
    (json.not_found || []).forEach(x => missing.push(x.name));
    if (i + 75 < toFetch.length) await sleep(120); // Scryfall asks for ~100ms between requests
  }

  // FLAVOR names (0.6.0 E0). /cards/collection never matches a flavor name —
  // "Lórien Brooch" is really Trailblazer's Boots — but /cards/named?exact=
  // does. Retry each miss there before reporting it, and key the hit under
  // the REQUESTED name too, because callers look cards up by the deck line.
  for (const name of [...missing]) {
    const res = await fetchWithRetry(
      `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}`,
      { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    await sleep(120);
    if (!res.ok) continue;
    const c = await res.json();
    if (!c?.name) continue;
    // Requested-name key ONLY: a second key for the canonical name would make
    // the same card object appear twice in found.values(), double-counting it
    // in every analysis built on this map. The cache records that key so the
    // warm path keeps the same promise.
    found.set(name.toLowerCase(), c);
    keyOf.set(normName(name), name.toLowerCase());
    await cacheWrite(`card:${normName(name)}`, { key: name.toLowerCase(), card: c });
    missing.splice(missing.indexOf(name), 1);
  }

  // Re-key in the order the CALLER asked, not the order the answers arrived.
  // Scryfall returns a batch in its own order while the cache returns entries
  // in deck-line order, so without this the same corpus produced two different
  // iteration orders depending only on whether the cache was warm — and the
  // report's tie-broken "top 20 blockers" list visibly changed between runs.
  // An instrument the project steers by has to reproduce.
  const ordered = new Map();
  for (const name of unique) {
    const key = keyOf.get(normName(name));
    if (key && found.has(key) && !ordered.has(key)) ordered.set(key, found.get(key));
  }
  for (const [key, card] of found) if (!ordered.has(key)) ordered.set(key, card);
  found.clear();
  for (const [key, card] of ordered) found.set(key, card);
  return { found, missing };
};

/**
 * The N most-played Commander cards, most-played first (0.3.3 U1 follow-up).
 *
 * Scryfall carries EDHREC's play rank on every card, so this needs no scraping
 * of edhrec.com — same API, same User-Agent rules, no bot protection, and it
 * stays current on its own.
 *
 * `order=edhrec` is an ordinal ranking of how many decks include a card, which
 * has one consequence worth knowing before reading any number built on it:
 * **the top of the list is mostly lands and mana rocks**, because those go in
 * every deck. In the top 200, 86 are lands. Report non-land separately or the
 * headline flatters the engine.
 */
export const fetchTopCommanderCards = async (n = 200) => {
  // The list is an EDHREC RANKING and moves over time, so unlike a card it is
  // cached per-N and is meant to be busted deliberately: SCRYFALL_NO_CACHE=1
  // re-asks, which is what the weekly CI run should do.
  const cached = await cacheRead(`edhrec-top:${n}`);
  if (cached?.cards?.length >= n) return cached.cards.slice(0, n);

  const out = [];
  let page = 1;
  while (out.length < n) {
    const q = encodeURIComponent('legal:commander -is:digital');
    const res = await fetchWithRetry(
      `https://api.scryfall.com/cards/search?q=${q}&order=edhrec&dir=asc&unique=cards&page=${page}`,
      { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Scryfall returned HTTP ${res.status} fetching the EDHREC top list`);
    const json = await res.json();
    (json.data || []).forEach(c => out.push(c));
    if (!json.has_more) break;
    page += 1;
    await sleep(120);
  }
  const cards = out.slice(0, n);
  await cacheWrite(`edhrec-top:${n}`, { cards });
  return cards;
};

/** Scryfall JSON -> the card shape the engine expects. */
export const toEngineCard = (c, index) => {
  const face = c.card_faces?.[0];
  return {
    instanceId: `probe_${index}`,
    // 0.3.2 T1: the engine reads ownership off the card. Probes are the
    // player's, so owner-routed effects land somewhere real.
    owner: 'player',
    name: c.name,
    typeLine: face?.type_line || c.type_line || '',
    rulesText: c.oracle_text ?? face?.oracle_text ?? '',
    // EDHREC cluster 129 — an adventurer is its main face outside the stack (CR 715.4).
    // EDHREC cluster 380 — and so is a prepare card: its spell is cast only as a copy.
    manaCost: ['adventure', 'prepare'].includes(c.layout) ? (face?.mana_cost ?? '') : (c.mana_cost ?? face?.mana_cost ?? ''),
    cmc: c.cmc ?? 0,
    power: c.power ?? face?.power ?? null,
    toughness: c.toughness ?? face?.toughness ?? null,
    loyalty: c.loyalty ?? face?.loyalty ?? null,
    // EDHREC cluster 544 — a battle's printed defense (CR 310.4), on its front face.
    ...((c.defense ?? face?.defense) != null ? { defense: c.defense ?? face?.defense } : {}),
    keywords: keywordsForFace(c),
    colors: face?.colors || c.colors || [],
    // EDHREC cluster 274 — as an imported card has it (services/deckImport.js):
    // a commander's identity is read off it (Path of Ancestry's mana).
    colorIdentity: c.color_identity || [],
    layout: c.layout,
    backRulesText:c.card_faces?.[1]?.oracle_text,
    cardFaces:c.card_faces?.map((f,index)=>({name:f.name,keywords:keywordsForFace(c,index),typeLine:f.type_line,rulesText:f.oracle_text,manaCost:f.mana_cost,
      colors:f.colors,power:f.power,toughness:f.toughness,loyalty:f.loyalty,...(f.defense!=null?{defense:f.defense}:{})}))
  };
};

/** Loads the engine modules through Vite (Node can't resolve src/'s extensionless imports). */
export const loadEngine = async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error' });
  const engine = {
    abilities: await server.ssrLoadModule('/src/engine/abilities.js'),
    // EDHREC cluster 550 — the partner abilities, read where commandPair reads them.
    commanderPermission: await server.ssrLoadModule('/src/engine/commanderPermission.js'),
    // and the companion and draft-only lines that never apply here (engine/deckLines.js).
    deckLines: await server.ssrLoadModule('/src/engine/deckLines.js'),
    planeswalkers: await server.ssrLoadModule('/src/engine/planeswalkers.js'),
    effects: await server.ssrLoadModule('/src/engine/effects.js'),
    statics: await server.ssrLoadModule('/src/engine/statics.js'),
    drawLimits: await server.ssrLoadModule('/src/engine/drawLimits.js'),
    // EDHREC cluster 109 — dredge lives in the draw-replacement module.
    drawReplacements: await server.ssrLoadModule('/src/engine/drawReplacements.js'),
    replacements: await server.ssrLoadModule('/src/engine/replacements.js'),
    triggers: await server.ssrLoadModule('/src/services/triggers.js'),
    landEntry: await server.ssrLoadModule('/src/engine/landEntry.js'),
    modalFaces: await server.ssrLoadModule('/src/engine/modalFaces.js'),
    // EDHREC cluster 380 — a prepare card's spell face, reached while it is prepared.
    prepare: await server.ssrLoadModule('/src/engine/prepare.js'),
    // EDHREC cluster 113 — the aftermath half of a split card is a face the graveyard reaches.
    splitFaces: await server.ssrLoadModule('/src/engine/splitFaces.js'),
    // EDHREC cluster 129 — adventure faces and modal back faces.
    castFaces: await server.ssrLoadModule('/src/engine/castFaces.js'),
    transform: await server.ssrLoadModule('/src/engine/transform.js'),
    // EDHREC cluster 548 — the emblem a permanent gives as it transforms.
    quotedEmblem: await server.ssrLoadModule('/src/engine/quotedEmblem.js'),
    dayNight: await server.ssrLoadModule('/src/engine/dayNight.js'),
    disturb: await server.ssrLoadModule('/src/engine/disturb.js'),
    // EDHREC cluster 544 — a Siege's back face is cast transformed when the battle is defeated.
    battles: await server.ssrLoadModule('/src/engine/battles.js'),
    // EDHREC cluster 260 — More Than Meets the Eye's converted cast.
    convert: await server.ssrLoadModule('/src/engine/convert.js'),
    // getManaProduction / hasKeyword are rungs too — coverage-report scores
    // against them so mana rocks and vanilla creatures aren't called "silent".
    rules: await server.ssrLoadModule('/src/services/rules.js'),
    // 0.6.2 G6 — two more rungs the per-ABILITY measure has to ask, having
    // filed both as dead the first time it ran.
    handSize: await server.ssrLoadModule('/src/engine/handSize.js'),
    abilityTriggers: await server.ssrLoadModule('/src/engine/abilityTriggers.js'),
    events: await server.ssrLoadModule('/src/engine/events.js'),
    rebound: await server.ssrLoadModule('/src/engine/rebound.js'),
    // EDHREC cluster 553 — paradigm's exile and copy (engine/paradigm.js).
    paradigm: await server.ssrLoadModule('/src/engine/paradigm.js'),
    // A spell with several targets, each its own printed "target" (engine/spellSlots.js).
    spellSlots: await server.ssrLoadModule('/src/engine/spellSlots.js'),
    // EDHREC cluster 561 — haunt (engine/haunt.js), recover (engine/recover.js), epic (engine/epic.js).
    haunt: await server.ssrLoadModule('/src/engine/haunt.js'),
    recover: await server.ssrLoadModule('/src/engine/recover.js'),
    epic: await server.ssrLoadModule('/src/engine/epic.js'),
    auras: await server.ssrLoadModule('/src/engine/auras.js'),
    equipment: await server.ssrLoadModule('/src/engine/equipment.js'),
    // 0.7.0 P1 — seedEnterCounters runs an "enters with N counters" clause on
    // the single battlefield-entry path, and nothing downstream of the
    // compiler could see it, so the report scored those clauses dead.
    mutations: await server.ssrLoadModule('/src/engine/mutations.js'),
    abilityCosts: await server.ssrLoadModule('/src/engine/abilityCosts.js'),
    // 0.7.19 — dice replacements and the entry-time roll are executed by
    // engine/dice.js and by nothing the compiler can see, so the report has to
    // ask that module directly (the handSize/equipment precedent).
    dice: await server.ssrLoadModule('/src/engine/dice.js'),
    // EDHREC cluster 287 — Krark's Thumb, the coin flip's replacement, is
    // executed by engine/coins.js the same way.
    coins: await server.ssrLoadModule('/src/engine/coins.js'),
    // Whether a cast does anything at all: asked of the resolver itself.
    unreadEffects: await server.ssrLoadModule('/src/engine/unreadEffects.js'),
    // EDHREC cluster 139 — a gift gate has no emitter of its own; the report
    // asks the promised form (Starfall Invocation's return) as well.
    gift: await server.ssrLoadModule('/src/engine/gift.js'),
    // EDHREC cluster 241 — a control Aura's static is applied by the SBA sweep.
    controlAuras: await server.ssrLoadModule('/src/engine/controlAuras.js'),
    // EDHREC cluster 242 — mayhem's graveyard route.
    mayhem: await server.ssrLoadModule('/src/engine/mayhem.js'),
    // EDHREC cluster 141 — the amount a trigger's event carries.
    eventAmount: await server.ssrLoadModule('/src/engine/eventAmount.js'),
    combat: await server.ssrLoadModule('/src/services/combat.js'),
    castingTiming: await server.ssrLoadModule('/src/engine/castingTiming.js'),
    openingHand: await server.ssrLoadModule('/src/engine/openingHand.js'),
    sba: await server.ssrLoadModule('/src/engine/sba.js'),
    targeting: await server.ssrLoadModule('/src/engine/targeting.js'),
    // 0.7.0 P1 — an as-enters choice (CR 614.12) is a rung too, and the report
    // had never asked it: every such clause sat under a card-level verdict.
    asEnters: await server.ssrLoadModule('/src/engine/asEnters.js'),
    presets: await server.ssrLoadModule('/src/services/presetDecks.js'),
    close: () => server.close()
  };
  return engine;
};
