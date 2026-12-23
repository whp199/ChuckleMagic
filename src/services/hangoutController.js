// src/services/hangoutController.js — the night itself: everything the Brew
// Night screen calls, and the one place its modules meet (0.96.0).
//
// THE PROBLEM THIS SOLVES. Brew Night is a dozen modules that each do one
// thing well and know nothing of each other: a reducer that holds the room, a
// catalogue that fetches cards, a collation that fills a pack, a director that
// says who speaks, a turn that asks a model, a scripted partner for when there
// is none, a gate, a store. A night is what happens when they run in the
// right ORDER — the beat counted before anybody looks, every guest's look
// before one of them speaks, the cards dealt before the speaker is asked to
// choose, the offers checked before they are shown, the room saved after.
// Leave that order to a screen and it is written again in every handler, a
// little differently in each; a button that forgot one step is a guest
// answering a question about cards nobody dealt.
//
// So the order is written HERE, once, and with no screen in it. The
// controller is handed the room by two functions (`getRoom`, `dispatch`) and
// the world by a bag of `deps` — the catalogue, the model, the store, the
// clock — and a whole night can be played in a test with none of them real.
//
// Eight choices shape it:
//
//   * PRESENCE NOW, SPEECH IN TURN. Everything the player does is a BEAT. The
//     first half of a beat is instant and free: the beat is counted, the
//     director is asked, and every guest's look at what just happened goes to
//     the screen (`onPresence`) before the call returns. Only then, and
//     only for the six kinds of event worth a line, is one guest's turn put
//     in the queue.
//   * TWO LANES, EACH ONE AT A TIME. The TALK lane carries the guests' turns
//     and nothing else, so no two model calls are ever in the air together —
//     a free key and a single-slot local server both need that. The DESK lane
//     carries the table's own slow work: a brief being probed, a pack being
//     collated, a list being seated, a save. A pack opens while a guest is
//     still thinking, and a save never waits on a model.
//   * THE NEWEST QUESTION WINS. A message typed, or a row asked for, while a
//     guest is thinking abandons the turn in flight: the guest was answering
//     the last thing, and the player has moved on. An abandoned turn posts
//     nothing and blames nobody. Nothing on the desk lane is ever abandoned —
//     least of all a save.
//   * THE GATE IS ASKED TWICE. A guest's offers were let in by the room as it
//     stood when the guest started thinking. A model takes seconds, and the
//     player does not sit still: an offer the deck has overtaken by the time
//     the answer lands is dropped here, rather than shown as a button the
//     reducer could only refuse.
//   * THE CONTROLLER STAMPS WHAT A REDUCER CANNOT KNOW. The reducer is pure,
//     so the time, the ids and what the engine index says of a card arrive on
//     the action. They are put there in this file and nowhere else.
//   * THE APP SPEAKS OUT OF CHARACTER, ONCE. What went wrong — Scryfall not
//     answering, a model failing, the table's calls spent — is a notice in
//     the transcript in the app's own plain words, and is not repeated on
//     every click while it stays true.
//   * PACKS ARE FOR FUN. They are never rationed and never a fence: the lists
//     a Brew pack is dealt from are fetched once for an identity and a theme
//     (inside the brief's sets, where it keeps to some: a set decides which
//     printing comes back), the rest of the brief is applied to them here (a
//     budget moves; a list of ramp spells does not) — all of it but "only
//     what we opened", which is a rule about the deck and would otherwise
//     refuse every card a pack could deal — and the deck is built from the
//     whole card pool: a search, a guest's spread and a pasted list reach
//     cards no pack ever held.
//   * A BUDGET IS FOR A HUNDRED CARDS. The gate only asks whether a card
//     still fits under the total, so a table left to itself spends a
//     hundred-dollar budget on its first twenty cards and then has nothing to
//     finish the deck with. Under a deck budget the table is therefore dealt
//     with THRIFT: a spread, a guest's own search and a Brew pack hold no
//     card dearer than a few times what each seat still to fill can spend,
//     and a Legends pack no leader dearer than a third of the whole. It
//     narrows what is dealt, never what the player may add.
//
// THE STORE MAY LAG. A screen keeps the room in a reducer of its own and
// hands `getRoom` a reference it refreshes when it next draws, so a dispatch
// is not always visible the moment it returns. The controller therefore reads
// through `room()`: when the store has not moved, the reducer — which is
// pure — says where it will be, and that is what the next step reads. A store
// that applies an action at once is simply read.
//
// NEVER THROWS. Every method resolves `{ ok, … }`. A dependency that is
// missing, fails or throws is an answer of `ok: false`, and the room is left
// as the last good action left it.

import { BASIC_FOR, ROLES } from './hangoutTypes';
import { getAiConfig } from './aiConfig';
import {
  frontNameOf, knownCard, listBoosterSets, loadSetPool, priceOf, prewarmNames, resolveNames, searchCatalogue, shelfCards
} from './cardCatalogue';
import { buildSearchQuery, identityClause, roleOf, sanitizeQueryText } from './cardQuery';
import { resolveDecklist } from './deckImport';
import { rememberDeck } from './deckLibrary';
import { storageAdvice } from './savedData';
import { declaredCommanders, parseDecklistLine } from './decklist';
import {
  DEEP_CUT_RANK, autoFill, balanceBasics, deckBlurb, deckLegality, deckNameOf, deckStats, deckText, handoffKeys, skeletonFor
} from './deckRules';
import { fetchCommanderPage, synergyNames } from './edhrec';
import { loadSupportIndex, supportOf as supportFromIndex } from './engineSupport';
import { HANGOUT_FAILURE, HANGOUT_LIMITS, runWalkerTurn } from './hangoutAi';
import {
  CONSTRAINT_KINDS, DECK_SIZE, PROBE_FLOOR, admitCard, backgroundOf, commanderOf, constraintClauses, dealBrief as dealBriefParts,
  deckCardsOf, deckCount, identityOf, judgeProbe, normalizeConstraint, normalizeConstraints, probeQueries, ruleZeroOn, spendOf,
  supportLevelOf
} from './hangoutConstraints';
import { createPacer, localVotes, pickAside, planBeat } from './hangoutDirector';
import { lineFor } from './hangoutLines';
import { practiceStep } from './hangoutPractice';
import { ROOM_LIMITS, act, roomReducer } from './hangoutRoom';
import { saveRoom } from './hangoutStore';
import { scoreCard, tasteOf } from './hangoutTaste';
import { dealSpread, normalizeAsk, runReadTool, spreadFromPack } from './hangoutTools';
import { getOpponent } from './opponents';
import {
  BREW_SLOTS, mulberry32, openSetPack, planBrewPack, planGuestPack, planLegendsPack, seedFrom, shelfPack
} from './packCollation';
import { loadPreferences } from './preferences';
import { backgroundPair, canLeadDeck, chooseBackground, commandPair, isBackground, takesSecondCommander } from '../engine/commanderPermission';

// ─── The numbers ────────────────────────────────────────────────────────────

/**
 * The table's own bounds: how often a brief that cannot be built is dealt
 * again, how many of a turn's refusals are said one by one, how a Legends pack
 * is made up, how few cards a list may be left with before one more page of
 * it is fetched, how thrifty the dealing is under a deck budget (`thrift`
 * times what a seat still to fill can spend; a commander at most one part in
 * `leaderShare` of the whole), and how much the controller keeps in hand
 * between clicks.
 */
export const TABLE_LIMITS = Object.freeze({
  briefRedeals: 2,
  refusalNotices: 4,
  legends: 5,
  themedLegends: 3,
  synergy: 40,
  thinList: 12,
  thrift: 3,
  leaderShare: 3,
  lists: 96,
  handed: 2000,
  message: 1000
});

// What the app says for itself. Out of character, plain, and never a
// provider's or a server's own words.
const SAID = Object.freeze({
  scryfall: 'Scryfall is not answering. Your pool, your deck and the shelf pack still work.',
  capped: (calls) => `This table has used its ${calls} AI calls. Scripted lines from here.`,
  unsaved: 'The room could not be saved just now. It will be tried again after the next change.',
  noLegends: 'No legend fits the brief as it stands, so there is no Legends pack to open.',
  noBrew: 'Every card that fits the brief has been opened already, so there is nothing left to deal.',
  noShelf: 'The shelf is bare. It holds the built-in decks\' cards once one of them has been played.',
  noSet: 'That set has no booster cards on record.',
  shortPack: 'That pack came up short: the brief leaves few cards to deal.',
  noCommander: 'Crown a commander first — the deck is filled round it.',
  noColours: 'Crown a commander first, so the room knows which basic lands to hand out.',
  noBasics: (names) => `The room could not fetch ${joined(names)} just now, so no basic lands were handed out. Try Fill basics again in a moment.`,
  notFetched: 'Saved, but the table could not fetch its cards — try Play again when you are online.',
  notKept: 'The Deck Box could not keep the deck.',
  notRemembered: 'Saved, but this browser would not remember the table for the home screen.'
});

const PACK_LABELS = Object.freeze({ legends: 'Legends pack', brew: 'Brew pack', shelf: 'Shelf pack' });

// A page of a Scryfall search, and roughly how many cards EDHREC ranks. The
// second is only used to guess which page of a search holds the cards past a
// rank: a wrong guess deals a thinner pack, never a wrong card.
const PAGE_SIZE = 175;
const RANKED_POOL = 30000;

// The prices a thrifty cap is rounded up to. A cap that moved with every card
// added would make every search a new question, and none of them would ever
// be answered from the catalogue's memory.
const PRICE_STEPS = Object.freeze([0.25, 0.5, 1, 2, 3, 5, 10, 25, 50, 100, 250, 500, 1000]);

// What a look on a guest's face says about an offer it is looking at. A
// laugh is neither a tick nor a cross.
const VOTE_FOR = Object.freeze({ love: 'yes', want: 'yes', meh: 'no', nope: 'no' });

// The jobs a deck has a row for, in the order a pack reveals them.
const ROLE_LISTS = Object.freeze(['ramp', 'draw', 'removal', 'wipe', 'land', 'win']);

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const isRoom = (value) => isObject(value) && isObject(value.deck) && isObject(value.brief) && isObject(value.cards);
const isCard = (card) => isObject(card) && typeof card.id === 'string' && card.id !== '' && typeof card.name === 'string';

// Singleton is counted on the oracle id, so "the same card" is too.
const keyOf = (card) => card?.oracleId || card?.id || '';
const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || 'That card';

// A card id can be any string a save file held, "constructor" included.
const cardAt = (room, id) => (typeof id === 'string' && id && Object.hasOwn(room.cards, id) ? room.cards[id] || null : null);

// A name as two spellings of it are compared.
const fold = (name) => String(name ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const counted = (n, word) => `${grouped(n)} ${word}${n === 1 ? '' : 's'}`;
const joined = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const listed = (names) => (names.length <= 4 ? joined(names) : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`);

const uniqueByKey = (cards) => {
  const seen = new Set();
  return cards.filter(card => {
    const key = keyOf(card);
    if (!isCard(card) || !key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Two lists that are each most played first, as one that still is — near
// enough: a card from each in turn.
const interleaved = (lists) => {
  const out = [];
  const longest = Math.max(0, ...lists.map(list => list.length));
  for (let i = 0; i < longest; i += 1) for (const list of lists) if (i < list.length) out.push(list[i]);
  return uniqueByKey(out);
};

// A map that forgets its oldest entry past a limit.
const keep = (map, key, value, limit) => {
  map.delete(key);
  map.set(key, value);
  while (map.size > limit) map.delete(map.keys().next().value);
};

// What an abandoned wait resolves to, in place of whatever it was waiting on.
const GONE = Symbol('gone');

// A promise raced against a signal: the answer, or GONE the moment the signal
// fires. A dependency that ignores the signal still cannot hold the lane.
const unlessGone = (promise, signal) => new Promise((resolve) => {
  if (signal.aborted) {
    resolve(GONE);
    return;
  }
  const onAbort = () => resolve(GONE);
  signal.addEventListener('abort', onAbort, { once: true });
  Promise.resolve(promise).then(
    (value) => {
      signal.removeEventListener('abort', onAbort);
      resolve(value);
    },
    () => {
      signal.removeEventListener('abort', onAbort);
      resolve(null);
    }
  );
});

// One thing at a time, in the order asked. A job that throws — none is
// expected to — is answered with `fallback`, so the jobs behind it still run.
const lane = () => {
  let tail = Promise.resolve();
  let load = 0;
  return {
    run: (job, fallback) => {
      load += 1;
      const next = tail.then(job).catch(() => fallback).finally(() => { load -= 1; });
      tail = next;
      return next;
    },
    busy: () => load > 0,
    settled: () => tail
  };
};

// The signal of a turn nobody can abandon.
const NEVER = new AbortController().signal;

const FAILED = Object.freeze({ ok: false, error: 'Something at the table went wrong. Nothing was changed.' });
const NO_ROOM = Object.freeze({ ok: false, error: 'There is no room to do that in.' });

// ─── The real world ─────────────────────────────────────────────────────────

/**
 * The controller's dependencies, wired to the real ones: Scryfall through the
 * card catalogue, EDHREC, the engine index (read as "not measured" until it
 * has loaded), the saved AI settings, the persona roster, the player's
 * profile, the room store, the Deck Box, the decklist importer, the browser's
 * storage, the clock, and a seeded random source. Every one can be replaced:
 * `createHangoutController({ deps: { ...defaultHangoutDeps(), now: myClock } })`.
 */
export const defaultHangoutDeps = () => {
  let index = null;
  let made = 0;
  loadSupportIndex().then(loaded => { index = loaded; }).catch(() => { /* every card stays "not measured" */ });
  return {
    searchCatalogue,
    resolveNames,
    loadSetPool,
    listBoosterSets,
    shelfCards,
    prewarmNames,
    knownCard,
    fetchCommanderPage,
    supportOf: (card) => supportFromIndex(card, index),
    getConfig: () => getAiConfig(),
    // The roster answers an id it does not know with its default persona; a
    // guest is only the persona whose id it actually is.
    personaOf: (id) => {
      const persona = getOpponent(id);
      return persona && persona.id === id ? persona : null;
    },
    profile: () => loadPreferences().playerProfile,
    saveRoom,
    rememberDeck,
    resolveDecklist,
    storage: { setItem: (key, value) => localStorage.setItem(key, value) },
    now: () => Date.now(),
    id: (stem = 'id') => `${stem}-${Date.now().toString(36)}-${(made += 1).toString(36)}`,
    rng: mulberry32,
    wait: (ms) => new Promise(resolve => setTimeout(resolve, ms))
  };
};

// ─── The controller ─────────────────────────────────────────────────────────

/**
 * The night, headless. `getRoom()` hands over the room and `dispatch(action)`
 * changes it (the reducer is `roomReducer`; nothing else may write the room).
 * `deps` are the world — see `defaultHangoutDeps`, which is what is used when
 * none are given; a dependency left out of a `deps` that IS given is simply
 * not available, and what needs it answers `ok: false`.
 *
 * `onPresence(reactions, { kind, bigPull })` is told every guest's look at
 * what just happened, at once: `reactions` are `{ guestId, cardId, feeling,
 * mood }`. `onTurn({ guestId, phase, role })` follows the one guest who is
 * answering: 'dealing' while cards are fetched, 'thinking', then 'done'.
 * `onBrief(brief)` is handed the brief on the table awaiting a handshake, and
 * null once it is accepted.
 *
 * Every method resolves `{ ok, … }` and none rejects; `cancel`, `dispose`,
 * `busy`, `scripted`, `mute` and `pendingBrief` answer at once. A method that may have a
 * guest speak resolves when that guest has spoken, with `spoke`.
 *
 *   sit()                          every guest's scripted greeting, once per room → { greeted }
 *   dealBrief({ locked })          a brief, probed, dealt again where too tight, pitched → { brief }
 *   pendingBrief()                 the brief dealt and not yet shaken on, or null
 *   acceptBrief(brief?)            makes it the room's → { spoke }
 *   skipBrief()                    puts the dealt brief away un-agreed
 *   setRule(constraint) / removeRule(kind) / probe()
 *   openPack(kind, { setCode, by, label, onProgress })   'legends' | 'brew' | 'guest' | 'set' | 'shelf' → { packId, pack, short }
 *   reveal(packId, count) / revealAll(packId)            `count` is how many are face up → { revealed, done, spoke }
 *   say(text, { to }) / ask(role)  → { spoke }; either abandons the turn in flight
 *   crown(card, { override }) / add(card, { override, role }) / remove(cardId)   a card is its id or its record → { refusal? }
 *   take(offerId, { override }) / pass(offerId)
 *   rename(name) / setRole(cardId, role) / setQty(cardId, qty, { override })   the deck's paper; no beat, no line
 *   bench(card, reason) / unbench(cardId) / undo()                             the Maybe board, and one step back
 *   background(card | null, { override }) / show(view)                         a Background beside the commander; 'packs' | 'build'
 *   weirder() / like(card) / dislike(card) / forget(wishId) / dismiss()        steering, a remembered wish, the gate's last sentence
 *   fillBasics()                   → { added, basics }
 *   finishForMe()                  → { added, unfilled }
 *   finish()                       every guest's verdict, and the names they offer → { spoke }
 *   save()                         legal decks only → { deckId } | { error, issues }
 *   playNow()                      save, resolve, hand over to the home screen → { deckId } | { saved, error }
 *   search(ask, { free, page })    the player's own search → { cards, total, hasMore, query } | { error, paused?, cancelled? }
 *   listSets({ today })            the sets a pack can be opened from → { sets }
 *   importList(text)               → { added, benched: [{ name, reason }], notFound, unchecked? }
 *   more() / reconnect()           thirty more model calls / the models given another go
 *   mute(guestId, on)              a muted guest looks and votes, and does not speak
 *   persist()                      saves the room as it stands, now
 *   cancel() / dispose() / busy() / scripted() / idle()
 */
export const createHangoutController = ({
  getRoom, dispatch, deps, onTurn = () => {}, onPresence = () => {}, onBrief = () => {}
} = {}) => {
  const wired = isObject(deps) ? deps : defaultHangoutDeps();
  const talk = lane();
  const desk = lane();
  const muted = new Set();
  const lists = new Map();     // what a pack is dealt from, by question — as fetched, before the brief is applied
  const handed = new Map();    // cards the player has been shown that the room does not hold yet, by id

  let disposed = false;
  let epoch = 0;               // goes up when the player moves on; a turn queued before that is not taken
  let flight = null;           // the AbortController of the turn in flight, or of the last one to land
  let greeted = false;
  let pending = null;          // the brief dealt and not yet shaken on
  let pitched = '';            // which brief a guest has already said their piece about
  let deals = 0;
  let searching = 0;
  let scryfallDown = false;
  let unsavedSaid = false;
  let made = 0;
  let background = Promise.resolve();

  // ── The room, and the one way to change it ──

  let base = null;             // the store's room when the controller last looked
  let ahead = null;            // that room with everything sent since applied, while the store has not caught up

  const room = () => {
    const real = typeof getRoom === 'function' ? getRoom() : null;
    if (real !== base) {
      base = real;
      ahead = null;
    }
    return ahead || real;
  };

  const send = (action) => {
    if (disposed || typeof dispatch !== 'function') return;
    const before = room();
    dispatch(action);
    const real = getRoom();
    if (real !== base) {
      // Applied at once: the store is the truth.
      base = real;
      ahead = null;
      return;
    }
    // Not applied yet. The reducer is pure, so this is where the store will be.
    const next = roomReducer(before, action);
    if (next !== before) ahead = next;
  };

  // ── The world, asked safely ──

  // A dependency's answer, or null when there is none to ask or it threw.
  const call = async (name, ...args) => {
    if (typeof wired[name] !== 'function') return null;
    try {
      return await wired[name](...args);
    } catch {
      return null;
    }
  };

  const clock = () => {
    if (typeof wired.now === 'function') {
      try {
        const at = wired.now();
        if (typeof at === 'number' || typeof at === 'string' || at instanceof Date) return at;
      } catch { /* the wall clock below */ }
    }
    return Date.now();
  };

  const nextId = (stem) => {
    if (typeof wired.id === 'function') {
      try {
        const id = wired.id(stem);
        if (typeof id === 'string' && id) return id;
      } catch { /* the counted id below will do */ }
    }
    made += 1;
    return `${stem}-${new Date(clock()).getTime().toString(36)}-${made.toString(36)}`;
  };

  const rngFor = (seed) => {
    if (typeof wired.rng === 'function') {
      try {
        const draw = wired.rng(seed);
        if (typeof draw === 'function') return draw;
      } catch { /* the room's own generator below */ }
    }
    return mulberry32(seed);
  };

  const supportOf = (card) => {
    if (typeof wired.supportOf !== 'function') return { level: 'unknown' };
    try {
      return wired.supportOf(card) ?? { level: 'unknown' };
    } catch {
      return { level: 'unknown' };
    }
  };

  const levelOf = (card) => supportLevelOf(card, supportOf);

  const configNow = () => {
    if (typeof wired.getConfig !== 'function') return null;
    try {
      const config = wired.getConfig();
      return isObject(config) ? config : null;
    } catch {
      return null;
    }
  };

  const profileNow = () => {
    try {
      const profile = typeof wired.profile === 'function' ? wired.profile() : wired.profile;
      return isObject(profile) ? profile : {};
    } catch {
      return {};
    }
  };

  const personaOf = (id) => {
    if (typeof wired.personaOf !== 'function') return null;
    try {
      const persona = wired.personaOf(id);
      return isObject(persona) && persona.id === id ? persona : null;
    } catch {
      return null;
    }
  };

  // Everybody really at the table, by id. A guest whose persona the roster
  // no longer holds has a chair and no voice.
  const tableOf = (view) => Object.fromEntries(listOf(view.guests).map(id => [id, personaOf(id)]).filter(([, persona]) => persona));

  const seatsOf = (view) => ({ personas: tableOf(view), muted: [...muted], supportOf });

  // ── What a reducer cannot look up ──

  const stamp = () => ({ now: clock() });

  const hasEngineRule = (rules) => normalizeConstraints(rules).some(rule => rule.kind === 'engineOnly');

  // The engine level of every card in the deck, for an action that may send
  // some of them to the Maybe board — worked out only when a rule reads it.
  const supportsFor = (view, incoming = []) => (hasEngineRule([...listOf(view.brief.constraints), ...incoming])
    ? { supports: Object.fromEntries(deckCardsOf(view).filter(seat => seat.card).map(seat => [seat.cardId, levelOf(seat.card)])) }
    : {});

  // ── Cards the room has been shown but does not hold ──

  const remember = (cards) => listOf(cards).forEach(card => {
    if (isCard(card)) keep(handed, card.id, card, TABLE_LIMITS.handed);
  });

  // A card by its record or its id: the room's own first, then what the
  // player was last shown, then the session's registry.
  const cardFor = (view, ref) => {
    if (isCard(ref)) return ref;
    if (typeof ref !== 'string' || !ref) return null;
    const held = cardAt(view, ref) || handed.get(ref);
    if (held) return held;
    if (typeof wired.knownCard !== 'function') return null;
    try {
      const known = wired.knownCard(ref);
      return isCard(known) ? known : null;
    } catch {
      return null;
    }
  };

  // The card rides along with the action when the room has not met it.
  const bringing = (view, card) => (cardAt(view, card.id) ? {} : { cards: [card] });

  // ── Speaking out of character ──

  const addLine = (line) => send(act.talkAdd({ line, ...stamp() }));

  const notice = (text, cardIds = []) => {
    const said = oneLine(text).slice(0, TABLE_LIMITS.message);
    const view = room();
    if (!said || !isRoom(view)) return;
    // Never the same notice twice running: it was heard the first time.
    const last = view.transcript[view.transcript.length - 1];
    if (last && last.from === 'notice' && last.text === said) return;
    addLine({ id: nextId('note'), beat: view.beat, from: 'notice', to: null, kind: 'notice', text: said, cardIds });
  };

  // Scryfall's health, as the last answer left it. The notice is said when
  // it stops answering and not again until it has answered in between.
  const scryfallAnswered = (ok) => {
    if (ok) {
      scryfallDown = false;
    } else if (!scryfallDown) {
      scryfallDown = true;
      notice(SAID.scryfall);
    }
  };

  const present = (reactions, info) => {
    try {
      onPresence(reactions, info);
    } catch { /* a screen that cannot draw a face does not stop the night */ }
  };

  const phase = (guestId, step, role = 'lead') => {
    try {
      onTurn({ guestId, phase: step, role });
    } catch { /* as above */ }
  };

  const briefChanged = () => {
    try {
      onBrief(pending);
    } catch { /* as above */ }
  };

  // ── Saving ──

  // The room as it stands, to the store. The store keeps its own writes in
  // order, so a save is never queued here and never abandoned.
  const persist = async () => {
    const view = room();
    if (disposed || !isRoom(view) || typeof wired.saveRoom !== 'function') return { ok: false };
    const saved = await call('saveRoom', view);
    if (saved?.ok) {
      unsavedSaid = false;
      return { ok: true };
    }
    if (!unsavedSaid) {
      unsavedSaid = true;
      notice(SAID.unsaved);
    }
    return { ok: false, error: saved?.error || SAID.unsaved };
  };

  // ── Searching ──

  // One page of a search as `{ ok, cards, total, hasMore }`, whatever the
  // catalogue did; `cancelled` when it was called off, which is nobody's
  // failure and says nothing about Scryfall.
  const lookFor = async (query, options) => {
    const found = await call('searchCatalogue', query, { page: 1, order: 'edhrec', unique: 'cards', ...options });
    if (found?.ok === true) {
      scryfallAnswered(true);
      return { ok: true, cards: listOf(found.cards).filter(isCard), total: Number.isFinite(found.total) ? found.total : 0, hasMore: found.hasMore === true };
    }
    if (found?.cancelled === true) return { ok: false, cards: [], total: 0, hasMore: false, cancelled: true };
    scryfallAnswered(false);
    return { ok: false, cards: [], total: 0, hasMore: false, error: found?.error || SAID.scryfall, paused: found?.paused === true };
  };

  const lookUp = async (names) => {
    const found = await call('resolveNames', names);
    if (!isObject(found)) {
      scryfallAnswered(false);
      return { ok: false, cards: [], notFound: [], byName: Object.create(null), unchecked: [...names] };
    }
    scryfallAnswered(found.ok === true);
    return found;
  };

  // ── Who is answering from the script ──

  const isCustom = (config) => config?.provider === 'custom';

  // The failures that are about the connection as it is set up, not about
  // one guest's turn: every guest would fail the same way.
  const TABLE_WIDE = new Set([HANGOUT_FAILURE.UNCONFIGURED, HANGOUT_FAILURE.AUTH, HANGOUT_FAILURE.NOT_FOUND, HANGOUT_FAILURE.REJECTED]);

  // Whether a guest's turn will be the scripted partner's: Practice Mode, no
  // provider at all, a table that has gone scripted, or a guest whose model
  // failed twice running.
  const scriptedFor = (view, guestId, config) => wired.scripted === true || !config?.provider || config.provider === 'practice'
    || view.ai.scripted === true || listOf(view.ai.demoted).includes(guestId);

  const pacer = createPacer({ provider: () => configNow()?.provider, now: clock });

  // At its cap the table goes on with scripted lines, and says so once. The
  // player's own server is never capped: its calls cost nobody anything.
  const capCheck = (config) => {
    const view = room();
    if (isCustom(config) || view.ai.scripted || view.ai.calls < view.ai.cap) return;
    send(act.aiScripted({ on: true, ...stamp() }));
    notice(SAID.capped(view.ai.calls));
  };

  // The books after a turn: the calls it spent, and what its failure means
  // for the next one.
  const account = (guestId, turn, config) => {
    if (turn.calls > 0) {
      // The table's allowance is of calls somebody may be paying for. The
      // player's own server costs nobody anything, is never capped, and so
      // is not counted either: an evening on a local model must not use up
      // the calls of the hosted one the player switches to afterwards.
      if (!isCustom(config)) send(act.aiSpend({ n: turn.calls, ...stamp() }));
      pacer.noteCall();
    }
    if (turn.failure) {
      if (TABLE_WIDE.has(turn.failure.kind)) {
        // Not this guest's failure, and true of every guest until it is put
        // right: no provider, a key turned down, a model that is not there.
        // The table goes scripted, once — which is also what keeps the next
        // guest from failing the same way and saying the same thing.
        notice(`${turn.failure.title} ${turn.failure.detail}`);
        if (!room().ai.scripted) send(act.aiScripted({ on: true, ...stamp() }));
      } else {
        if (turn.failure.kind === HANGOUT_FAILURE.RATE_LIMIT) pacer.noteRateLimit();
        send(act.aiFail({ guestId, ...stamp() }));
        notice(`${turn.failure.title} ${turn.failure.detail}`);
      }
    } else if (!turn.scripted && turn.calls > 0) {
      send(act.aiOk({ guestId, ...stamp() }));
    }
    if (turn.calls > 0) capCheck(config);
  };

  // ── Thrift ──

  // The most a card dealt for the ninety-nine should cost under a deck
  // budget: a few times what each spell seat still empty can spend, rounded
  // up to a round number. null when the brief has no budget — and the lands
  // still owed are not counted as seats, because basics cost nothing.
  const thriftOf = (view, { leader = false } = {}) => {
    const budget = normalizeConstraints(view.brief.constraints).find(rule => rule.kind === 'budget');
    if (!budget) return null;
    const round = (amount) => PRICE_STEPS.find(step => step >= amount) ?? amount;
    // The one card every other card is chosen around may take a real share
    // of the money, and no more than that.
    if (leader) return round(budget.params.total / TABLE_LIMITS.leaderShare);
    const lands = skeletonFor(view).find(row => row.role === 'land');
    const seats = Math.max(1, DECK_SIZE - deckCount(view) - Math.max(0, lands ? lands.want - lands.have : 0));
    const left = Math.max(0, budget.params.total - spendOf(view).total);
    return round(Math.max(PRICE_STEPS[0], (TABLE_LIMITS.thrift * left) / seats));
  };

  // An ask with the thrifty cap on it, where the ask named no tighter price.
  const thriftyAsk = (view, ask) => {
    const given = isObject(ask) ? ask : {};
    const cap = thriftOf(view, { leader: given.commander === true });
    if (cap === null) return given;
    const said = Number(given.maxUsd);
    return { ...given, maxUsd: Number.isFinite(said) && said > 0 ? Math.min(said, cap) : cap };
  };

  // ── One guest's turn ──

  const dealDeps = (signal) => ({
    ...(typeof wired.searchCatalogue === 'function' ? { searchCatalogue: wired.searchCatalogue } : {}),
    ...(typeof wired.resolveNames === 'function' ? { resolveNames: wired.resolveNames } : {}),
    ...(typeof wired.fetchCommanderPage === 'function' ? { fetchCommanderPage: wired.fetchCommanderPage } : {}),
    supportOf,
    rng: rngFor,
    id: () => nextId('spread'),
    shouldRun: () => !disposed && !signal?.aborted
  });

  // `more` is `{ role, spread, signal, scripted, shown, leadSaid, leadOffers, leadId }`.
  const takeTurn = async (guestId, event, more) => {
    const signal = more.signal || NEVER;
    const config = configNow();
    const model = more.scripted !== true && !scriptedFor(room(), guestId, config);
    if (model) {
      capCheck(config);
      const ms = room().ai.scripted ? 0 : pacer.waitMs();
      // A provider that asked the table to slow down is given the gap it asked for.
      if (ms > 0 && typeof wired.wait === 'function' && await unlessGone(wired.wait(ms), signal) === GONE) return null;
    }
    const view = typeof more.shown === 'function' ? more.shown(room()) : room();
    const turn = await runWalkerTurn(view, guestId, event, {
      role: more.role,
      spread: more.spread ?? null,
      ...(more.scripted === true || wired.scripted === true ? { scripted: true } : {}),
      practice: practiceStep,
      ...(typeof wired.step === 'function' ? { step: wired.step } : {}),
      read: (asked) => runReadTool(
        room(), isObject(asked) ? { ...asked, args: thriftyAsk(room(), asked.args) } : asked, { ...dealDeps(signal), spread: more.spread ?? null }
      ),
      ...(typeof wired.resolveNames === 'function' ? { resolveNames: wired.resolveNames } : {}),
      supportOf,
      config,
      signal,
      now: clock,
      id: () => nextId('offer'),
      profile: profileNow(),
      stats: deckStats(view, { supportOf }),
      skeleton: skeletonFor(view),
      leadSaid: more.leadSaid,
      leadOffers: more.leadOffers,
      leadId: more.leadId
    });
    account(guestId, turn, config);
    return turn;
  };

  // Whether an offer the gate let in is still one the room would let in. A
  // model takes seconds, and the player may have added the card themselves,
  // crowned another commander or filled the deck in the meantime.
  const stillStands = (view, offer, brought) => {
    if (offer.status !== 'open' || !offer.cardId) return true;
    const card = cardAt(view, offer.cardId) || brought.find(one => one.id === offer.cardId);
    if (!card) return false;
    if (offer.kind === 'cut') return deckCardsOf(view).some(seat => seat.slot === 'main' && seat.card && keyOf(seat.card) === keyOf(card));
    return admitCard(card, view, { source: 'guest', as: offer.kind === 'crown' ? 'commander' : 'main', supportOf }).ok;
  };

  // What a guest says when their one pick was turned down and they said
  // nothing else: the scripted line for exactly that, handed only the card
  // and the rule the gate named.
  const refusedLine = (view, guestId, offer) => {
    const persona = personaOf(guestId);
    const card = cardAt(view, offer.cardId);
    if (!persona || !card) return '';
    const rule = normalizeConstraints(view.brief.constraints).find(one => one.kind === offer.refusal?.code);
    return lineFor(persona, 'refused', `${view.seed}|${view.beat}`, {
      card: card.name,
      rule: rule ? CONSTRAINT_KINDS[rule.kind].describe(rule.params) : ''
    }, { avoid: view.transcript.slice(-12).map(line => line.text) });
  };

  // A turn put on the table: the cards it brought, the line, the offers with
  // the other guests' ticks and crosses, the wish it noted, the app's word on
  // what was refused, and the look on the guest's face. Answers the offers as
  // they were posted.
  const post = (guestId, turn, { kind, beatNo, startSpread = null, about = [] }) => {
    const brought = listOf(turn.cards).filter(isCard);
    if (turn.spread && turn.spread !== startSpread && kind === 'say') {
      // A search added cards to the table: the player sees what the guest saw.
      send(act.spreadDeal({ spread: turn.spread, cards: brought }));
    } else if (brought.length) {
      send(act.cardsLearn({ cards: brought, ...stamp() }));
    }
    let view = room();
    const seats = seatsOf(view);
    const offers = listOf(turn.offers)
      .filter(offer => stillStands(view, offer, brought))
      .map(offer => ({ ...offer, beat: beatNo, votes: localVotes(view, offer, seats) }));

    const turnedDown = offers.find(offer => offer.status === 'refused');
    const text = turn.say || (turnedDown && kind === 'say' ? refusedLine(view, guestId, turnedDown) : '');
    if (text) {
      const cardIds = kind === 'aside'
        ? listOf(turn.reactions).map(reaction => reaction.cardId)
        : offers.map(offer => offer.cardId);
      addLine({ id: nextId('line'), beat: beatNo, from: guestId, to: turn.to || null, kind, text, cardIds: [...new Set(cardIds.filter(Boolean))] });
    }
    if (offers.length) send(act.offersPost({ offers, ...stamp() }));
    if (turn.remember) send(act.wishAdd({ id: nextId('wish'), text: turn.remember, from: guestId, ...stamp() }));

    const refusals = listOf(turn.refusals).filter(refusal => oneLine(refusal?.text));
    refusals.slice(0, TABLE_LIMITS.refusalNotices).forEach(refusal => notice(refusal.text, refusal.cardId ? [refusal.cardId] : []));
    if (refusals.length > TABLE_LIMITS.refusalNotices) {
      notice(`${counted(refusals.length - TABLE_LIMITS.refusalNotices, 'more pick')} of theirs ${refusals.length - TABLE_LIMITS.refusalNotices === 1 ? 'was' : 'were'} turned down too.`);
    }

    // An aside's look at one of the lead's cards is also its vote on that
    // offer: the face and the tick must not disagree.
    view = room();
    for (const reaction of listOf(turn.reactions)) {
      const vote = VOTE_FOR[reaction.feeling];
      const offer = vote ? about.find(one => one.cardId === reaction.cardId && one.status === 'open') : null;
      if (offer && view.offers.some(one => one.id === offer.id)) send(act.offerVote({ offerId: offer.id, guestId, vote, ...stamp() }));
    }

    const [look] = listOf(turn.reactions);
    present([{ guestId, cardId: look?.cardId ?? null, feeling: look?.feeling ?? null, mood: turn.mood }], { kind: 'turn', bigPull: null });
    return offers;
  };

  // ── A beat ──

  // The instant half: the beat is counted and everybody looks. Answers the
  // beat's number and the director's plan. `shown` is the room as the guests
  // are to see it, where that is not yet the room as it stands.
  const openBeat = (event, shown = (view) => view) => {
    send(act.beatNext(stamp()));
    const now = room();
    const plan = planBeat(shown(now), event, seatsOf(now));
    present(plan.reactions, { kind: event.kind, bigPull: plan.bigPull });
    return { beatNo: now.beat, plan };
  };

  // The player has moved on: the turn in flight is abandoned, and so is any
  // turn still waiting behind it.
  const supersede = () => {
    epoch += 1;
    flight?.abort();
  };

  // A refused pick is still a card held up, for the purpose of deciding
  // whether another guest has something to say about it.
  const heldUp = (offers) => offers.map(offer => (offer.status === 'refused' && offer.cardId ? { ...offer, status: 'open' } : offer));

  // The queued half: the cards are dealt, the lead answers, at most one other
  // guest mutters, and the room is saved.
  const speak = async (event, beatNo) => {
    const abort = new AbortController();
    flight = abort;
    const live = () => !disposed && !abort.signal.aborted;
    let thinking = null;
    const think = (guestId, step, role) => {
      thinking = step === 'done' ? null : { guestId, role };
      phase(guestId, step, role);
    };
    let spoke = false;
    try {
      const plan = planBeat(room(), event, seatsOf(room()));
      if (!plan.speaks) return { ok: true, spoke };
      const leadId = plan.lead;

      // 1. The cards. A pack turned all the way over IS the spread.
      if (event.kind === 'pack') {
        const pack = room().packs.find(one => one.id === event.packId);
        if (pack) send(act.spreadDeal({ spread: spreadFromPack(room(), pack, { id: nextId('spread') }) }));
      } else if (plan.wantsSpread) {
        think(leadId, 'dealing', 'lead');
        const wanted = thriftyAsk(room(), plan.wantsSpread);
        const dealt = await unlessGone(dealSpread(room(), wanted, dealDeps(abort.signal)), abort.signal);
        if (!live() || dealt === GONE) return { ok: true, spoke };
        if (dealt?.offline) scryfallAnswered(false);
        else if (dealt?.ok && dealt.spread?.source !== 'pool') scryfallAnswered(true);
        // Dealt from the pool because Scryfall is away is the one thing the
        // standing notice already says.
        if (dealt?.notice && !dealt.offline) notice(dealt.notice);
        // The table remembers the question as it was put, not the thrift it
        // was dealt with: "the same question again?" is asked of this record.
        const put = normalizeAsk(plan.wantsSpread);
        const asked = Object.keys(put).length ? put : null;
        if (dealt?.spread) {
          send(act.spreadDeal({ spread: { ...dealt.spread, ask: asked }, cards: dealt.cards }));
        } else if (dealt?.ok) {
          // The dealer looked and nothing fits. The bare table keeps the
          // question, so nobody asks it again a moment later.
          send(act.spreadDeal({ spread: { id: nextId('spread'), beat: beatNo, ask: asked, cards: [], source: 'scryfall' } }));
        }
      }

      // 2. The lead.
      think(leadId, 'thinking', 'lead');
      const startSpread = room().spread;
      const turn = await takeTurn(leadId, event, { role: 'lead', spread: startSpread, signal: abort.signal });
      if (!live() || !turn) return { ok: true, spoke };
      const offers = post(leadId, turn, { kind: 'say', beatNo, startSpread });
      spoke = true;
      think(leadId, 'done', 'lead');

      // 3. At most one aside — and none while a provider has the table on short rations.
      const view = room();
      // …and none after a lead whose model just failed: the aside would ask
      // the same provider, wait as long again, and fail the same way.
      const asideId = pacer.tight() || turn.failure ? null : pickAside(view, leadId, heldUp(offers), seatsOf(view));
      if (asideId) {
        think(asideId, 'thinking', 'aside');
        const mutter = await takeTurn(asideId, event, {
          role: 'aside', spread: view.spread, signal: abort.signal, leadSaid: turn.say, leadOffers: offers, leadId
        });
        if (live() && mutter) post(asideId, mutter, { kind: 'aside', beatNo, about: offers });
        think(asideId, 'done', 'aside');
      }
      return { ok: true, spoke };
    } finally {
      if (thinking) phase(thinking.guestId, 'done', thinking.role);
      // Whatever became of the turn, what the table now holds is kept.
      if (!disposed) await persist();
    }
  };

  // Everything the player does goes through here. `quiet(plan)` may keep a
  // beat that would have a line from having one.
  const beat = (event, { quiet } = {}) => {
    if (disposed || !isRoom(room())) return Promise.resolve(NO_ROOM);
    const { beatNo, plan } = openBeat(event);
    if (!plan.speaks || (typeof quiet === 'function' && quiet(plan))) return Promise.resolve({ ok: true, spoke: false });
    const asked = epoch;
    return talk.run(() => (disposed || asked !== epoch ? { ok: true, spoke: false } : speak(event, beatNo)), FAILED);
  };

  // ── Sitting down ──

  const sit = () => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    // Once per room: a table that has heard any guest has been sat down at.
    if (greeted || view.transcript.some(line => view.guests.includes(line?.from))) return Promise.resolve({ ok: true, greeted: false });
    greeted = true;
    const { beatNo } = openBeat({ kind: 'greet' });
    return talk.run(async () => {
      for (const guestId of room().guests) {
        if (disposed || muted.has(guestId) || !personaOf(guestId)) continue;
        // A greeting is a scripted line whoever is connected: nobody has done
        // anything yet for a model to have a view on.
        const turn = await takeTurn(guestId, { kind: 'greet' }, { role: 'lead', spread: null, scripted: true });
        if (turn) post(guestId, turn, { kind: 'greeting', beatNo });
      }
      await persist();
      return { ok: true, greeted: true };
    }, FAILED);
  };

  // ── The brief ──

  const briefKey = (brief) => JSON.stringify([brief.title, brief.constraints]);

  // The two searches that say whether a brief can be built. The second is
  // only asked when the first has not already settled it.
  const probeFor = async (constraints) => {
    const queries = probeQueries(constraints);
    const alive = { shouldRun: () => !disposed };
    const commanders = await lookFor(queries.commanders, alive);
    const enough = commanders.ok && commanders.total >= PROBE_FLOOR.commanders;
    const cards = enough ? await lookFor(queries.cards, alive) : null;
    const totals = { commanders: commanders.ok ? commanders.total : null, cards: cards?.ok ? cards.total : null };
    return { state: judgeProbe(totals), ...totals };
  };

  const isLocked = (locked, family) => Boolean(typeof locked?.[family] === 'string' ? locked[family] : locked?.[family]?.key);

  // The same brief with one part dealt afresh — a part not tried yet tonight,
  // or null when the dice keep landing on ones that were: dealing a part the
  // probe has already turned down would be asking the same question again.
  const redealt = (brief, family, seed, tried) => {
    for (let roll = 0; roll < 8; roll += 1) {
      const next = dealBriefParts(seedFrom(seed, 'again', roll), { locked: { ...brief.parts, [family]: undefined } });
      if (!tried.has(next.parts[family].key)) return next;
    }
    return null;
  };

  // The lead's pitch for a brief that is on the table and not yet the
  // room's: a scripted line, so dealing again costs nothing.
  const pitch = async (brief) => {
    const shown = (view) => ({ ...view, brief: { ...view.brief, title: brief.title, constraints: brief.constraints } });
    const { beatNo, plan } = openBeat({ kind: 'brief' }, shown);
    if (!plan.speaks) return;
    const turn = await takeTurn(plan.lead, { kind: 'brief' }, { role: 'lead', spread: null, scripted: true, shown });
    if (turn && !disposed) {
      post(plan.lead, turn, { kind: 'say', beatNo });
      pitched = briefKey(brief);
    }
  };

  const dealBrief = ({ locked = {} } = {}) => desk.run(async () => {
    const view = room();
    if (disposed || !isRoom(view)) return NO_ROOM;
    const seed = seedFrom(view.seed, 'brief', deals);
    deals += 1;
    let brief = dealBriefParts(seed, { locked });
    let found = await probeFor(brief.constraints);
    let redeals = 0;
    const tried = new Set(Object.values(brief.parts).map(part => part.key));
    while (found.state === 'tight' && redeals < TABLE_LIMITS.briefRedeals && !disposed) {
      // Too few commanders is the boundary's doing — colours and prices are
      // all a commander is held to. Too few cards is the twist's.
      const fewLeaders = Number.isFinite(found.commanders) && found.commanders < PROBE_FLOOR.commanders;
      const family = (fewLeaders ? ['boundary', 'twist'] : ['twist', 'boundary']).find(one => !isLocked(locked, one));
      const next = family ? redealt(brief, family, seedFrom(seed, redeals), tried) : null;
      if (!next) break;
      tried.add(next.parts[family].key);
      brief = next;
      redeals += 1;
      found = await probeFor(brief.constraints);
    }
    if (disposed) return FAILED;
    pending = { title: brief.title, constraints: brief.constraints, parts: brief.parts, probe: found, redeals };
    briefChanged();
    // The pitch is a scripted line and costs no call, so it does not wait
    // its turn behind a guest who is thinking about something else.
    await pitch(pending);
    return { ok: true, brief: pending };
  }, FAILED);

  /** The brief dealt and not yet shaken on, or null. */
  const pendingBrief = () => pending;

  const acceptBrief = (given = null) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    // Only a thing with rules in it is a brief: a click handler's event is not.
    const brief = isObject(given) && Array.isArray(given.constraints) ? given : pending;
    if (!isObject(brief)) return Promise.resolve({ ok: false, error: 'There is no brief on the table to shake on.' });
    const constraints = normalizeConstraints(listOf(brief.constraints).map(rule => ({ ...rule, by: 'brief' })));
    send(act.briefSet({ title: oneLine(brief.title), constraints, by: 'brief', ...supportsFor(view, constraints), ...stamp() }));
    if (isObject(brief.probe)) send(act.briefProbe({ probe: brief.probe }));
    const key = briefKey({ title: brief.title, constraints: brief.constraints });
    pending = null;
    briefChanged();
    // A guest who has already pitched this very brief from the script has
    // nothing to add from it. A model has: it has not been asked yet.
    return beat({ kind: 'brief' }, {
      quiet: (plan) => pitched === key && scriptedFor(room(), plan.lead, configNow())
    }).then(done => ({ ok: true, spoke: done.spoke === true }));
  };

  // The brief on the table put away un-agreed: the night goes on without one.
  const skipBrief = () => {
    if (disposed) return Promise.resolve(NO_ROOM);
    if (pending) {
      pending = null;
      briefChanged();
    }
    return Promise.resolve({ ok: true });
  };

  const setRule = (constraint) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const rule = normalizeConstraint({ ...(isObject(constraint) ? constraint : {}), by: 'player' });
    if (!rule) return Promise.resolve({ ok: false, error: 'That is not a rule the room has.' });
    send(act.ruleSet({ constraint: rule, ...supportsFor(view, [rule]), ...stamp() }));
    return Promise.resolve({ ok: true });
  };

  const removeRule = (kind) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    send(act.ruleRemove({ kind, ...supportsFor(view), ...stamp() }));
    return Promise.resolve({ ok: true });
  };

  // Rule 0 (0.97.0): the table's leave for cards the format keeps out, and
  // for a commander the rules would not let lead. The player's switch — no
  // guest, brief or list reaches it. Switched off, the deck is held to the
  // format again and the reducer benches what cannot stay; `moved` is how
  // many cards that was, so the room can say so instead of leaving the
  // player to notice.
  const setRuleZero = (on) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    send(act.ruleZero({ on: on === true, ...supportsFor(view), ...stamp() }));
    const now = room();
    const had = new Set(view.maybe.map(item => item.cardId));
    return Promise.resolve({ ok: true, on: ruleZeroOn(now), moved: now.maybe.filter(item => !had.has(item.cardId)).length });
  };

  const probeBrief = () => desk.run(async () => {
    const view = room();
    if (disposed || !isRoom(view)) return NO_ROOM;
    const constraints = view.brief.constraints;
    send(act.briefProbe({ probe: { state: 'checking', commanders: null, cards: null } }));
    const found = await probeFor(constraints);
    // The answer is about the rules that were asked about, and no others.
    if (JSON.stringify(room().brief.constraints) === JSON.stringify(constraints)) send(act.briefProbe({ probe: found }));
    return { ok: true, probe: found };
  }, FAILED);

  // ── Packs ──

  // The colours a list is fetched inside: the commander's once crowned, the
  // brief's before, and no fence at all before either.
  const coloursOf = (view) => identityOf(view)
    ?? normalizeConstraints(view.brief.constraints).find(rule => rule.kind === 'colors')?.params.identity
    ?? null;
  const coloursKey = (identity) => (identity === null ? 'any' : identity.join('') || 'c');

  // What a pack's lists are fetched inside, as the clauses of the question
  // and the key the answer is kept under: the colours, and the sets when the
  // brief keeps to some. Every other rule is applied to a list after it is
  // fetched (`fitsBrief`), because a list of ramp spells does not change when
  // a budget does. A set is the exception: it decides which PRINTING of a
  // card a search brings back, and a list fetched without it is a list of
  // every card's cheapest printing — nearly all of them from some other set,
  // and so nearly all refused.
  const fenceOf = (view) => {
    const identity = coloursOf(view);
    const kept = normalizeConstraints(view.brief.constraints).filter(rule => rule.kind === 'sets');
    const sets = kept.length ? constraintClauses({ brief: { constraints: kept } }) : [];
    return {
      key: [coloursKey(identity), ...sets].join('|'),
      clauses: [...(identity === null ? [] : [identityClause(identity)]), ...sets]
    };
  };

  // One list, asked for once: `{ cards, total, hasMore, query, pages }`, kept
  // as it was fetched — before the brief is applied, because the brief moves
  // and a list of ramp spells does not. A tag that brings nothing back is
  // asked again in plain words; a list that could not be fetched is not kept,
  // and answers null.
  const listFor = async (key, queries, fetched) => {
    if (lists.has(key)) return lists.get(key);
    const alive = { shouldRun: () => !disposed };
    let query = queries[0];
    let found = await lookFor(query, alive);
    if (found.ok && !found.cards.length && queries[1] && queries[1] !== query) {
      query = queries[1];
      found = await lookFor(query, alive);
    }
    fetched.asked += 1;
    if (!found.ok) {
      fetched.failed += 1;
      return null;
    }
    const list = { cards: uniqueByKey(found.cards), total: found.total, hasMore: found.hasMore, query, pages: new Set([1]) };
    keep(lists, key, list, TABLE_LIMITS.lists);
    remember(list.cards);
    return list;
  };

  // The rank a brief's "no top N" rule puts every card past, or 0.
  const depthOf = (view) => normalizeConstraints(view.brief.constraints).find(rule => rule.kind === 'deepCuts')?.params.minRank ?? 0;

  // A list as the brief leaves it. A search comes back most played first, so
  // a brief that rules out the staples, the rares or the dear cards can leave
  // a page of 175 with a handful standing. When it has, ONE page from further
  // down the same search is added — the page likeliest to hold cards past the
  // rank the brief asks for — and the list is read again.
  const fitted = async (list, fits, view, fetched) => {
    if (!list) return [];
    const cards = list.cards.filter(fits);
    if (cards.length >= TABLE_LIMITS.thinList || !list.hasMore) return cards;
    const last = Math.max(2, Math.ceil(list.total / PAGE_SIZE));
    const reached = Math.ceil((list.total * Math.min(1, depthOf(view) / RANKED_POOL)) / PAGE_SIZE);
    const page = Math.min(last, Math.max(2, 1 + reached));
    if (list.pages.has(page)) return cards;
    const more = await lookFor(list.query, { page, shouldRun: () => !disposed });
    fetched.asked += 1;
    if (!more.ok) {
      fetched.failed += 1;
      return cards;
    }
    list.pages.add(page);
    list.cards = uniqueByKey([...list.cards, ...more.cards]);
    remember(more.cards);
    return list.cards.filter(fits);
  };

  const askedTwice = (ask, clauses) => [buildSearchQuery(ask, clauses), buildSearchQuery(ask, clauses, { fallback: true })];

  // What the brief says the deck is about, as the fields of an ask each.
  const subjectsOf = (view) => normalizeConstraints(view.brief.constraints).flatMap(rule => (
    rule.kind === 'tribe' ? [{ tribe: rule.params.type }] : rule.kind === 'theme' ? [{ theme: rule.params.key }] : []
  ));

  // The cards a deck is about. With a tribe or a theme in the brief, the
  // cards on it; with neither, the most played cards of the colours that have
  // no job in a deck's skeleton — the creatures and odd pieces a pack's role
  // slots do not already cover.
  const themeList = async (view, fits, fetched) => {
    const { key, clauses } = fenceOf(view);
    const subjects = subjectsOf(view);
    if (!subjects.length) {
      const plain = await listFor(`${key}||any`, askedTwice({}, clauses), fetched);
      return fitted(plain, card => roleOf(card) === 'other' && fits(card), view, fetched);
    }
    const found = [];
    for (const subject of subjects) {
      const list = await listFor(`${key}|${JSON.stringify(subject)}|theme`, askedTwice(subject, clauses), fetched);
      found.push(await fitted(list, fits, view, fetched));
    }
    return interleaved(found);
  };

  // The legends that could lead this deck, inside every rule a commander is
  // held to. The price cap is in the question, so the question is the key.
  const leaderList = async (view, subject, fetched) => {
    const queries = askedTwice({ commander: true, ...subject }, constraintClauses(view, { commander: true }));
    return fitted(await listFor(queries[0], queries, fetched), fitsBrief(view, 'commander'), view, fetched);
  };

  // The cards this commander's own decks play more than their colours do.
  // EDHREC is unofficial and may not answer; a pack is dealt either way.
  const synergyList = async (commander) => {
    const key = `${commander.id}|synergy`;
    if (lists.has(key)) return lists.get(key).cards;
    const whole = (cards) => ({ cards, total: cards.length, hasMore: false, query: '', pages: new Set([1]) });
    // A commander that was never legal (a Rule 0 one) has no page: EDHREC
    // counts decks nobody has registered. Not asked for — the answer is known.
    const page = commander.legalCommander === 'not_legal'
      ? { ok: false, reason: 'missing' }
      : await call('fetchCommanderPage', commander.name, {});
    if (!page?.ok) {
      // No such page will still be no such page; an answer that did not come may.
      if (page?.reason === 'missing') keep(lists, key, whole([]), TABLE_LIMITS.lists);
      return [];
    }
    const names = synergyNames(page, { limit: TABLE_LIMITS.synergy }).map(entry => entry.name);
    if (!names.length) return [];
    const found = await lookUp(names);
    const cards = uniqueByKey(listOf(found.cards));
    if (found.ok) keep(lists, key, whole(cards), TABLE_LIMITS.lists);
    remember(cards);
    return cards;
  };

  // Whether a pack may deal this card: the brief would let a guest offer it,
  // asked of the deck with nothing in it — a pack is for looking at, and must
  // not empty out because the deck is full — and, under a deck budget, it is
  // no dearer than thrift allows.
  //
  // "Only what we opened" is the one rule a pack is not held to. It is a rule
  // about the DECK; held against a pack it would refuse every card not yet
  // opened, which is every card a pack could deal, and the only way to open
  // more would be shut by the rule that asks for it.
  const fitsBrief = (view, as = 'main') => {
    const bare = {
      ...view,
      brief: { ...view.brief, constraints: normalizeConstraints(view.brief.constraints).filter(rule => rule.kind !== 'opened') },
      deck: { ...view.deck, entries: [], ...(as === 'commander' ? { commanderId: null, backgroundId: null } : {}) }
    };
    const cap = thriftOf(view, { leader: as === 'commander' });
    return (card) => admitCard(card, bare, { source: 'guest', as, supportOf }).ok && (cap === null || priceOf(card) <= cap);
  };

  // Everything a pack must not deal again, by oracle id: what was opened, and
  // what is in the deck however it got there.
  const takenIn = (view) => new Set([
    ...view.pool.map(id => keyOf(cardAt(view, id))),
    ...deckCardsOf(view).map(seat => (seat.card ? keyOf(seat.card) : seat.cardId))
  ].filter(Boolean));

  const brewLists = async (view, fetched) => {
    const { key, clauses } = fenceOf(view);
    const fits = fitsBrief(view);
    const dealt = {};
    // One role at a time: each is a request, and Scryfall is asked politely.
    for (const role of ROLE_LISTS) {
      const list = await listFor(`${key}||${role}`, askedTwice({ role }, clauses), fetched);
      dealt[role] = await fitted(list, fits, view, fetched);
    }
    dealt.theme = await themeList(view, fits, fetched);
    const commander = commanderOf(view);
    dealt.signpost = commander ? (await synergyList(commander)).filter(fits) : await leaderList(view, {}, fetched);
    return dealt;
  };

  const planPack = async (view, kind, options, rng, fetched) => {
    const taken = takenIn(view);
    if (kind === 'legends') {
      const [subject] = subjectsOf(view);
      const themed = subject ? await leaderList(view, subject, fetched) : [];
      const every = await leaderList(view, {}, fetched);
      // On a themed brief, most of the pack is legends of the theme — and
      // the rest are not, because the best leader for Zombies may not be one.
      const first = planLegendsPack({ candidates: themed, taken, rng, n: Math.min(TABLE_LIMITS.themedLegends, themed.length) });
      const rest = planLegendsPack({
        candidates: every, taken: new Set([...taken, ...first.cards.map(keyOf)]), rng, n: TABLE_LIMITS.legends - first.cards.length
      });
      return {
        plan: { slots: [...first.slots, ...rest.slots], cards: [...first.cards, ...rest.cards], short: rest.short },
        label: PACK_LABELS.legends, full: TABLE_LIMITS.legends, empty: SAID.noLegends
      };
    }
    if (kind === 'brew') {
      const plan = planBrewPack({ lists: await brewLists(view, fetched), taken, rng, deepRank: DEEP_CUT_RANK });
      return { plan, label: PACK_LABELS.brew, full: BREW_SLOTS.length, empty: SAID.noBrew };
    }
    if (kind === 'guest') {
      const persona = personaOf(options.by);
      const dealt = await brewLists(view, fetched);
      const fence = fenceOf(view);
      const ask = normalizeAsk(tasteOf(persona).lovesAsk);
      // A guest with no particular love to bring brings the room's own theme.
      const loves = Object.keys(ask).length
        ? await fitted(
          await listFor(`${fence.key}|${JSON.stringify(ask)}|loves`, askedTwice(ask, fence.clauses), fetched),
          fitsBrief(view), view, fetched
        )
        : dealt.theme;
      const plan = planGuestPack({ lists: dealt, loves, taken, rng, deepRank: DEEP_CUT_RANK });
      return { plan, label: `${persona.short || persona.name}'s pack`, full: BREW_SLOTS.length, empty: SAID.noBrew };
    }
    if (kind === 'set') {
      const code = oneLine(options.setCode).toLowerCase();
      const pool = await call('loadSetPool', code, {
        ...(typeof options.onProgress === 'function' ? { onProgress: options.onProgress } : {}),
        shouldRun: () => !disposed
      });
      fetched.asked += 1;
      if (!pool?.ok) {
        if (!pool?.cancelled) scryfallAnswered(false);
        return { failed: pool?.error || SAID.scryfall, paused: pool?.paused === true };
      }
      scryfallAnswered(true);
      const cards = listOf(pool.cards).filter(isCard);
      // Set packs are dealt with replacement, as two real packs can share a common.
      const plan = openSetPack({ pool: cards, rng });
      const label = oneLine(options.label) || cards.find(card => card.setName)?.setName || code.toUpperCase();
      return { plan, label, setCode: code, full: 0, empty: SAID.noSet };
    }
    // The shelf: what the app already holds, for the night Scryfall is away.
    // Dealt as it lies — these cards carry no price to hold a brief against.
    let shelf = [];
    try {
      shelf = typeof wired.shelfCards === 'function' ? listOf(wired.shelfCards()).filter(isCard) : [];
    } catch { /* an empty shelf */ }
    return { plan: shelfPack({ cards: shelf, taken, rng }), label: PACK_LABELS.shelf, full: 0, empty: SAID.noShelf };
  };

  const PACKS = Object.freeze(['legends', 'brew', 'guest', 'set', 'shelf']);

  const openPack = (kind, options = {}) => desk.run(async () => {
    const view = room();
    if (disposed || !isRoom(view)) return NO_ROOM;
    const given = isObject(options) ? options : {};
    if (!PACKS.includes(kind)) return { ok: false, error: 'There is no pack of that kind.' };
    const by = kind === 'guest' ? (given.by || view.guests[0]) : null;
    if (kind === 'guest' && (!view.guests.includes(by) || !personaOf(by))) return { ok: false, error: 'That guest is not at the table.' };
    if (kind === 'set' && !/^[a-z0-9]{2,8}$/i.test(oneLine(given.setCode))) return { ok: false, error: 'That is not a set code.' };

    const seed = seedFrom(view.seed, 'pack', view.packs.length);
    const fetched = { asked: 0, failed: 0 };
    const dealt = await planPack(view, kind, { ...given, by }, rngFor(seed), fetched);
    if (disposed) return FAILED;
    if (dealt.failed) return { ok: false, error: dealt.failed, paused: dealt.paused === true };
    const { plan } = dealt;
    if (!plan.cards.length) {
      // Nothing to deal because nothing could be fetched has been said already.
      const offline = fetched.asked > 0 && fetched.failed === fetched.asked;
      if (!offline) notice(dealt.empty);
      return { ok: false, error: offline ? SAID.scryfall : dealt.empty };
    }
    const pack = {
      id: nextId('pack'), kind, label: dealt.label, by, setCode: dealt.setCode || null, seed, slots: plan.slots, revealed: 0
    };
    send(act.packOpen({ pack, cards: plan.cards, ...stamp() }));
    if (dealt.full && plan.cards.length < dealt.full && fetched.failed === 0) notice(SAID.shortPack);
    await persist();
    return { ok: true, packId: pack.id, pack: room().packs.find(one => one.id === pack.id) || pack, short: plan.short };
  }, FAILED);

  const reveal = (packId, count) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const before = view.packs.find(one => one.id === packId);
    if (!before) return Promise.resolve({ ok: false, error: 'That pack is not on the table.' });
    send(act.packReveal({ packId, ...(count === undefined ? {} : { count }), ...stamp() }));
    const after = room().packs.find(one => one.id === packId);
    if (!after) return Promise.resolve(FAILED);
    const done = after.revealed >= after.slots.length;
    const answer = { ok: true, revealed: after.revealed, done };
    if (after.revealed === before.revealed) return Promise.resolve(answer);
    const turned = after.slots.slice(before.revealed, after.revealed).map(slot => slot.cardId);
    // The last card turned is the pack's moment, and the one a guest speaks
    // to; every card before it is only looked at.
    const event = done
      ? { kind: 'pack', packId, cardIds: after.slots.map(slot => slot.cardId) }
      : { kind: 'flip', cardId: turned[turned.length - 1], cardIds: turned };
    return beat(event).then(spoken => ({ ...answer, spoke: spoken.spoke === true }));
  };

  const revealAll = (packId) => reveal(packId);

  // ── Talking ──

  const say = (text, { to } = {}) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const said = oneLine(text).slice(0, TABLE_LIMITS.message);
    if (!said) return Promise.resolve({ ok: false, error: 'There is nothing to say.' });
    supersede();
    const aimed = typeof to === 'string' && view.guests.includes(to) ? to : null;
    // The line belongs to the beat it starts.
    addLine({ id: nextId('line'), beat: view.beat + 1, from: 'player', to: aimed, kind: 'say', text: said, cardIds: [] });
    return beat({ kind: 'message', text: said, ...(aimed ? { to: aimed } : {}) });
  };

  const ask = (role) => {
    if (disposed || !isRoom(room())) return Promise.resolve(NO_ROOM);
    supersede();
    return beat({ kind: 'ask', role: ROLES.includes(role) ? role : '' });
  };

  // ── The deck, by the player's own hand ──

  // What the gate said, when the action just sent was refused.
  const refusedSince = (before) => {
    const after = room();
    return after.refusal && after.refusal !== before.refusal ? after.refusal : null;
  };

  const crown = (ref, { override = false } = {}) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const card = cardFor(view, ref);
    if (!card) return Promise.resolve({ ok: false, error: 'The room does not know that card.' });
    send(act.deckCrown({
      cardId: card.id, by: 'player', source: 'player', override: override === true,
      support: levelOf(card), ...supportsFor(view), ...bringing(view, card), ...stamp()
    }));
    const refusal = refusedSince(view);
    if (refusal || room().deck.commanderId !== card.id) return Promise.resolve({ ok: false, refusal, error: refusal?.reason || FAILED.error });
    return beat({ kind: 'crown', cardId: card.id }).then(spoken => ({ ok: true, spoke: spoken.spoke === true }));
  };

  const add = (ref, { override = false, role } = {}) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const card = cardFor(view, ref);
    if (!card) return Promise.resolve({ ok: false, error: 'The room does not know that card.' });
    const had = deckCount(view);
    send(act.deckAdd({
      cardId: card.id, by: 'player', source: 'player', override: override === true,
      ...(ROLES.includes(role) ? { role } : {}), support: levelOf(card), ...bringing(view, card), ...stamp()
    }));
    const refusal = refusedSince(view);
    if (refusal || deckCount(room()) === had) return Promise.resolve({ ok: false, refusal, error: refusal?.reason || FAILED.error });
    return beat({ kind: 'add', cardId: card.id }).then(() => ({ ok: true }));
  };

  const remove = (cardId) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const seated = deckCardsOf(view).some(seat => seat.cardId === cardId);
    send(act.deckRemove({ cardId, ...supportsFor(view), ...stamp() }));
    // Clearing a card off the Maybe board is nothing the table watches.
    if (!seated) return Promise.resolve({ ok: true });
    return beat({ kind: 'cut', cardId }).then(() => ({ ok: true }));
  };

  const take = (offerId, { override = false } = {}) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const offer = view.offers.find(one => one.id === offerId);
    if (!offer || (offer.status !== 'open' && offer.status !== 'refused')) {
      return Promise.resolve({ ok: false, error: 'That offer is no longer on the table.' });
    }
    const card = cardAt(view, offer.cardId);
    send(act.offerTake({
      offerId, override: override === true, ...(card ? { support: levelOf(card) } : {}),
      ...supportsFor(view, offer.kind === 'rule' && offer.rule ? [offer.rule] : []), ...stamp()
    }));
    const refusal = refusedSince(view);
    if (refusal || room().offers.find(one => one.id === offerId)?.status !== 'taken') {
      return Promise.resolve({ ok: false, refusal, error: refusal?.reason || FAILED.error });
    }
    // A card taken or cut is looked at; a commander crowned is spoken to.
    if (offer.kind === 'crown') return beat({ kind: 'crown', cardId: offer.cardId }).then(spoken => ({ ok: true, spoke: spoken.spoke === true }));
    if (offer.kind === 'add' || offer.kind === 'cut') return beat({ kind: offer.kind, cardId: offer.cardId }).then(() => ({ ok: true }));
    return Promise.resolve({ ok: true });
  };

  const pass = (offerId) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    send(act.offerPass({ offerId, ...stamp() }));
    return Promise.resolve({ ok: room().offers.find(one => one.id === offerId)?.status === 'passed' });
  };

  // ── The deck's paper ──
  //
  // What the player does to the deck's paper rather than to its cards: its
  // name, the row a card is filed in, a count, the Maybe board, one step
  // back, which view is showing, a nudge to what the guests reach for. None
  // of it is a beat — nobody at the table looks up — but each is stamped like
  // everything else, so a screen has one surface to call and no action of its
  // own to forget the clock on. `ok` is whether the room is now as asked.

  const edit = (action, done) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    send(action(view));
    const after = room();
    const refusal = after.refusal && after.refusal !== view.refusal ? after.refusal : null;
    if (refusal) return Promise.resolve({ ok: false, refusal, error: refusal.reason || FAILED.error });
    return Promise.resolve({ ok: done ? done(after, view) === true : after !== view });
  };

  const rename = (name) => edit(
    () => act.deckRename({ name: oneLine(name), ...stamp() }),
    (after) => after.deck.name === oneLine(name).slice(0, ROOM_LIMITS.name)
  );

  const setRole = (cardId, role) => edit(
    () => act.deckRole({ cardId, role, ...stamp() }),
    (after) => after.deck.entries.some(seat => seat.cardId === cardId && seat.role === role)
  );

  // One more copy is a card entering the deck, and is asked of the gate; one
  // fewer is not. A count of nought takes the card out.
  const setQty = (cardId, qty, { override = false } = {}) => edit(
    (view) => {
      const card = cardAt(view, cardId);
      return act.deckQty({ cardId, qty, source: 'player', override: override === true, ...(card ? { support: levelOf(card) } : {}), ...stamp() });
    },
    (after) => (after.deck.entries.find(seat => seat.cardId === cardId)?.qty ?? 0) === Math.max(0, Math.floor(Number(qty) || 0))
  );

  // To the Maybe board: out of the deck if that is where it was, and a card
  // the room has only been shown is learned on the way.
  const bench = (ref, reason = '') => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const card = cardFor(view, ref);
    if (!card) return Promise.resolve({ ok: false, error: 'The room does not know that card.' });
    return edit(
      (now) => act.deckMaybe({ cardId: card.id, reason: oneLine(reason), ...supportsFor(now), ...bringing(now, card), ...stamp() }),
      (after) => after.maybe.some(item => item.cardId === card.id)
    );
  };

  const unbench = (cardId) => edit(
    () => act.deckUnmaybe({ cardId, ...stamp() }),
    (after) => !after.maybe.some(item => item.cardId === cardId)
  );

  const undo = () => edit(
    () => act.deckUndo(stamp()),
    (after, before) => after.undo.length < before.undo.length
  );

  // A Background beside the commander, or — handed nothing — none.
  const standBeside = (ref, { override = false } = {}) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    if (ref === null || ref === undefined) {
      return edit(
        (now) => act.deckBackground({ cardId: null, source: 'player', ...supportsFor(now), ...stamp() }),
        (after) => after.deck.backgroundId === null
      );
    }
    const card = cardFor(view, ref);
    if (!card) return Promise.resolve({ ok: false, error: 'The room does not know that card.' });
    return edit(
      (now) => act.deckBackground({
        cardId: card.id, source: 'player', override: override === true,
        support: levelOf(card), ...supportsFor(now), ...bringing(now, card), ...stamp()
      }),
      (after) => after.deck.backgroundId === card.id
    );
  };

  // Which half of the night is showing. Not a thing a save is stamped for.
  const show = (view) => edit(
    () => act.viewSet({ view }),
    (after) => after.view === view
  );

  // "Weirder": the guests are dealt from further down the list of what is played.
  const weirder = () => edit(
    () => act.steerWeirder(stamp()),
    (after, before) => after.steer.rankFloor > before.steer.rankFloor
  ).then(done => ({ ...done, rankFloor: room()?.steer?.rankFloor ?? 0 }));

  const steer = (ref, liked) => {
    const view = room();
    if (disposed || !isRoom(view)) return Promise.resolve(NO_ROOM);
    const card = cardFor(view, ref);
    if (!card) return Promise.resolve({ ok: false, error: 'The room does not know that card.' });
    const oracleId = keyOf(card);
    return edit(
      (now) => (liked ? act.steerLike : act.steerDislike)({ oracleId, ...bringing(now, card), ...stamp() }),
      (after) => (liked ? after.steer.likes : after.steer.dislikes).includes(oracleId)
    );
  };

  const like = (ref) => steer(ref, true);
  const dislike = (ref) => steer(ref, false);

  // Something the table was asked to keep in mind is forgotten again.
  const forget = (wishId) => edit(
    () => act.wishRemove({ id: wishId, ...stamp() }),
    (after) => !after.wishes.some(wish => wish.id === wishId)
  );

  // The gate's last sentence, read and put away.
  const dismiss = () => edit(
    () => act.refusalClear({}),
    (after) => after.refusal === null
  );

  // ── Finishing ──

  // The basic lands the room hands out, as records: the room's own where it
  // holds one, a looked-up one where it does not, the shelf's when Scryfall
  // is away.
  const basicsFor = async (view, basics) => {
    const named = (name) => (card) => isCard(card) && calledOf(card) === name && /\bBasic\b/.test(card.typeLine || '');
    const wanted = Object.keys(basics).filter(colour => basics[colour] > 0).map(colour => BASIC_FOR[colour]);
    const missing = wanted.filter(name => !Object.values(view.cards).some(named(name)));
    if (!missing.length) return [];
    const found = await lookUp(missing);
    const brought = listOf(found.cards).filter(card => missing.some(name => named(name)(card)));
    const still = missing.filter(name => !brought.some(named(name)));
    if (still.length) {
      try {
        const shelf = typeof wired.shelfCards === 'function' ? listOf(wired.shelfCards()) : [];
        still.forEach(name => {
          const card = shelf.find(named(name));
          if (card) brought.push(card);
        });
      } catch { /* the reducer says what it could not hand out */ }
    }
    return brought;
  };

  const fillBasics = () => desk.run(async () => {
    const view = room();
    if (disposed || !isRoom(view)) return NO_ROOM;
    const basics = balanceBasics(view);
    const owed = Object.values(basics).reduce((sum, n) => sum + n, 0);
    if (!owed) {
      // Nothing owed, or nothing to go on: a deck with room for lands, short
      // of them, and no colours known is waiting on a commander.
      const waiting = identityOf(view) === null && deckCount(view) < DECK_SIZE
        && skeletonFor(view).some(row => row.role === 'land' && row.have < row.want);
      if (!waiting) return { ok: true, added: 0, basics };
      notice(SAID.noColours);
      return { ok: false, error: SAID.noColours, added: 0 };
    }
    const cards = await basicsFor(view, basics);
    if (disposed) return FAILED;
    const before = room();
    // A basic land the room has never held has to be fetched once. When it
    // could not be, that is a thing about the network and is said as one —
    // not left to the reducer, whose "no Forest to hand out" reads like a rule.
    const inHand = [...Object.values(before.cards), ...cards];
    const lacking = Object.keys(basics).filter(colour => basics[colour] > 0).map(colour => BASIC_FOR[colour])
      .filter(name => !inHand.some(card => isCard(card) && calledOf(card) === name && /\bBasic\b/.test(card.typeLine || '')));
    if (lacking.length) {
      const said = SAID.noBasics(lacking);
      notice(said);
      return { ok: false, error: said, added: 0, basics };
    }
    const had = deckCount(before);
    send(act.deckBasics({ basics, cards, ...stamp() }));
    const refusal = refusedSince(before);
    if (refusal) {
      notice(refusal.reason);
      return { ok: false, refusal, error: refusal.reason, added: 0 };
    }
    await persist();
    return { ok: true, added: deckCount(room()) - had, basics };
  }, FAILED);

  // What the table has to hand: everything opened, everything dealt, every
  // card a guest is holding up, and the lists already fetched for packs.
  const onTheTable = (view) => uniqueByKey([
    ...view.pool.map(id => cardAt(view, id)),
    ...listOf(view.spread?.cards).map(slot => cardAt(view, slot.cardId)),
    ...view.offers.filter(offer => offer.status === 'open' && offer.kind === 'add').map(offer => cardAt(view, offer.cardId)),
    ...[...lists.values()].flatMap(list => list.cards)
  ].filter(Boolean));

  // The filler's adds, one action each, through the reducer's own gate.
  // `step` is shared by everything one press of the button seats: once a
  // card of it has landed, the rest join that card's undo step, so one Undo
  // takes back the whole fill and not its last card.
  const seatAll = (adds, candidates, step = { landed: false }) => {
    let seated = 0;
    for (const one of adds) {
      const view = room();
      const card = cardAt(view, one.cardId) || candidates.find(each => each.id === one.cardId);
      if (!card) continue;
      const had = deckCount(view);
      send(act.deckAdd({
        cardId: card.id, role: one.role, by: 'auto', why: one.why, source: 'auto', support: levelOf(card),
        ...(step.landed ? { joined: true } : {}), ...bringing(view, card), ...stamp()
      }));
      if (deckCount(room()) > had) {
        seated += 1;
        step.landed = true;
      }
    }
    return seated;
  };

  const finishForMe = () => desk.run(async () => {
    const start = room();
    if (disposed || !isRoom(start)) return NO_ROOM;
    if (!commanderOf(start)) {
      notice(SAID.noCommander);
      return { ok: false, error: SAID.noCommander, added: 0 };
    }
    // The table's taste: every guest's score for a card, averaged.
    const tastes = Object.values(tableOf(start)).map(tasteOf);
    const scoreFor = (view) => (card) => (tastes.length
      ? tastes.reduce((sum, taste) => sum + scoreCard(card, taste, view), 0) / tastes.length
      : 0);

    // What the table has to hand is tried first, on paper. The filler spends
    // what is left of a budget on whatever it is shown, so it is shown
    // everything before it seats anything: the seats the table cannot fill
    // are looked for in the whole card pool, inside the brief as it stands —
    // one search a row.
    let candidates = onTheTable(start);
    const empty = autoFill(start, candidates, { score: scoreFor(start), supportOf }).unfilled.filter(row => row.role !== 'land');
    // A row can be short in a deck with no seat left to fill it from: then
    // there is nothing to look for.
    const lands = skeletonFor(start).find(row => row.role === 'land');
    const seats = DECK_SIZE - deckCount(start) - Math.max(0, lands ? lands.want - lands.have : 0);
    // Under "only what we opened" the gate lets in nothing a search could
    // add to what is on the table, so nothing is looked for.
    const openedOnly = normalizeConstraints(start.brief.constraints).some(rule => rule.kind === 'opened');
    if (empty.length && seats > 0 && !openedOnly && typeof wired.searchCatalogue === 'function') {
      const clauses = constraintClauses(start);
      const subjects = subjectsOf(start);
      const alive = { shouldRun: () => !disposed };
      const found = [];
      for (const row of empty) {
        const asks = row.role === 'theme' ? subjects : [row.role === 'other' ? {} : { role: row.role }];
        for (const one of asks.map(ask => thriftyAsk(start, ask))) {
          let page = await lookFor(buildSearchQuery(one, clauses), alive);
          if (page.ok && !page.cards.length) page = await lookFor(buildSearchQuery(one, clauses, { fallback: true }), alive);
          if (page.ok) found.push(...page.cards);
        }
        if (scryfallDown || disposed) break;
      }
      if (disposed) return FAILED;
      candidates = uniqueByKey([...candidates, ...found]);
    }
    const view = room();
    const fill = autoFill(view, candidates, { score: scoreFor(view), supportOf });
    const added = seatAll(fill.adds, candidates);

    const after = room();
    const owed = Object.values(balanceBasics(after)).reduce((sum, n) => sum + n, 0);
    const left = Math.max(0, DECK_SIZE - deckCount(after) - owed);
    // Empty seats under a spent budget are not a shortage of cards, and the
    // player can do something about it.
    const budget = normalizeConstraints(after.brief.constraints).find(rule => rule.kind === 'budget');
    const spent = budget && budget.params.total - spendOf(after).total < 1;
    notice([
      added ? `Finished for you: ${counted(added, 'card')} added.`
        : owed || left ? 'There was nothing more on the table to add.' : 'The deck is full already: there was nothing to finish.',
      owed ? `Fill basics hands out the ${counted(owed, 'land')} still owed.` : '',
      left ? `${counted(left, 'seat')} ${left === 1 ? 'is' : 'are'} still empty — ${spent
        ? 'the budget is spent. Raise it, or swap out a dear card, and ask again.'
        : 'nothing else that fits was found.'}` : ''
    ].filter(Boolean).join(' '));
    await persist();
    return { ok: true, added, unfilled: fill.unfilled };
  }, FAILED);

  // The verdicts: every guest in turn, the director's choice first.
  const finish = () => {
    if (disposed || !isRoom(room())) return Promise.resolve(NO_ROOM);
    const event = { kind: 'finish' };
    const { beatNo, plan } = openBeat(event);
    const asked = epoch;
    return talk.run(async () => {
      if (disposed || asked !== epoch) return { ok: true, spoke: false };
      const abort = new AbortController();
      flight = abort;
      let spoke = false;
      try {
        const order = [plan.lead, ...room().guests.filter(id => id !== plan.lead)].filter(id => id && !muted.has(id) && personaOf(id));
        for (const guestId of order) {
          if (disposed || abort.signal.aborted) break;
          phase(guestId, 'thinking', 'lead');
          const turn = await takeTurn(guestId, event, { role: 'lead', spread: null, signal: abort.signal });
          if (turn && !disposed && !abort.signal.aborted) {
            post(guestId, turn, { kind: 'say', beatNo });
            spoke = true;
          }
          phase(guestId, 'done', 'lead');
        }
        return { ok: true, spoke };
      } finally {
        if (!disposed) await persist();
      }
    }, FAILED);
  };

  // ── Leaving with the deck ──

  const keepDeck = async () => {
    const view = room();
    if (disposed || !isRoom(view)) return NO_ROOM;
    const legality = deckLegality(view);
    if (!legality.legal) {
      const [issue] = legality.issues.filter(one => legality.lights[one.light] === 'bad');
      return { ok: false, error: issue?.text || 'The deck is not a legal Commander deck yet.', issues: legality.issues };
    }
    const text = deckText(view);
    // Saved already, and not touched since (the reducer forgets a save the
    // moment the deck changes): the Deck Box holds exactly this list.
    if (view.saved) return { ok: true, deckId: view.saved.deckId, text };
    let entry = null;
    try {
      entry = typeof wired.rememberDeck === 'function'
        ? await wired.rememberDeck({
          name: deckNameOf(view), decklistText: text, colors: identityOf(view) || [],
          blurb: deckBlurb(view, deckStats(view, { supportOf })), origin: 'hangout'
        })
        : null;
    } catch { /* answered below */ }
    if (!entry || typeof entry.id !== 'string' || !entry.id) {
      return { ok: false, error: entry?.error ? `${SAID.notKept} ${storageAdvice(entry.error)}` : SAID.notKept };
    }
    send(act.deckSaved({ deckId: entry.id, ...stamp() }));
    await persist();
    return { ok: true, deckId: entry.id, text };
  };

  // The front-face names of a decklist, each once.
  const namesIn = (text) => [...new Set(String(text).split('\n').map(line => parseDecklistLine(line)?.name).filter(Boolean))];

  const save = () => desk.run(async () => {
    const kept = await keepDeck();
    if (!kept.ok) return kept;
    // The match cache is warmed behind the answer: "Saved" should not wait
    // on a second trip to Scryfall, and the home screen can make it itself.
    background = background.then(() => call('prewarmNames', namesIn(kept.text))).catch(() => null);
    return { ok: true, deckId: kept.deckId };
  }, FAILED);

  const playNow = () => desk.run(async () => {
    const kept = await keepDeck();
    if (!kept.ok) return kept;
    const view = room();
    // The deck's cards go into the match cache by the polite road first: a
    // hundred names in two requests, at Scryfall's pace. The importer below
    // then finds them there. If Scryfall would not be asked at all, the
    // importer is not sent to ask it card by card — the deck is saved, and
    // the table can be laid when Scryfall answers.
    const warmed = await call('prewarmNames', namesIn(kept.text));
    if (disposed) return FAILED;
    if (warmed?.failed === true) return { ok: false, saved: true, deckId: kept.deckId, error: SAID.notFetched };
    // The same road a pasted list takes on the home screen. If it does not
    // come back whole, and led by this commander, the home screen would not
    // seat it either — better said here than found out there.
    const resolved = await call('resolveDecklist', kept.text);
    const leader = fold(calledOf(commanderOf(view)));
    const led = resolved?.status === 'ok' && fold(frontNameOf(listOf(resolved.commanders)[0]?.name)) === leader;
    if (!led) return { ok: false, saved: true, deckId: kept.deckId, error: SAID.notFetched };
    try {
      for (const [key, value] of Object.entries(handoffKeys(view, kept.text))) wired.storage.setItem(key, value);
    } catch {
      return { ok: false, saved: true, deckId: kept.deckId, error: SAID.notRemembered };
    }
    return { ok: true, deckId: kept.deckId };
  }, FAILED);

  // ── Any card ──

  const search = async (asked, { free = false, page = 1 } = {}) => {
    try {
      const view = room();
      if (disposed || !isRoom(view)) return { ...NO_ROOM, cards: [], total: 0, hasMore: false };
      searching += 1;
      const mine = searching;
      const given = isObject(asked) ? asked : {};
      // What the player typed may be a card's name or words on a card, and
      // the box does not ask which: both are looked for. It is cleaned before
      // it goes anywhere near a query, and cannot close its own quotes.
      const words = sanitizeQueryText(typeof given.text === 'string' ? given.text : given.name);
      const fields = normalizeAsk({ ...given, text: '' });
      // "Outside the brief" sets the brief's rules aside, and only those. The
      // commander's colours are the format's rule, not the brief's: a card
      // outside them can never be added, so a page of them is a page of
      // nothing. A search for somebody to LEAD is not held to the colours of
      // whoever leads now.
      // Nor is a deck whose commander is still waiting for a Background: the
      // Background brings colours of its own, and it has to be findable.
      const leader = commanderOf(view);
      // EDHREC cluster 550 — nor one that may still take a partner.
      const unsettled = Boolean(leader) && takesSecondCommander(leader) && !backgroundOf(view);
      const colours = free === true && fields.commander !== true && !unsettled ? identityClause(identityOf(view)) : '';
      const clauses = [
        ...(free === true ? (colours ? [colours] : []) : constraintClauses(view, { commander: fields.commander === true })),
        ...(words ? [`(name:"${words}" or o:"${words}")`] : [])
      ];
      // Rule 0 widens what the player may look for, and only the room says
      // whether it is on: every card in the game, or — when the player asks
      // for it — only the ones the format keeps out. The pool is chosen
      // here, from the room, and never from anything typed.
      const pool = ruleZeroOn(view) ? (given.outside === true ? 'outside' : 'any') : 'legal';
      const query = buildSearchQuery(fields, clauses, { pool });
      // One search at a time: a newer one calls an older one off in the queue.
      const found = await lookFor(query, { page: Math.max(1, Math.floor(Number(page)) || 1), shouldRun: () => !disposed && mine === searching });
      if (!found.ok) return found;
      remember(found.cards);
      return { ok: true, cards: found.cards, total: found.total, hasMore: found.hasMore, query };
    } catch {
      return { ...FAILED, cards: [], total: 0, hasMore: false };
    }
  };

  const listSets = async (options = {}) => {
    const found = await call('listBoosterSets', options);
    if (found?.ok) {
      scryfallAnswered(true);
      return { ok: true, sets: listOf(found.sets) };
    }
    scryfallAnswered(false);
    return { ok: false, sets: [], error: found?.error || SAID.scryfall, paused: found?.paused === true };
  };

  // ── Bringing a list ──

  const importList = (text) => desk.run(async () => {
    if (disposed || !isRoom(room())) return NO_ROOM;
    // The list as written: each name once, with how many of it, in order.
    const wanted = new Map();
    for (const line of String(text ?? '').split(/\r?\n/)) {
      const parsed = parseDecklistLine(line);
      if (!parsed) continue;
      const held = wanted.get(fold(parsed.name));
      if (held) held.qty += parsed.qty;
      else wanted.set(fold(parsed.name), { name: parsed.name, qty: Math.max(1, Math.min(99, parsed.qty)) });
    }
    const empty = { added: 0, benched: [], notFound: [] };
    if (!wanted.size) return { ok: false, error: 'That list is empty — paste some card names first.', ...empty };

    const lines = [...wanted.values()];
    const found = await lookUp(lines.map(line => line.name));
    if (disposed) return { ...FAILED, ...empty };
    const cardOf = (line) => {
      const direct = found.byName?.[line.name];
      return isCard(direct) ? direct : listOf(found.cards).find(card => fold(card.name) === fold(line.name) || fold(calledOf(card)) === fold(line.name)) || null;
    };

    const benched = [];
    let added = 0;
    // Cards the room kept out that Rule 0 would let in: counted, so the
    // player is told there is a way and not only that there was a refusal.
    let waivable = 0;
    // A list brought in is ONE thing to the player, and one Undo takes it
    // back: every action after the first that changed the deck or the Maybe
    // board joins that one's step.
    let landed = false;
    const joining = () => (landed ? { joined: true } : {});
    const sent = (action) => {
      const before = room();
      send(action(before));
      const after = room();
      if (after.deck !== before.deck || after.maybe !== before.maybe) landed = true;
      return before;
    };
    const bench = (card, reason) => {
      benched.push({ name: calledOf(card), reason });
      // A copy too many of a card that IS in the deck is said, not moved:
      // benching it would take the good copy out.
      if (!deckCardsOf(room()).some(seat => seat.cardId === card.id)) {
        sent((view) => act.deckMaybe({ cardId: card.id, reason, ...joining(), ...bringing(view, card), ...stamp() }));
      }
    };
    const tried = (card, action) => {
      const had = deckCount(room());
      const before = sent(action);
      const refusal = refusedSince(before);
      if (refusal) {
        if (refusal.waivable === true) waivable += 1;
        bench(card, refusal.reason);
      }
      return deckCount(room()) - had;
    };

    const seats = lines.map(line => ({ ...line, card: cardOf(line) })).filter(line => line.card);
    const leading = new Set();
    // Asked to lead and refused: benched with the reason, and not asked again for the ninety-nine.
    const stoodDown = new Set();
    // Named by the list to lead, and refused in a way Rule 0 would lift.
    const namedOut = [];
    // 1. Somebody to lead, unless the room has a commander already. A list
    // that SAYS who leads it (a `*CMDR*` tag, a "Commander" header) is taken
    // at its word: that card is asked, and if the room will not have it
    // nobody is crowned in its place — the list did not ask for anyone else,
    // and a stand-in's colours would send half the list to the Maybe board.
    // A list that does not say is led by its first card that can lead. Under
    // Rule 0 one more reading is made first: a list whose FIRST line is a
    // planeswalker the rules would not let lead is led by it — the commander
    // is written first far more often than not, and a planeswalker is what
    // Rule 0 is most often asked for. (Only a planeswalker: a list in
    // alphabetical order opens with a legendary artifact as often as not.)
    if (!commanderOf(room())) {
      const crown = (line) => (before) => act.deckCrown({
        cardId: line.card.id, by: 'player', source: 'player', support: levelOf(line.card),
        ...joining(), ...supportsFor(before), ...bringing(before, line.card), ...stamp()
      });
      const crowned = (line, how) => {
        if (room().deck.commanderId !== line.card.id) return false;
        leading.add(line.card.id);
        added += 1;
        // A card the rules would not have crowned is said out loud: if the
        // list was misread, the player sees what was taken for its commander.
        if (!canLeadDeck(line.card)) notice(`${calledOf(line.card)} leads this deck by Rule 0 — ${how}.`);
        return true;
      };
      const said = declaredCommanders(text).map(name => seats.find(line => fold(line.name) === fold(name))).filter(Boolean);
      if (said.length) {
        // The cards the rules let lead are asked first: a pair written
        // Background-first is led by the card that chooses one, not by the
        // Background (which Rule 0 would crown if it were asked first) — and
        // a Background named beside such a card is not asked to lead at all:
        // the next step stands it where it belongs.
        const leaders = said.filter(line => canLeadDeck(line.card));
        const paired = leaders.some(line => chooseBackground(line.card));
        const asked = [...leaders, ...said.filter(line => !canLeadDeck(line.card) && !(paired && isBackground(line.card)))];
        const turnedAway = [];
        for (const line of asked) {
          const before = sent(crown(line));
          if (crowned(line, 'the list names it as its commander')) break;
          const refusal = refusedSince(before);
          if (refusal) turnedAway.push({ line, refusal });
        }
        if (!commanderOf(room())) {
          // Nobody the list named may lead. Each goes to the Maybe board with
          // the room's reason, and is not asked again for the ninety-nine:
          // the list said it is the commander, not one of the hundred.
          for (const { line, refusal } of turnedAway) {
            stoodDown.add(line.card.id);
            bench(line.card, refusal.reason);
            if (refusal.waivable === true) namedOut.push(calledOf(line.card));
          }
        }
      } else {
        const first = seats[0];
        const byLeave = first && ruleZeroOn(room()) && !canLeadDeck(first.card)
          && /\bplaneswalker\b/i.test(String(first.card.typeLine || '').split('//')[0]);
        for (const line of [...(byLeave ? [first] : []), ...seats.filter(one => canLeadDeck(one.card))]) {
          sent(crown(line));
          if (crowned(line, 'it is the first card of the list')) break;
        }
      }
    }
    // 2. Its Background, when it chooses one and the list brings one — or,
    // EDHREC cluster 550, its partner, when the list names both as its
    // commanders (two partners that merely open a list are not guessed).
    const commander = commanderOf(room());
    if (commander && takesSecondCommander(commander) && !backgroundOf(room())) {
      const named = declaredCommanders(text).map(name => seats.find(line => fold(line.name) === fold(name))).filter(Boolean);
      const beside = chooseBackground(commander)
        ? seats.find(line => isBackground(line.card) && backgroundPair(commander, line.card))
        : named.find(line => line.card.id !== commander.id && commandPair(commander, line.card));
      if (beside) {
        sent((before) => act.deckBackground({
          cardId: beside.card.id, source: 'player', support: levelOf(beside.card),
          ...joining(), ...supportsFor(before), ...bringing(before, beside.card), ...stamp()
        }));
        if (room().deck.backgroundId === beside.card.id) {
          leading.add(beside.card.id);
          added += 1;
        }
      }
    }
    // 3. Everything else, as the player's own add and with no "anyway": what
    // the room refuses goes to the Maybe board with the room's own reason.
    for (const line of seats) {
      const extra = leading.has(line.card.id) || stoodDown.has(line.card.id) ? line.qty - 1 : line.qty;
      if (extra <= 0) continue;
      const seated = tried(line.card, (view) => act.deckAdd({
        cardId: line.card.id, by: 'player', source: 'player', support: levelOf(line.card), ...joining(), ...bringing(view, line.card), ...stamp()
      }));
      added += seated;
      if (seated && extra > 1) {
        // The rest of the line, as far as there are seats for it. Asked for
        // all at once, a line that runs past a hundred is refused whole — and
        // the refusal would say the deck is full when it is thirty short.
        const now = room();
        const have = deckCardsOf(now).find(seat => seat.cardId === line.card.id)?.qty ?? 1;
        const more = Math.min(extra - 1, Math.max(0, DECK_SIZE - deckCount(now)));
        if (more > 0) {
          added += tried(line.card, () => act.deckQty({
            cardId: line.card.id, qty: have + more, source: 'player', support: levelOf(line.card), ...joining(), ...stamp()
          }));
        }
        const over = extra - 1 - more;
        if (over > 0) {
          benched.push({
            name: calledOf(line.card),
            reason: `${over} more ${over === 1 ? 'copy' : 'copies'} of ${calledOf(line.card)} would not fit: the deck is at ${DECK_SIZE} cards.`
          });
        }
      }
    }

    // A name Scryfall has no card for, as against one nobody could ask about.
    const notFound = listOf(found.notFound);
    const unchecked = lines.filter(line => !cardOf(line) && !notFound.some(name => fold(name) === fold(line.name))).map(line => line.name);
    if (notFound.length) notice(`No card by ${notFound.length === 1 ? 'the name' : 'these names'}: ${listed(notFound)}.`);
    if (unchecked.length) notice(`${counted(unchecked.length, 'name')} could not be checked while Scryfall is away: ${listed(unchecked)}.`);
    if (!ruleZeroOn(room())) {
      // Said as what it is: the list's own commander is a different matter
      // from a card of the ninety-nine, and the player wants to know which.
      if (namedOut.length) {
        const [it, is] = namedOut.length === 1 ? ['it', 'is'] : ['they', 'are'];
        notice(`The list names ${listed(namedOut)} to lead it, and Commander's rules do not allow that. ${it === 'it' ? 'It' : 'They'} ${is} on the Maybe board — switch on Rule 0, and ${it} can lead.`);
      }
      if (waivable) {
        notice(`${counted(waivable, 'card')} of that list ${waivable === 1 ? 'is' : 'are'} outside the Commander format and went to the Maybe board. Switch on Rule 0 to bring ${waivable === 1 ? 'it' : 'them'} in.`);
      }
    }
    await persist();
    const lifted = waivable + namedOut.length;
    return {
      ok: unchecked.length === 0, added, benched, notFound,
      ...(lifted ? { waivable: lifted } : {}),
      ...(unchecked.length ? { unchecked, error: SAID.scryfall } : {})
    };
  }, FAILED);

  // ── The table's calls ──

  const more = () => {
    if (disposed || !isRoom(room())) return Promise.resolve(NO_ROOM);
    send(act.aiMore({ n: HANGOUT_LIMITS.sessionCapStep, ...stamp() }));
    send(act.aiScripted({ on: false, ...stamp() }));
    return Promise.resolve({ ok: true, cap: room().ai.cap });
  };

  const reconnect = () => {
    if (disposed || !isRoom(room())) return Promise.resolve(NO_ROOM);
    send(act.aiScripted({ on: false, ...stamp() }));
    return Promise.resolve({ ok: true });
  };

  // ── Stopping ──

  const cancel = () => {
    supersede();
  };

  const dispose = () => {
    supersede();
    disposed = true;
  };

  /** Whether either lane has work in hand. */
  const busy = () => talk.busy() || desk.busy();

  /** Whether the table as a whole is answering from the script: Practice Mode, no provider, or a room gone scripted. */
  const scripted = () => {
    const view = room();
    return isRoom(view) && scriptedFor(view, '', configNow());
  };

  // Everything asked of the table so far, finished: both lanes, and whatever
  // was left running behind an answer.
  const idle = async () => {
    for (;;) {
      const seen = [talk.settled(), desk.settled(), background];
      await Promise.all(seen);
      if (seen[0] === talk.settled() && seen[1] === desk.settled() && seen[2] === background) return;
    }
  };

  const mute = (guestId, on = true) => {
    if (on) muted.add(guestId);
    else muted.delete(guestId);
  };

  return {
    sit,
    dealBrief, acceptBrief, skipBrief, pendingBrief, setRule, removeRule, setRuleZero, probe: probeBrief,
    openPack, reveal, revealAll,
    say, ask, crown, add, remove, take, pass,
    rename, setRole, setQty, bench, unbench, undo, background: standBeside, show, weirder, like, dislike, forget, dismiss,
    fillBasics, finishForMe, finish,
    save, playNow,
    search, listSets, importList,
    more, reconnect, mute,
    // Not queued: the room is read as it stands the moment this is called, so
    // a screen may save and then leave, in that order, and the save is made.
    persist: () => persist().catch(() => ({ ok: false })),
    cancel, dispose, busy, scripted, idle
  };
};
