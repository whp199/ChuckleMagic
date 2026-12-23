import {commandPair} from '../engine/commanderPermission';
// The pod's seat config and the payloads a match starts with — the pure half
// of the home screen (four-seat series, step 3F; plan §10.5, §0.4 M3/M4/M5).
//
// No React here, so the tests pin two things the screen itself cannot be
// asked about under vitest: what the DEV-only `window.__chuckleSeatPod`
// entry accepts (`normalizePodConfig`) and what it hands `onStart`
// (`podStartPayload`), and that the entry's legacy fields are built by the
// SAME `startPayload` the Start button uses — 5B's seat cards inherit both.
//
// Data only: the presets by KEY, the persona roster, the seat vocabulary.

import { isSeatId } from '../engine/seats';
import { PRESETS } from './presetDecks';
import { DEFAULT_OPPONENT_ID, getOpponent } from './opponents';

/** The preset decks by KEY, in their shipping order (elves, lands, prosper, …). */
export const PRESET_KEYS = Object.keys(PRESETS);

// A seat's kind when the config leaves it out: the human's chair is `player`
// (plan §1 — at most one human, always at `player`); every other seat an AI.
const DEFAULT_KIND = { player: 'human' };

/** The chosen commander of a resolved deck record `{ deck, commanderName }`, else its first card. */
export const commanderOf = (s) => s.deck.find(c => c.name === s.commanderName) || s.deck[0];

// EDHREC cluster 550 — `backgroundName` names the second commander of either
// kind, a Background or a partner (engine/commanderPermission.js commandPair);
// the field keeps its name so saved seats read as they did.
export const commandersOf = s => {
  const commander = commanderOf(s);
  if (!s.backgroundName) return commander ? [commander] : [];
  const background = s.deck.find(card => card.name === s.backgroundName);
  if (!background || !commandPair(commander, background)) throw new Error('Select a second commander from this deck that pairs with this one: a legendary Background for a commander with Choose a Background, or a partner.');
  return [commander, background];
};
const extraCommanderFields = s => s.backgroundName ? {commanders: commandersOf(s)} : {};


/**
 * The argument of `window.__chuckleSeatPod`, checked and filled in:
 *
 *   { seats: [{ id, kind, personaId, presetKey | decklist, name, startingLife }, …], firstSeat }
 *
 * 3 or 4 seats; `player` and `ai` required; every id a seat id and unique;
 * at most one human and it sits at `player` (the one-human invariant the
 * single request slot rests on). `presetKey` names a preset by KEY (elves,
 * lands, prosper, vrondiss, osgir, nghathrod, greyfax); absent → the first
 * key no other seat uses; `decklist` is a decklist text instead. A persona
 * must exist (an unknown id would silently become the default opponent) and
 * no two AI seats share one (the log and the chat name seats by persona).
 * Throws on the first problem, so a driver sees a message and not a stall.
 *
 * Returns `{ seats: [{ id, kind, personaId, decklist, name, startingLife }], firstSeat }`.
 */
export const normalizePodConfig = (config) => {
  const fail = (msg) => { throw new Error(`__chuckleSeatPod: ${msg}`); };
  const entries = Array.isArray(config?.seats) ? config.seats : null;
  if (!entries || entries.length < 3 || entries.length > 4) fail('`seats` must list 3 or 4 seats');
  const ids = entries.map(e => e?.id);
  ids.forEach(id => { if (!isSeatId(id)) fail(`"${id}" is not a seat id (player, ai, ai2, ai3)`); });
  if (new Set(ids).size !== ids.length) fail(`duplicate seat ids: ${ids.join(', ')}`);
  if (!ids.includes('player') || !ids.includes('ai')) fail('the pod must seat "player" and "ai"');
  const usedPresets = new Set(entries.map(e => e?.presetKey).filter(Boolean));
  const personas = new Set();
  const seats = entries.map(e => {
    const kind = e.kind || DEFAULT_KIND[e.id] || 'ai';
    if (kind !== 'human' && kind !== 'ai') fail(`seat ${e.id}: kind must be "human" or "ai"`);
    if (kind === 'human' && e.id !== 'player') fail(`seat ${e.id}: the human, when present, sits at "player"`);
    let decklist, name;
    if (typeof e.decklist === 'string' && e.decklist.trim()) {
      decklist = e.decklist;
      name = e.name || 'Custom deck';
    } else {
      let key = e.presetKey;
      if (key == null) { key = PRESET_KEYS.find(k => !usedPresets.has(k)); usedPresets.add(key); }
      if (!PRESETS[key]) fail(`seat ${e.id}: unknown preset "${key}" (${PRESET_KEYS.join(', ')})`);
      decklist = PRESETS[key].decklist;
      name = e.name || PRESETS[key].commander;
    }
    const personaId = kind === 'human' ? null : (e.personaId || DEFAULT_OPPONENT_ID);
    if (personaId !== null) {
      if (getOpponent(personaId).id !== personaId) fail(`seat ${e.id}: unknown persona "${personaId}"`);
      if (personas.has(personaId)) fail(`seat ${e.id}: persona "${personaId}" is already seated`);
      personas.add(personaId);
    }
    return { id: e.id, kind, personaId, decklist, name, ...(e.commanderName ? {commanderName:e.commanderName} : {}), ...(e.backgroundName ? {backgroundName:e.backgroundName} : {}), startingLife: Math.max(1, parseInt(e.startingLife, 10) || 40) };
  });
  const firstSeat = config.firstSeat == null ? 'player' : config.firstSeat;
  if (!ids.includes(firstSeat)) fail(`firstSeat "${firstSeat}" is not a seated id`);
  return { seats, firstSeat };
};

/**
 * Today's `onStart` payload for the two seats on screen — the 0.8.0 setup
 * contract (`seats` STAYS the object `normalizeSeats` and the greeting read;
 * §0.4 M3). `sides` holds the two resolved deck records, `life` the two
 * starting lives, `seatAi`/`seatPersonaId` the "let an AI play my seat"
 * toggle (0.8.0 S2), `opponentId` the persona at `ai`. `firstSeat` (0.101.0)
 * is the seat a duel's roll chose: rolled by the click on Start, never by the
 * table, whose set-up effect runs twice under StrictMode and would roll twice.
 */
export const startPayload = ({ sides, life, opponentId, seatAi, seatPersonaId, firstSeat }) => ({
  playerDeck: sides.player.deck,
  aiDeck: sides.ai.deck,
  playerCommander: commanderOf(sides.player),
  aiCommander: commanderOf(sides.ai),
  ...(sides.player.backgroundName ? {playerCommanders:commandersOf(sides.player)} : {}),
  ...(sides.ai.backgroundName ? {aiCommanders:commandersOf(sides.ai)} : {}),
  startingLife: life,
  opponentId,
  ...(firstSeat ? { firstSeat } : {}),
  seats: {
    player: seatAi ? { kind: 'ai', personaId: seatPersonaId } : { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: opponentId }
  }
});

/**
 * The programmatic entry's payload: today's legacy fields for the two
 * default seats, built by `startPayload` from the pod's own records (the
 * `ai` seat's persona is `opponentId`; an AI at `player` is the seat-AI
 * toggle), PLUS `pod: { seats: [{ id, kind, personaId, deck, commander,
 * startingLife }], firstSeat }` — what `initializeGameFromSeats` takes
 * (App passes it through; Tabletop reads it from 3A on).
 *
 * `pod` is `normalizePodConfig`'s output; `resolved` maps every seated id
 * to its resolved deck record `{ deck, commanders, commanderName }`.
 */
export const podStartPayload = (pod, resolved) => {
  const byId = Object.fromEntries(pod.seats.map(s => [s.id, s]));
  return {
    ...startPayload({
      sides: { player: resolved.player, ai: resolved.ai },
      life: { player: byId.player.startingLife, ai: byId.ai.startingLife },
      opponentId: byId.ai.personaId,
      seatAi: byId.player.kind === 'ai',
      seatPersonaId: byId.player.personaId
    }),
    pod: {
      seats: pod.seats.map(s => ({
        id: s.id, kind: s.kind, personaId: s.personaId,
        deck: resolved[s.id].deck, commander: commanderOf(resolved[s.id]), ...extraCommanderFields(resolved[s.id]), startingLife: s.startingLife
      })),
      firstSeat: pod.firstSeat
    }
  };
};
