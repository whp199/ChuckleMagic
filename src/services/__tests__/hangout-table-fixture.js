// The Brew Night table for tests (0.96.0): a room store and a whole world for
// `createHangoutController`, with no network, no model, no storage and no
// clock in any of it.
//
// The world is the shared black-green pool answering as the real services
// do. Its catalogue reads a search the way Scryfall would — fragment by
// fragment, most played first, 175 a page — and THROWS on a fragment it does
// not know, so no test passes by having part of its question ignored. Its
// engine index and its one commander page are the real rows the turn's own
// tests use. Everything it is asked is written down in `log`, and its clock
// and its ids count up from the same place every time, so two nights played
// on it can be compared line for line.
//
// A helper, not a test: nothing here is collected by the runner.

import { readFileSync } from 'node:fs';
import { canLeadDeck } from '../../engine/commanderPermission';
import { isBasicLand } from '../cardCatalogue';
import { ROLE_QUERIES, THEMES, matchesTheme, matchesTribe, roleOf } from '../cardQuery';
import { declaredCommanders, parseDecklist } from '../decklist';
import { supportOf } from '../engineSupport';
import { createRoom, roomReducer } from '../hangoutRoom';
import { OPPONENTS } from '../opponents';
import { mulberry32 } from '../packCollation';
import { fixtureCards } from './hangout-fixture';

const TURN_DATA = JSON.parse(readFileSync(new URL('./fixtures/hangout-tools.json', import.meta.url), 'utf8'));

/** The engine index, cut down to the rows that name a card of the pool. */
export const SUPPORT_INDEX = TURN_DATA.support;

/** The one commander page the world holds: Meren of Clan Nel Toth's, as `fetchCommanderPage` resolves it. */
export const MEREN_PAGE = TURN_DATA.synergy;

/** Seven o'clock on the evening the pool was recorded. */
export const START = Date.parse('2026-11-27T19:00:00.000Z');

const PERSONAS = Object.fromEntries(OPPONENTS.map(persona => [persona.id, persona]));

// ─── A room store ───────────────────────────────────────────────────────────

/** A new room for a test: these guests, this seed, no brief and no cards. */
export const roomFor = (guests = ['liliana', 'nissa', 'jace'], seed = 7) => createRoom({ id: `room-${seed}`, seed, guests, now: START });

/**
 * A store that applies an action the moment it is dispatched, as a plain
 * store does. `actions` is every action it was sent, in order.
 */
export const storeOf = (room) => {
  let held = room;
  const actions = [];
  return {
    getRoom: () => held,
    dispatch: (action) => {
      actions.push(action);
      held = roomReducer(held, action);
    },
    actions
  };
};

/**
 * A store that applies nothing until `flush()` — a screen's reducer, which
 * shows a dispatch only when it next draws. `getRoom` answers the room as it
 * was last drawn.
 */
export const laggingStoreOf = (room) => {
  let drawn = room;
  let queued = [];
  const actions = [];
  return {
    getRoom: () => drawn,
    dispatch: (action) => {
      actions.push(action);
      queued.push(action);
    },
    flush: () => {
      drawn = queued.reduce(roomReducer, drawn);
      queued = [];
      return drawn;
    },
    actions
  };
};

// ─── The pool as Scryfall ───────────────────────────────────────────────────

const RARITIES = ['common', 'uncommon', 'rare', 'special', 'mythic', 'bonus'];

const fold = (name) => String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

const mostPlayedFirst = (a, b) => (a.edhrecRank ?? Infinity) - (b.edhrecRank ?? Infinity) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

const words = (one) => `${one.rulesText}\n${one.backRulesText}`.toLowerCase();

/**
 * Whether a card answers a search, read fragment by fragment. Each fragment
 * read is taken out of the query; whatever is left at the end is a fragment
 * this catalogue does not know, and that is an error, not a pass.
 */
export const answers = (one, query) => {
  let rest = ` ${query} `;
  const said = (fragment) => {
    if (!rest.includes(` ${fragment} `)) return false;
    rest = rest.replace(` ${fragment} `, ' ');
    return true;
  };
  const read = (pattern) => {
    const found = rest.match(pattern);
    if (found) rest = rest.replace(found[0], ' ');
    return found;
  };
  let fits = true;
  // Rule 0's two other pools: only what the format keeps out, or (no word at all) every card.
  if (said('-legal:commander') && one.legalCommander === 'legal') fits = false;
  if (said('legal:commander') && one.legalCommander !== 'legal') fits = false;
  said('prefer:usd-low');
  if (said('-t:basic') && isBasicLand(one)) fits = false;
  // "Somebody only Rule 0 lets lead": a commander the list keeps out, or a planeswalker with no commander line.
  if (said('((-legal:commander is:commander) or (t:planeswalker -is:commander))')
    && !(canLeadDeck(one) ? one.legalCommander !== 'legal' : /\bPlaneswalker\b/.test(one.typeLine))) fits = false;
  if (said('(is:commander or t:planeswalker)') && !canLeadDeck(one) && !/\bPlaneswalker\b/.test(one.typeLine)) fits = false;
  if (said('is:commander') && !canLeadDeck(one)) fits = false;
  for (const [role, { tag, text }] of Object.entries(ROLE_QUERIES)) {
    if ((said(tag) || said(text)) && roleOf(one) !== role) fits = false;
  }
  for (const theme of THEMES) {
    if (((theme.tag && said(theme.tag)) || said(theme.text)) && !matchesTheme(one, theme.key)) fits = false;
  }
  // The probe's own fragment, once the roles (which carry it too) are read.
  if (said('-t:land') && /\bLand\b/.test(one.typeLine)) fits = false;
  const identity = read(/ id<=([wubrgc]+) /);
  if (identity && !one.colorIdentity.every(colour => identity[1].toUpperCase().includes(colour))) fits = false;
  // Scryfall matches a price cap on any of a card's three prices. The room's
  // cap and an ask's own may both be in the question.
  for (let price = read(/ usd<=([\d.]+) /); price; price = read(/ usd<=([\d.]+) /)) {
    const cap = Number(price[1]);
    if (![one.usd, one.usdFoil, one.usdEtched].some(usd => usd !== null && usd <= cap)) fits = false;
  }
  const rarity = read(/ r<=([a-z]+) /);
  if (rarity && RARITIES.indexOf(one.rarity) > RARITIES.indexOf(rarity[1])) fits = false;
  const manaValue = read(/ mv<=(\d+) /);
  if (manaValue && one.cmc > Number(manaValue[1])) fits = false;
  const parity = read(/ \(mv:(odd|even) or t:land\) /);
  if (parity && !/\bLand\b/.test(one.typeLine) && (one.cmc % 2 === 1) !== (parity[1] === 'odd')) fits = false;
  const initial = read(/ \(name:\/\^([a-z0-9])\/ or t:land\) /);
  if (initial && !/\bLand\b/.test(one.typeLine) && !fold(one.frontName).startsWith(initial[1])) fits = false;
  const sets = read(/ \(?set:([a-z0-9]+(?: or set:[a-z0-9]+)*)\)? /);
  if (sets && !sets[1].split(' or set:').includes(one.set)) fits = false;
  const tribe = read(/ \(t:\/\\b([a-z ]+)\\b\/ or o:\/\\b[a-z ]+\\b\/ or o:\/\\b[a-z ]+\\b\/\) /);
  if (tribe && !matchesTribe(one, tribe[1])) fits = false;
  // What the player typed in the Any-card box: a name, or words on a card.
  const typed = read(/ \(name:"([^"]+)" or o:"[^"]+"\) /);
  if (typed && !fold(one.name).includes(typed[1]) && !words(one).includes(typed[1])) fits = false;
  for (let type = read(/ t:([a-z-]+) /); type; type = read(/ t:([a-z-]+) /)) {
    if (!one.typeLine.toLowerCase().includes(type[1])) fits = false;
  }
  const text = read(/ o:"([^"]+)" /);
  if (text && !words(one).includes(text[1])) fits = false;
  if (rest.trim()) throw new Error(`The test catalogue cannot read "${rest.trim()}" in: ${query}`);
  return fits;
};

const PAGE = 175;

// ─── A world ────────────────────────────────────────────────────────────────

/**
 * Everything a controller is handed, standing on the pool: `{ deps, log,
 * storage, cards, goOffline, goOnline, setConfig }`. `log` holds every search,
 * name lookup, commander page, set pool, save, Deck Box entry, decklist
 * resolved, wait and model step asked for. The provider is Practice Mode
 * unless `config` says otherwise; `step` is the model for a test that has one.
 */
export const worldOf = ({ cards = fixtureCards(), config = { provider: 'practice', apiKey: '' }, step, profile = {}, shelf = [] } = {}) => {
  const log = { searches: [], lookups: [], pages: [], pools: [], saves: [], decks: [], resolved: [], prewarmed: [], waits: [], steps: [] };
  const storage = new Map();
  const byId = new Map(cards.map(one => [one.id, one]));
  const named = (name) => cards.find(one => fold(one.name) === fold(name) || fold(one.frontName) === fold(name)) || null;
  let online = true;
  let aiConfig = config;
  let at = START;
  let made = 0;

  const down = () => ({ ok: false, cards: [], total: 0, hasMore: false, error: 'Scryfall did not answer.', paused: false });

  const deps = {
    searchCatalogue: async (query, options = {}) => {
      if (typeof options.shouldRun === 'function' && options.shouldRun() === false) {
        return { ok: false, cards: [], total: 0, hasMore: false, error: 'cancelled', paused: false, cancelled: true };
      }
      log.searches.push({ query, page: options.page || 1 });
      if (!online) return down();
      const found = cards.filter(one => answers(one, query)).sort(mostPlayedFirst);
      const from = ((options.page || 1) - 1) * PAGE;
      return { ok: true, cards: found.slice(from, from + PAGE), total: found.length, hasMore: from + PAGE < found.length };
    },
    resolveNames: async (names) => {
      log.lookups.push([...names]);
      const byName = Object.create(null);
      const notFound = [];
      const unchecked = [];
      names.forEach(name => {
        const found = named(name);
        if (found) byName[name] = found;
        else if (online) notFound.push(name);
        else unchecked.push(name);
      });
      const answered = names.map(name => byName[name]).filter(Boolean);
      // Offline, the names the registry never met could not be asked about.
      return unchecked.length
        ? { ok: false, cards: answered, notFound, byName, unchecked, error: 'Scryfall did not answer.', paused: false }
        : { ok: true, cards: answered, notFound, byName };
    },
    loadSetPool: async (code) => {
      log.pools.push(code);
      if (!online) return { ok: false, cards: [], error: 'Scryfall did not answer.', paused: false };
      return { ok: true, cards: cards.filter(one => one.set === code) };
    },
    listBoosterSets: async () => (online
      ? { ok: true, sets: [...new Set(cards.map(one => one.set))].map(code => ({ code, name: cards.find(one => one.set === code).setName, releasedAt: '2026-01-01', cardCount: cards.filter(one => one.set === code).length, iconSvgUri: '', setType: 'expansion' })) }
      : { ok: false, sets: [], error: 'Scryfall did not answer.', paused: false }),
    shelfCards: () => shelf,
    prewarmNames: async (names) => {
      log.prewarmed.push([...names]);
      return { ok: true, notFound: [] };
    },
    knownCard: (id) => byId.get(id) || null,
    fetchCommanderPage: async (name, options = {}) => {
      log.pages.push({ name, options });
      if (!online) return { ok: false, reason: 'network' };
      // The one page on record, and only its plain form: no budget tier.
      return name === 'Meren of Clan Nel Toth' && !options.tier && !options.theme ? structuredClone(MEREN_PAGE) : { ok: false, reason: 'missing' };
    },
    supportOf: (one) => supportOf(one, SUPPORT_INDEX),
    getConfig: () => aiConfig,
    personaOf: (id) => PERSONAS[id] || null,
    profile,
    saveRoom: async (room) => {
      log.saves.push(room);
      return { ok: true };
    },
    rememberDeck: async (entry) => {
      const kept = { id: `deck-${log.decks.length + 1}`, ...entry };
      log.decks.push(kept);
      return kept;
    },
    // The home screen's importer, standing on the pool: every name found, or
    // the list comes back to be fixed.
    resolveDecklist: async (text) => {
      log.resolved.push(text);
      const names = parseDecklist(text);
      if (!online || names.some(name => !named(name))) return { status: online ? 'fix' : 'error', names, unresolved: [] };
      const deck = names.map(name => ({ ...named(name) }));
      const leaders = new Set();
      // As the importer does: a card the list itself names leads, then the cards the rules let lead.
      const said = declaredCommanders(text).map(name => deck.find(one => fold(one.frontName) === fold(name) || fold(one.name) === fold(name)))
        .filter(one => one && !leaders.has(one.name) && leaders.add(one.name));
      return { status: 'ok', names, deck, commanders: [...said, ...deck.filter(one => canLeadDeck(one) && !leaders.has(one.name) && leaders.add(one.name))] };
    },
    storage: { setItem: (key, value) => storage.set(key, value) },
    now: () => {
      at += 1000;
      return at;
    },
    id: (stem) => {
      made += 1;
      return `${stem}-${made}`;
    },
    rng: mulberry32,
    wait: async (ms) => {
      log.waits.push(ms);
      at += ms;
    },
    ...(step ? {
      step: async (prompt, options) => {
        log.steps.push({ prompt, persona: options.persona });
        return step(prompt, options);
      }
    } : {})
  };

  return {
    deps,
    log,
    storage,
    cards,
    goOffline: () => { online = false; },
    goOnline: () => { online = true; },
    setConfig: (next) => { aiConfig = next; }
  };
};
