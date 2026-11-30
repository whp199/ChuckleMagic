// EDHREC cluster 555 — venture into the dungeon (CR 701.49) and the room
// abilities (CR 309.4c). A seat's record lives in `state.dungeons[seat]`:
// `{ dungeon, room, entry, completed }` — the dungeon in its command zone
// (or null), the room its venture marker is on, a count of the dungeons it
// has entered (which one a room ability on the stack came from), and the
// names of the dungeons it has completed, in order. A seat-keyed map
// (mirror.js), saved and captured with the game (scenario.js) and shown
// beside the player (PodScoreboard).
//
// One VENTURE mutation is one venture (mutations.js):
//  · no dungeon: the player chooses one of the three AFR dungeons, or
//    Undercity when they venture into Undercity (CR 701.49a, d), and puts
//    their marker on its first room;
//  · on any other room: the marker moves along an arrow — a choice where
//    two lead on (CR 701.49b);
//  · on the bottommost room (its ability still on the stack, or the state-
//    based action would already have removed it): the dungeon is completed
//    and removed, then a new one is entered (CR 701.49c, 309.7).
// Entering a room triggers its ability, which goes on the stack and can be
// responded to; the compiler reads it (abilities.js `dungeonRoomAbility`) and
// the compiled stacked rung resolves it. A human is asked the dungeon and
// each fork (`ventureQuestion`, resumed under 'venture'); an engine seat
// chooses by the rooms' worth to it (dungeons.js): the dungeon whose rooms
// are worth most on average — Lost Mine of Phandelver — and the exit worth
// most now, the first printed on a tie.
//
// The state-based action (CR 309.7, 704.5t): a marker on a bottommost room
// whose ability is no longer waiting on the stack completes and removes the
// dungeon (`sweepCompletedDungeons`, sba.js).

import { VENTURE_DUNGEONS, UNDERCITY, roomsOf, roomOf, firstRoomOf, exitsOf, isLastRoom, roomCard, dungeonRecordOf } from './dungeons';
import { dungeonRoomAbility } from './abilities';
import { generateInstanceId } from '../services/gameEngine';
import { liveSeats, labelFor, zoneKey, opponentsOf, seatIsHuman } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';

const recordOf = (state, seat) => ({ dungeon: null, room: null, entry: 0, completed: [], ...(dungeonRecordOf(state, seat) || {}) });
const withRecord = (state, seat, record) => ({ ...state, dungeons: { ...(state.dungeons || {}), [seat]: record } });

/** The room ability on the stack: its source the dungeon its owner controls (CR 309.2c, 309.4c). */
export const roomTriggerItem = (seat, dungeon, room, entry = 0) => {
  const source = roomCard(dungeon, room, seat), compiled = dungeonRoomAbility(dungeon, room);
  if (!source || !compiled) return null;
  const ability = { ...compiled, id: `${source.instanceId}#0`, source: source.instanceId };
  return { instanceId: generateInstanceId('trigger'), controller: seat, isTrigger: true, targetCardId: null, countered: false,
    card: { instanceId: `${source.instanceId}_room`, name: `${dungeon} — ${room}`, typeLine: 'Triggered Ability', manaCost: '', cmc: 0,
      isTrigger: true, rulesText: roomOf(dungeon, room).effect, originalCard: source, ability, deferredByResolution: true,
      dungeonRoom: { seat, dungeon, room, entry } },
    triggerContext: { eventType: 'ventureRoom', subjectName: dungeon, subjectController: seat, payload: null, subject: null } };
};

/** Is a room ability of `seat`'s current dungeon still waiting on the stack (CR 309.7)? */
const roomAbilityWaiting = (state, seat, record) => (state.stack || [])
  .some(i => i.card?.dungeonRoom?.seat === seat && i.card.dungeonRoom.dungeon === record.dungeon && (i.card.dungeonRoom.entry ?? 0) === (record.entry ?? 0));

const creaturesOf = (state, seats) => seats.flatMap(s => (state[zoneKey(s, 'Battlefield')] || [])
  .filter(c => !c.phasedOut && /\bcreature\b/i.test(String(c.typeLine || ''))));
/** What a room's ability is worth to `seat` now: its printed worth, or nothing without the creature its target asks for. */
const roomWorth = (state, seat, dungeon, room) => {
  const found = roomOf(dungeon, room);
  if (!found) return -Infinity;
  if (found.needs === 'own' && !creaturesOf(state, [seat]).length) return 0;
  if (found.needs === 'foe' && !creaturesOf(state, opponentsOf(state, seat)).length) return 0;
  return found.worth;
};
const firstBest = (options, score) => options.reduce((best, o) => (best === null || score(o) > score(best) ? o : best), null);
/** An engine seat's dungeon: the one whose rooms are worth most to it on average. */
export const engineDungeonPick = (options) =>
  firstBest(options, d => roomsOf(d).reduce((n, r) => n + r.worth, 0) / Math.max(1, roomsOf(d).length));
/** An engine seat's fork: the exit worth most to it now. */
export const engineExitPick = (state, seat, dungeon, exits) => firstBest(exits, room => roomWorth(state, seat, dungeon, room));

// Keen-Eared Sentry: "Each opponent can't venture into the dungeon more than
// once each turn." Counted and limited on "venture into the dungeon" only:
// whether venturing into Undercity (the initiative's) counts as one is left
// open by the card and the rules text, so it is never refused or counted.
const SENTRY_RE = /(?:^|\n)each opponent can['’]t venture into the dungeon more than once each turn\.?(?:$|\n)/i;
/** The permanent that stops `seat` venturing into the dungeon again this turn, or null. */
export const ventureLimitOf = (state, seat) => {
  if (!(Number(state?.venturesThisTurn?.[seat]) >= 1)) return null;
  const sentries = opponentsOf(state, seat).flatMap(s => (state[zoneKey(s, 'Battlefield')] || []).filter(c => !c.phasedOut && SENTRY_RE.test(c.rulesText || '')));
  if (!sentries.length) return null;
  const statics = computeStatics(state);
  return sentries.find(c => !hasLostAllAbilities(statics, c)) || null;
};
/** One more venture into the dungeon for `seat` this turn (the turn wrap clears the count). */
export const countVenture = (state, seat) => ({ ...state, venturesThisTurn: { ...(state.venturesThisTurn || {}), [seat]: (Number(state.venturesThisTurn?.[seat]) || 0) + 1 } });

/** The engine's answer to a venture's question. */
export const engineVentureChoice = (state, seat, ask) =>
  ask.kind === 'dungeon' ? engineDungeonPick(ask.options) : engineExitPick(state, seat, ask.dungeon, ask.options);

/** CR 309.7 / 701.49c — `seat` completes its dungeon: removed from the game and remembered. */
export const completeDungeon = (state, seat) => {
  const record = recordOf(state, seat);
  if (!record.dungeon) return { state, logs: [] };
  return { state: withRecord(state, seat, { ...record, dungeon: null, room: null, completed: [...record.completed, record.dungeon] }),
    logs: [`[Dungeon] ${labelFor(seat)} completes ${record.dungeon}.`], completed: record.dungeon };
};

const enterRoom = (state, seat, record, room, line) => {
  const next = withRecord(state, seat, { ...record, room });
  const item = roomTriggerItem(seat, record.dungeon, room, record.entry);
  return { state: item ? { ...next, stack: [...(next.stack || []), item] } : next,
    logs: [line, ...(item ? [`[Trigger] ${record.dungeon} — ${room}: ${item.card.rulesText}`] : [])] };
};

/**
 * One venture (CR 701.49). `choice` answers the question a human was asked:
 * the dungeon, or the room at a fork. Returns `{ state, logs }`, with `ask`
 * (`{ kind: 'dungeon' | 'room', options, … }`) when a human must still choose
 * and `completed` naming the dungeon a venture from its last room completed.
 */
export const ventureStep = (state, seat, { into = 'dungeon', choice = null } = {}) => {
  let next = state;
  const logs = [];
  let record = recordOf(next, seat);
  // A record naming no room of a known dungeon (a hand-edited save) holds no dungeon.
  if (record.dungeon && !roomOf(record.dungeon, record.room)) record = { ...record, dungeon: null, room: null };
  let completed = null;
  if (record.dungeon && isLastRoom(record.dungeon, record.room)) {
    const done = completeDungeon(next, seat);
    next = done.state; logs.push(...done.logs); record = recordOf(next, seat); completed = done.completed;
  }
  if (!record.dungeon) {
    const options = into === 'undercity' ? [UNDERCITY] : VENTURE_DUNGEONS;
    const dungeon = options.length === 1 ? options[0] : options.includes(choice) ? choice
      : seatIsHuman(next, seat) ? null : engineDungeonPick(options);
    if (!dungeon) return { state: next, logs, ask: { kind: 'dungeon', options }, completed };
    const entered = { ...record, dungeon, room: null, entry: (record.entry || 0) + 1 };
    const room = firstRoomOf(dungeon);
    const done = enterRoom(next, seat, entered, room, `[Dungeon] ${labelFor(seat)} ventures into ${dungeon}: ${room}.`);
    return { state: done.state, logs: [...logs, ...done.logs], completed };
  }
  const exits = exitsOf(record.dungeon, record.room);
  const room = exits.length === 1 ? exits[0] : exits.includes(choice) ? choice
    : seatIsHuman(next, seat) ? null : engineExitPick(next, seat, record.dungeon, exits);
  if (!room) return { state: next, logs, ask: { kind: 'room', options: exits, dungeon: record.dungeon, from: record.room } };
  const done = enterRoom(next, seat, record, room, `[Dungeon] ${labelFor(seat)} ventures into ${record.dungeon}: ${record.room} → ${room}.`);
  return { state: done.state, logs: [...logs, ...done.logs] };
};

/** The human's question: the dungeon to enter, or the next room at a fork. */
export const ventureQuestion = (previous, seat, ask, mutation, sourceName) => ({
  type: 'resolutionChoice', kind: 'options', controller: seat, who: seat, audience: seat, sourceCardName: sourceName,
  choiceLabel: ask.kind === 'dungeon' ? 'Choose a dungeon' : 'Choose a room',
  choiceNote: ask.kind === 'dungeon'
    ? `"${sourceName}": venture into the dungeon — choose the dungeon to enter. Its first room's ability triggers.`
    : `"${sourceName}": venture into ${ask.dungeon} — your marker is on ${ask.from}; choose the next room. Its ability triggers.`,
  labels: ask.options.map(o => ask.kind === 'dungeon' ? `${o} — ${roomsOf(o).length} rooms, first ${firstRoomOf(o)}: ${roomOf(o, firstRoomOf(o)).effect}`
    : `${o} — ${roomOf(ask.dungeon, o).effect}`),
  min: 1, max: 1, resumeKey: 'venture', remainingSeats: [], answers: [],
  payload: { controller: seat, options: ask.options, mutation: { ...mutation, controller: seat }, continuations: [], previousStack: previous.stack || [], sourceName }
});

/**
 * The state-based action (CR 309.7, 704.5t): a live seat's marker on a
 * bottommost room whose ability has left the stack completes the dungeon.
 */
export const sweepCompletedDungeons = (state) => {
  let next = state;
  const completed = [];
  for (const seat of liveSeats(state)) {
    const record = dungeonRecordOf(next, seat);
    if (!record?.dungeon || !isLastRoom(record.dungeon, record.room) || roomAbilityWaiting(next, seat, record)) continue;
    const done = completeDungeon(next, seat);
    next = { ...done.state, logHistory: [...(done.state.logHistory || []), ...done.logs] };
    completed.push({ seat, dungeon: record.dungeon });
  }
  return { state: next, changed: completed.length > 0, completed };
};
